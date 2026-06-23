"""
RAG answer generator with retry logic, safety-aware response parsing,
structured logging, and per-phase timing metrics.
"""

from __future__ import annotations

import time
from typing import Any, Dict, List, Optional, Tuple

from backend.utils.config import settings
from backend.utils.logging_config import get_logger
from backend.utils.retry import retry_call
from backend.models import DocumentChunk, Settings

logger = get_logger(__name__)

# ── Finish reasons that indicate a blocked / incomplete response ───────────────
_BLOCKED_FINISH_REASONS = frozenset(
    {"SAFETY", "RECITATION", "OTHER", "PROHIBITED_CONTENT", "SPII", "BLOCKLIST"}
)


# ── Safe response text extraction ─────────────────────────────────────────────

def _extract_text_from_response(response) -> Optional[str]:
    """
    Safely extract the text from a Gemini GenerateContentResponse.
    Returns the text string on success, or None if blocked / empty.
    """
    # Fast path — works when the response is clean
    try:
        text = response.text
        if text and text.strip():
            return text.strip()
        return None
    except Exception:
        pass  # Fall through to manual candidate inspection

    # Manual candidate inspection
    try:
        candidates = getattr(response, "candidates", None)
        if not candidates:
            logger.warning("gemini | no_candidates_returned")
            return None

        candidate = candidates[0]
        finish_reason = getattr(candidate, "finish_reason", None)

        if finish_reason is not None:
            reason_name = (
                finish_reason.name
                if hasattr(finish_reason, "name")
                else str(finish_reason)
            )
            if reason_name in _BLOCKED_FINISH_REASONS:
                logger.warning(
                    "gemini | response_blocked | finish_reason=%s", reason_name
                )
                return None

        content = getattr(candidate, "content", None)
        if content is None:
            return None

        parts = getattr(content, "parts", [])
        texts = [p.text for p in parts if hasattr(p, "text") and p.text]
        combined = "".join(texts).strip()
        return combined if combined else None

    except Exception:
        logger.error("gemini | response_parse_failed", exc_info=True)

    return None


# ── Gemini API call (isolated for retry wrapping) ─────────────────────────────

def _call_gemini(model, prompt: str):
    """Execute a single Gemini generate_content call."""
    return model.generate_content(
        contents=[{"role": "user", "parts": [prompt]}]
    )


# ── Main generator class ──────────────────────────────────────────────────────

