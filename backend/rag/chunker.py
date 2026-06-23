"""
Document chunker with structured logging and per-phase timing.
"""

from __future__ import annotations

import re
import time
from pathlib import Path
from typing import Any, Dict, List

import fitz  # PyMuPDF
import docx

from backend.utils.logging_config import get_logger

logger = get_logger(__name__)


class DocumentChunker:
    # ── Text extraction ──────────────────────────────────────────────────────

    @staticmethod
    def extract_text_by_page(file_path: Path, file_type: str) -> List[Dict[str, Any]]:
        """
        Extract text from a document grouped by page.
        Returns: [{\"page\": 1, \"text\": \"...\"}]
        """
        t0 = time.perf_counter()
        pages: List[Dict[str, Any]] = []
        file_path_str = str(file_path)

        if file_type == "pdf":
            doc = fitz.open(file_path_str)
            for page_idx, page in enumerate(doc):
                text = page.get_text()
                pages.append({"page": page_idx + 1, "text": text})
            doc.close()

        elif file_type == "docx":
            doc = docx.Document(file_path_str)
            current_page_text: List[str] = []
            page_num = 1
            word_count = 0

            for para in doc.paragraphs:
                para_text = para.text.strip()
                if not para_text:
                    continue
                current_page_text.append(para_text)
                word_count += len(para_text.split())

                if word_count >= 400:
                    pages.append({"page": page_num, "text": "\n".join(current_page_text)})
                    current_page_text = []
                    word_count = 0
                    page_num += 1

            if current_page_text:
                pages.append({"page": page_num, "text": "\n".join(current_page_text)})

        elif file_type in ("txt", "md"):
            with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
                content = f.read()

            page_size = 2000
            for idx in range(0, len(content), page_size):
                pages.append({
                    "page": (idx // page_size) + 1,
                    "text": content[idx: idx + page_size],
                })

        else:
            logger.warning(
                "chunker | unsupported_file_type | file_type=%s | filename=%s",
                file_type, file_path.name,
            )

        elapsed_ms = int((time.perf_counter() - t0) * 1000)
        total_chars = sum(len(p["text"]) for p in pages)

        logger.info(
            "chunker | extract_complete | filename=%s | file_type=%s "
            "| pages=%d | total_chars=%d | duration_ms=%d",
            file_path.name, file_type, len(pages), total_chars, elapsed_ms,
        )
        return pages

    # ── Sentence splitting ────────────────────────────────────────────────────

    @classmethod
    def split_into_sentences(cls, text: str) -> List[str]:
        sentence_endings = re.compile(
            r"(?<!\w\.\w.)(?<![A-Z][a-z]\.)(?<=\.|\?)\s"
        )
        sentences = sentence_endings.split(text.replace("\n", " "))
        return [s.strip() for s in sentences if s.strip()]

    # ── Public chunking entry-point ───────────────────────────────────────────

    @classmethod
    def chunk_document(
        cls,
        file_path: Path,
        file_type: str,
        chunk_size: int,
        chunk_overlap: int,
    ) -> List[Dict[str, Any]]:
        """
        Extract text and split into overlapping sentence-boundary chunks.
        Returns: [{\"chunk_index\": 0, \"page\": 1, \"text\": \"...\"}]
        """
        t0 = time.perf_counter()
        logger.info(
            "chunker | start | filename=%s | file_type=%s | chunk_size=%d | chunk_overlap=%d",
            file_path.name, file_type, chunk_size, chunk_overlap,
        )

        raw_pages = cls.extract_text_by_page(file_path, file_type)

        if not raw_pages:
            logger.warning(
                "chunker | no_pages_extracted | filename=%s | file_type=%s",
                file_path.name, file_type,
            )
            return []

        chunks: List[Dict[str, Any]] = []
        chunk_idx = 0

        for page_data in raw_pages:
            page_num = page_data["page"]
            text = page_data["text"]

            sentences = cls.split_into_sentences(text)
            if not sentences:
                continue

            current_chunk_sentences: List[str] = []
            current_len = 0

            for sentence in sentences:
                sentence_len = len(sentence)

                if current_len + sentence_len > chunk_size and current_chunk_sentences:
                    chunk_text = " ".join(current_chunk_sentences)
                    chunks.append({
                        "chunk_index": chunk_idx,
                        "page": page_num,
                        "text": chunk_text,
                    })
                    chunk_idx += 1

                    # Backtrack for overlap
                    overlap_sentences: List[str] = []
                    overlap_len = 0
                    for s in reversed(current_chunk_sentences):
                        if overlap_len + len(s) <= chunk_overlap:
                            overlap_sentences.insert(0, s)
                            overlap_len += len(s)
                        else:
                            break

                    current_chunk_sentences = overlap_sentences
                    current_len = overlap_len

                current_chunk_sentences.append(sentence)
                current_len += sentence_len + 1

            if current_chunk_sentences:
                chunks.append({
                    "chunk_index": chunk_idx,
                    "page": page_num,
                    "text": " ".join(current_chunk_sentences),
                })
                chunk_idx += 1

        elapsed_ms = int((time.perf_counter() - t0) * 1000)
        logger.info(
            "chunker | complete | filename=%s | total_chunks=%d | duration_ms=%d",
            file_path.name, len(chunks), elapsed_ms,
        )
        return chunks
