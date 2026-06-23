"""
FAISS-based vector retriever with structured logging and timing metrics.
"""

from __future__ import annotations

import time
from pathlib import Path
from typing import List, Tuple

import faiss
import numpy as np

from backend.utils.config import settings
from backend.utils.logging_config import get_logger

logger = get_logger(__name__)


class FaissRetriever:
    # ── Helpers ───────────────────────────────────────────────────────────────

    @staticmethod
    def get_index_path(company_id: int) -> Path:
        company_dir = settings.VECTOR_STORE_DIR / str(company_id)
        company_dir.mkdir(parents=True, exist_ok=True)
        return company_dir / "index.faiss"

    # ── Index load / save ─────────────────────────────────────────────────────

    @classmethod
    def load_index(cls, company_id: int, dimension: int) -> faiss.Index:
        index_path = cls.get_index_path(company_id)

        if index_path.exists():
            t0 = time.perf_counter()
            try:
                index = faiss.read_index(str(index_path))
                elapsed_ms = int((time.perf_counter() - t0) * 1000)

                if index.d == dimension:
                    logger.debug(
                        "faiss | index_loaded | company_id=%d | ntotal=%d "
                        "| dimension=%d | duration_ms=%d",
                        company_id, index.ntotal, dimension, elapsed_ms,
                    )
                    return index

                logger.warning(
                    "faiss | dimension_mismatch | company_id=%d "
                    "| stored_dim=%d | expected_dim=%d | rebuilding",
                    company_id, index.d, dimension,
                )
            except Exception:
                logger.error(
                    "faiss | index_load_failed | company_id=%d | path=%s",
                    company_id, index_path,
                    exc_info=True,
                )

        logger.info(
            "faiss | creating_new_index | company_id=%d | dimension=%d",
            company_id, dimension,
        )
        base_index = faiss.IndexFlatIP(dimension)
        return faiss.IndexIDMap(base_index)

    @classmethod
    def save_index(cls, company_id: int, index: faiss.Index) -> None:
        index_path = cls.get_index_path(company_id)
        t0 = time.perf_counter()
        try:
            faiss.write_index(index, str(index_path))
            elapsed_ms = int((time.perf_counter() - t0) * 1000)
            logger.debug(
                "faiss | index_saved | company_id=%d | ntotal=%d | duration_ms=%d",
                company_id, index.ntotal, elapsed_ms,
            )
        except Exception:
            logger.error(
                "faiss | index_save_failed | company_id=%d",
                company_id,
                exc_info=True,
            )

    # ── Vector CRUD ───────────────────────────────────────────────────────────

    @classmethod
    def add_vectors(
        cls,
        company_id: int,
        vectors: List[List[float]],
        ids: List[int],
        dimension: int,
    ) -> None:
        if not vectors:
            logger.warning("faiss | add_vectors | empty_input | company_id=%d", company_id)
            return

        t0 = time.perf_counter()
        index = cls.load_index(company_id, dimension)

        np_vectors = np.array(vectors, dtype=np.float32)
        np_ids = np.array(ids, dtype=np.int64)

        # L2-normalise for cosine similarity via inner-product
        norms = np.linalg.norm(np_vectors, axis=1, keepdims=True)
        norms = np.where(norms == 0, 1.0, norms)
        np_vectors = np_vectors / norms

        index.add_with_ids(np_vectors, np_ids)
        cls.save_index(company_id, index)

        elapsed_ms = int((time.perf_counter() - t0) * 1000)
        logger.info(
            "faiss | add_vectors_complete | company_id=%d | added=%d "
            "| index_total=%d | duration_ms=%d",
            company_id, len(vectors), index.ntotal, elapsed_ms,
        )

    @classmethod
    def remove_vectors(cls, company_id: int, ids: List[int], dimension: int) -> None:
        if not ids:
            return

        t0 = time.perf_counter()
        index = cls.load_index(company_id, dimension)
        np_ids = np.array(ids, dtype=np.int64)

        try:
            selector = faiss.IDSelectorArray(np_ids)
            removed_count = index.remove_ids(selector)
            cls.save_index(company_id, index)

            elapsed_ms = int((time.perf_counter() - t0) * 1000)
            logger.info(
                "faiss | remove_vectors_complete | company_id=%d | requested=%d "
                "| removed=%d | index_total=%d | duration_ms=%d",
                company_id, len(ids), removed_count, index.ntotal, elapsed_ms,
            )
        except Exception:
            logger.error(
                "faiss | remove_vectors_failed | company_id=%d | ids_count=%d",
                company_id, len(ids),
                exc_info=True,
            )

    # ── Search ────────────────────────────────────────────────────────────────

    @classmethod
    def search_vectors(
        cls,
        company_id: int,
        query_vector: List[float],
        top_k: int,
        dimension: int,
    ) -> List[Tuple[int, float]]:
        """
        Search the company FAISS index.
        Returns list of (embedding_id, cosine_similarity_score).
        """
        t0 = time.perf_counter()
        index = cls.load_index(company_id, dimension)

        if index.ntotal == 0:
            logger.info(
                "faiss | search | company_id=%d | index_empty | returning_empty",
                company_id,
            )
            return []

        np_query = np.array([query_vector], dtype=np.float32)
        norm = np.linalg.norm(np_query)
        if norm > 0:
            np_query = np_query / norm

        distances, indices = index.search(np_query, top_k)

        results: List[Tuple[int, float]] = [
            (int(idx), float(score))
            for score, idx in zip(distances[0], indices[0])
            if idx != -1
        ]

        elapsed_ms = int((time.perf_counter() - t0) * 1000)
        top_score = results[0][1] if results else 0.0
        logger.info(
            "faiss | search_complete | company_id=%d | top_k=%d | results=%d "
            "| top_score=%.4f | duration_ms=%d",
            company_id, top_k, len(results), top_score, elapsed_ms,
        )
        return results