class RagGenerator:
    @classmethod
    def generate_answer(
        cls,
        query: str,
        retrieved_chunks: List[Tuple[DocumentChunk, float]],
        company_settings: Settings,
    ) -> Tuple[str, List[Dict[str, Any]]]:
        """
        Generate a grounded completion using the Gemini API.

        Returns
        -------
        Tuple[answer_text, sources_list]
        """
        t0 = time.perf_counter()
        query_len = len(query)

        logger.info(
            "rag | generate_start | query_len=%d | retrieved_chunks=%d",
            query_len, len(retrieved_chunks),
        )

        # 1. Filter by similarity threshold ───────────────────────────────────
        threshold = (
            company_settings.similarity_threshold if company_settings else 0.0
        )
        filtered: List[Tuple[DocumentChunk, float]] = [
            (chunk, score)
            for chunk, score in retrieved_chunks
            if score >= threshold
        ]

        logger.info(
            "rag | similarity_filter | threshold=%.2f | before=%d | after=%d",
            threshold, len(retrieved_chunks), len(filtered),
        )

        if not filtered:
            logger.info("rag | no_relevant_chunks | returning_empty_response")
            return (
                "No relevant information was found in your documents for this query. "
                "Please try rephrasing your question or uploading more relevant documents.",
                [],
            )

        # 2. Build context and source citations ───────────────────────────────
        context_blocks: List[str] = []
        sources: List[Dict[str, Any]] = []
        seen_sources: set = set()

        for chunk, score in filtered:
            filename = chunk.document.filename
            page = chunk.page_number
            page_info = f", Page: {page}" if page else ""
            context_blocks.append(
                f"[Source: {filename}{page_info}, Similarity: {score:.2f}]\n{chunk.text}\n"
            )
            source_key = (filename, page)
            if source_key not in seen_sources:
                seen_sources.add(source_key)
                sources.append({"filename": filename, "page": page, "similarity": score})

        context = "\n---\n".join(context_blocks)
        context_chars = len(context)

        logger.info(
            "rag | context_built | sources=%d | context_chars=%d",
            len(sources), context_chars,
        )

        # 3. Build prompt ──────────────────────────────────────────────────────
        system_instruction = (
            "You are AskSphere, an expert Enterprise AI Knowledge Assistant. "
            "Your task is to answer the user's query based ONLY on the provided document context below.\n\n"
            "CRITICAL GROUNDING RULES:\n"
            "1. Answer the query using ONLY the provided document context. "
            "Do NOT use general training knowledge or assume facts outside of this context.\n"
            "2. If the context does not contain the answer, say exactly: "
            "'I cannot find the answer to this question in the uploaded documents.' "
            "Do not say anything else or make up an answer.\n"
            "3. Do not hallucinate or extrapolate beyond the provided text.\n"
            "4. Format your response with clean Markdown (headers, bullet points, bold, "
            "inline code or code blocks where applicable).\n"
            "5. Append inline citation references when citing details. "
            "Example: 'The policy allows 15 days of PTO (Source: HR_Handbook.pdf, Page: 4).'\n\n"
            f"--- CONTEXT START ---\n{context}\n--- CONTEXT END ---"
        )
        full_prompt = f"{system_instruction}\n\nUser Question: {query}"

        # 4. Call Gemini ───────────────────────────────────────────────────────
        if settings.GEMINI_API_KEY:
            try:
                import google.generativeai as genai  # type: ignore

                genai.configure(api_key=settings.GEMINI_API_KEY)

                temp = company_settings.gemini_temperature if company_settings else 0.7
                max_tokens = company_settings.max_tokens if company_settings else 1024

                model = genai.GenerativeModel(
                    model_name="gemini-2.5-flash",
                    generation_config={
                        "temperature": temp,
                        "max_output_tokens": max_tokens,
                    },
                    # Relaxed safety settings for enterprise factual content
                    safety_settings=[
                        {"category": "HARM_CATEGORY_HARASSMENT",        "threshold": "BLOCK_ONLY_HIGH"},
                        {"category": "HARM_CATEGORY_HATE_SPEECH",       "threshold": "BLOCK_ONLY_HIGH"},
                        {"category": "HARM_CATEGORY_SEXUALLY_EXPLICIT", "threshold": "BLOCK_ONLY_HIGH"},
                        {"category": "HARM_CATEGORY_DANGEROUS_CONTENT", "threshold": "BLOCK_ONLY_HIGH"},
                    ],
                )

                logger.info(
                    "rag | gemini_request_start | model=gemini-2.5-flash "
                    "| temperature=%.1f | max_tokens=%d",
                    temp, max_tokens,
                )
                gemini_t0 = time.perf_counter()

                response = retry_call(
                    _call_gemini,
                    args=(model, full_prompt),
                    max_attempts=3,
                    base_delay=1.0,
                    operation_name="gemini_generate_content",
                )

                gemini_ms = int((time.perf_counter() - gemini_t0) * 1000)

                # Extract token usage if available
                usage = getattr(response, "usage_metadata", None)
                prompt_tokens = getattr(usage, "prompt_token_count", "n/a")
                output_tokens = getattr(usage, "candidates_token_count", "n/a")

                logger.info(
                    "rag | gemini_response_received | duration_ms=%d "
                    "| prompt_tokens=%s | output_tokens=%s",
                    gemini_ms, prompt_tokens, output_tokens,
                )

                answer = _extract_text_from_response(response)

                if answer:
                    total_ms = int((time.perf_counter() - t0) * 1000)
                    logger.info(
                        "rag | generate_complete | answer_len=%d | sources=%d "
                        "| total_duration_ms=%d",
                        len(answer), len(sources), total_ms,
                    )
                    return answer, sources

                # Blocked / empty response
                logger.warning(
                    "rag | gemini_empty_or_blocked_response | query_len=%d",
                    query_len,
                )
                return (
                    "The AI assistant was unable to generate a response for this query. "
                    "This may be due to content safety filters. "
                    "Please try rephrasing your question.",
                    sources,
                )

            except Exception:
                logger.error(
                    "rag | gemini_call_failed | query_len=%d",
                    query_len,
                    exc_info=True,
                )
                return (
                    "The AI service encountered an error. "
                    "Please verify your Gemini API key is correct and try again.",
                    [],
                )

        # 5. Mock fallback (no API key configured) ─────────────────────────────
        logger.warning(
            "rag | mock_mode | reason=no_gemini_api_key | chunks=%d",
            len(filtered),
        )
        mock_answer = (
            f"### AskSphere (Mock Mode)\n\n"
            f"You asked: **\"{query}\"**\n\n"
            f"Here is a mock answer based on {len(filtered)} retrieved text segment(s).\n\n"
            "**Citations:**\n"
        )
        for src in sources[:3]:
            page_str = f"page {src['page']}" if src["page"] else "unknown page"
            mock_answer += (
                f"- Cited from `{src['filename']}` ({page_str}) "
                f"with similarity `{src['similarity']:.2f}`.\n"
            )

        total_ms = int((time.perf_counter() - t0) * 1000)
        logger.info(
            "rag | generate_complete | mode=mock | duration_ms=%d", total_ms
        )
        return mock_answer, sources
