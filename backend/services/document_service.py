"""
Background document processing service with per-phase timing and structured logging.
"""

from __future__ import annotations

import time
from pathlib import Path

from sqlalchemy.orm import Session

from backend.models import Document, DocumentChunk, Settings
from backend.rag.chunker import DocumentChunker
from backend.rag.embedder import DocumentEmbedder
from backend.rag.retriever import FaissRetriever
from backend.services.storage_service import StorageService
from backend.utils.logging_config import get_logger

logger = get_logger(__name__)


def process_document_task(
    db: Session,
    document_id: int,
    company_id: int,
    file_path_str: str,
    file_type: str,
) -> None:
    """
    Background task: parse → chunk → embed → index a single document.
    Updates document.status throughout and logs each phase with timing.
    """
    pipeline_t0 = time.perf_counter()

    logger.info(
        "doc_pipeline | start | document_id=%d | company_id=%d | file_type=%s | path=%s",
        document_id, company_id, file_type, Path(file_path_str).name,
    )

    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        logger.error(
            "doc_pipeline | document_not_found | document_id=%d | company_id=%d",
            document_id, company_id,
        )
        return

    try:
        # ── Fetch company settings ────────────────────────────────────────────
        settings_obj = db.query(Settings).filter(Settings.company_id == company_id).first()
        chunk_size = settings_obj.chunk_size if settings_obj else 500
        chunk_overlap = settings_obj.chunk_overlap if settings_obj else 50

        # ── Phase 1: Chunking ─────────────────────────────────────────────────
        doc.status = "Processing"
        db.commit()

        file_path = Path(file_path_str)
        t_chunk = time.perf_counter()

        chunks = DocumentChunker.chunk_document(file_path, file_type, chunk_size, chunk_overlap)

        chunk_ms = int((time.perf_counter() - t_chunk) * 1000)
        logger.info(
            "doc_pipeline | phase_chunking_done | document_id=%d | chunks=%d | duration_ms=%d",
            document_id, len(chunks), chunk_ms,
        )

        if not chunks:
            raise ValueError(
                "No readable text could be extracted from this document. "
                "Please ensure it is not a scanned image or an empty file."
            )

        # ── Phase 2: Persist chunk metadata ──────────────────────────────────
        doc.status = "Indexing"
        db.commit()

        t_db = time.perf_counter()
        db_chunks: list[DocumentChunk] = []
        for c in chunks:
            chunk_obj = DocumentChunk(
                document_id=document_id,
                company_id=company_id,
                chunk_index=c["chunk_index"],
                page_number=c["page"],
                text=c["text"],
                embedding_id=0,  # Temporary placeholder
            )
            db.add(chunk_obj)
            db_chunks.append(chunk_obj)

        db.commit()

        # Set embedding_id = DB primary key for FAISS ID mapping
        for chunk_obj in db_chunks:
            chunk_obj.embedding_id = chunk_obj.id
        db.commit()

        db_ms = int((time.perf_counter() - t_db) * 1000)
        logger.info(
            "doc_pipeline | phase_db_persist_done | document_id=%d | chunks=%d | duration_ms=%d",
            document_id, len(db_chunks), db_ms,
        )

        # ── Phase 3: Embedding ────────────────────────────────────────────────
        t_embed = time.perf_counter()
        texts = [c.text for c in db_chunks]
        embeddings = DocumentEmbedder.get_embeddings(texts, is_query=False)
        embed_ms = int((time.perf_counter() - t_embed) * 1000)

        logger.info(
            "doc_pipeline | phase_embedding_done | document_id=%d | vectors=%d | duration_ms=%d",
            document_id, len(embeddings), embed_ms,
        )

        # ── Phase 4: FAISS indexing ───────────────────────────────────────────
        t_faiss = time.perf_counter()
        dim = DocumentEmbedder.get_embedding_dimension()
        ids = [c.id for c in db_chunks]

        FaissRetriever.add_vectors(
            company_id=company_id,
            vectors=embeddings,
            ids=ids,
            dimension=dim,
        )

        faiss_ms = int((time.perf_counter() - t_faiss) * 1000)
        logger.info(
            "doc_pipeline | phase_faiss_indexing_done | document_id=%d | duration_ms=%d",
            document_id, faiss_ms,
        )

        # ── Done ──────────────────────────────────────────────────────────────
        doc.status = "Ready"
        db.commit()

        total_ms = int((time.perf_counter() - pipeline_t0) * 1000)
        logger.info(
            "doc_pipeline | complete | document_id=%d | company_id=%d | chunks=%d "
            "| chunk_ms=%d | embed_ms=%d | faiss_ms=%d | total_ms=%d",
            document_id, company_id, len(db_chunks),
            chunk_ms, embed_ms, faiss_ms, total_ms,
        )

    except Exception as exc:
        total_ms = int((time.perf_counter() - pipeline_t0) * 1000)
        logger.error(
            "doc_pipeline | failed | document_id=%d | company_id=%d "
            "| exc_type=%s | error=%s | total_ms=%d",
            document_id, company_id,
            type(exc).__name__, exc, total_ms,
            exc_info=True,
        )

        doc.status = "Failed"
        doc.error_message = str(exc)
        try:
            db.commit()
        except Exception:
            logger.error(
                "doc_pipeline | db_commit_failed_on_error_update | document_id=%d",
                document_id,
                exc_info=True,
            )
