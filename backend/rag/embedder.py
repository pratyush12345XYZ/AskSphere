"""
Document embedder with retry logic, structured logging, and timing metrics.
"""

from __future__ import annotations

import time
from typing import List

import numpy as np

from backend.utils.config import settings
from backend.utils.logging_config import get_logger
from backend.utils.retry import retry_call

logger = get_logger(__name__)

# Lazy singleton for local sentence-transformers model
_local_model = None


def _get_local_model():
    global _local_model
    if _local_model is None:
        try:
            from sentence_transformers import SentenceTransformer
            logger.info("embedder | loading_local_model | model=all-MiniLM-L6-v2")
            _local_model = SentenceTransformer("all-MiniLM-L6-v2")
            logger.info("embedder | local_model_ready | model=all-MiniLM-L6-v2")
        except Exception:
            logger.error(
                "embedder | local_model_load_failed | model=all-MiniLM-L6-v2",
                exc_info=True,
            )
            raise
    return _local_model


# ── Gemini embed call (isolated so the retry decorator wraps only this) ──────

def _gemini_embed_batch(
    batch: List[str],
    task_type: str,
    api_key: str,
) -> List[List[float]]:
    """Single Gemini embedding API call for one batch (max 100 texts)."""
    import google.generativeai as genai  # type: ignore

    genai.configure(api_key=api_key)
    response = genai.embed_content(
        model="models/text-embedding-004",
        content=batch,
        task_type=task_type,
    )
    return response.get("embedding", [])


class DocumentEmbedder:
    # ── Dimension helpers ─────────────────────────────────────────────────────

    @classmethod
    def get_embedding_dimension(cls) -> int:
        if settings.EMBEDDING_PROVIDER == "gemini":
            return 768   # text-embedding-004
        return 384       # all-MiniLM-L6-v2

    # ── Main embedding entry-point ────────────────────────────────────────────

    @classmethod
    def get_embeddings(cls, texts: List[str], is_query: bool = False) -> List[List[float]]:
        if not texts:
            return []

        t0 = time.perf_counter()
        task_type = "retrieval_query" if is_query else "retrieval_document"
        provider = settings.EMBEDDING_PROVIDER

        logger.info(
            "embedder | start | provider=%s | task_type=%s | batch_size=%d",
            provider, task_type, len(texts),
        )

        # 1. Gemini
        if provider == "gemini" and settings.GEMINI_API_KEY:
            try:
                all_embeddings: List[List[float]] = []
                batch_size = 100

                for i in range(0, len(texts), batch_size):
                    batch = texts[i: i + batch_size]
                    batch_t0 = time.perf_counter()

                    embeddings = retry_call(
                        _gemini_embed_batch,
                        args=(batch, task_type, settings.GEMINI_API_KEY),
                        max_attempts=3,
                        base_delay=1.0,
                        operation_name="gemini_embed_content",
                    )

                    batch_ms = int((time.perf_counter() - batch_t0) * 1000)
                    logger.info(
                        "embedder | batch_complete | batch_index=%d | batch_size=%d "
                        "| embeddings_returned=%d | duration_ms=%d",
                        i // batch_size, len(batch), len(embeddings), batch_ms,
                    )
                    all_embeddings.extend(embeddings)

                elapsed_ms = int((time.perf_counter() - t0) * 1000)
                logger.info(
                    "embedder | complete | provider=gemini | total=%d | duration_ms=%d",
                    len(all_embeddings), elapsed_ms,
                )
                return all_embeddings

            except Exception:
                logger.error(
                    "embedder | gemini_failed | falling_back_to_mock",
                    exc_info=True,
                )

        # 2. Local sentence-transformers
        elif provider == "local":
            try:
                model = _get_local_model()
                t_local = time.perf_counter()
                embeddings = model.encode(texts, show_progress_bar=False).tolist()
                elapsed_ms = int((time.perf_counter() - t_local) * 1000)
                logger.info(
                    "embedder | complete | provider=local | total=%d | duration_ms=%d",
                    len(embeddings), elapsed_ms,
                )
                return embeddings
            except Exception:
                logger.error(
                    "embedder | local_model_failed | falling_back_to_mock",
                    exc_info=True,
                )

        # 3. Mock fallback (random L2-normalised vectors)
        logger.warning(
            "embedder | using_mock_embeddings | reason=no_configured_provider_available "
            "| batch_size=%d",
            len(texts),
        )
        dim = cls.get_embedding_dimension()
        mock: List[List[float]] = []
        for _ in texts:
            vec = np.random.randn(dim).astype(np.float32)
            vec /= np.linalg.norm(vec)
            mock.append(vec.tolist())

        elapsed_ms = int((time.perf_counter() - t0) * 1000)
        logger.info(
            "embedder | complete | provider=mock | total=%d | duration_ms=%d",
            len(mock), elapsed_ms,
        )
        return mock

    @classmethod
    def get_embedding(cls, text: str, is_query: bool = False) -> List[float]:
        embeddings = cls.get_embeddings([text], is_query=is_query)
        return embeddings[0] if embeddings else []
