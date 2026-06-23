"""
Chat routes — authenticated RAG queries and public widget endpoint.
Full pipeline logging with per-phase timing for every query.
"""

from __future__ import annotations

import time
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.api.deps import get_company_by_api_key, get_current_user
from backend.database.db import get_db
from backend.models import ChatMessage, Company, DocumentChunk, Settings, User
from backend.rag.embedder import DocumentEmbedder
from backend.rag.generator import RagGenerator
from backend.rag.retriever import FaissRetriever
from backend.schemas import ChatHistoryResponse, ChatQueryRequest, ChatResponse
from backend.utils.logging_config import get_logger

logger = get_logger(__name__)

router = APIRouter(prefix="/chat", tags=["Chat"])


def _run_rag_pipeline(
    query: str,
    company_id: int,
    document_ids: List[int] | None,
    db: Session,
    source_label: str = "authenticated",
) -> tuple[str, list]:
    """
    Shared RAG pipeline used by both authenticated and public (widget) endpoints.
    Returns (answer, sources).
    """
    pipeline_t0 = time.perf_counter()
    logger.info(
        "chat | query_received | company_id=%d | query_len=%d | source=%s",
        company_id, len(query), source_label,
    )

    # Fetch or create settings
    company_settings = db.query(Settings).filter(Settings.company_id == company_id).first()
    if not company_settings:
        company_settings = Settings(company_id=company_id)
        db.add(company_settings)
        db.commit()
        db.refresh(company_settings)

    top_k = company_settings.top_k
    dim = DocumentEmbedder.get_embedding_dimension()

    # Embed query
    t_embed = time.perf_counter()
    query_vector = DocumentEmbedder.get_embedding(query, is_query=True)
    embed_ms = int((time.perf_counter() - t_embed) * 1000)
    logger.info(
        "chat | query_embedded | company_id=%d | embed_ms=%d", company_id, embed_ms
    )

    # FAISS retrieval
    t_retrieve = time.perf_counter()
    nearest_results = FaissRetriever.search_vectors(
        company_id=company_id,
        query_vector=query_vector,
        top_k=top_k * 2,
        dimension=dim,
    )
    retrieve_ms = int((time.perf_counter() - t_retrieve) * 1000)
    logger.info(
        "chat | faiss_retrieved | company_id=%d | raw_results=%d | retrieve_ms=%d",
        company_id, len(nearest_results), retrieve_ms,
    )

    if not nearest_results:
        logger.info(
            "chat | no_vectors_found | company_id=%d | returning_empty", company_id
        )
        return (
            "No document has been uploaded yet. Please upload documents before querying.",
            [],
        )

    # Map FAISS IDs → DB chunk records
    embedding_ids = [r[0] for r in nearest_results]
    scores_map = {r[0]: r[1] for r in nearest_results}

    chunk_query = db.query(DocumentChunk).filter(
        DocumentChunk.id.in_(embedding_ids),
        DocumentChunk.company_id == company_id,
    )
    if document_ids:
        chunk_query = chunk_query.filter(DocumentChunk.document_id.in_(document_ids))

    db_chunks = chunk_query.all()

    retrieved_with_scores = sorted(
        [(chunk, scores_map.get(chunk.id, 0.0)) for chunk in db_chunks],
        key=lambda x: x[1],
        reverse=True,
    )[:top_k]

    logger.info(
        "chat | chunks_resolved | company_id=%d | db_chunks=%d | top_k=%d "
        "| top_score=%.4f",
        company_id,
        len(retrieved_with_scores),
        top_k,
        retrieved_with_scores[0][1] if retrieved_with_scores else 0.0,
    )

    # Generate answer
    t_gen = time.perf_counter()
    answer, sources = RagGenerator.generate_answer(
        query=query,
        retrieved_chunks=retrieved_with_scores,
        company_settings=company_settings,
    )
    gen_ms = int((time.perf_counter() - t_gen) * 1000)

    total_ms = int((time.perf_counter() - pipeline_t0) * 1000)
    logger.info(
        "chat | pipeline_complete | company_id=%d | source=%s | sources=%d "
        "| gen_ms=%d | total_ms=%d",
        company_id, source_label, len(sources), gen_ms, total_ms,
    )

    return answer, sources


# ── Authenticated chat endpoint ───────────────────────────────────────────────

@router.post("", response_model=ChatResponse)
def query_rag(
    request: ChatQueryRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    start_time = time.time()

    answer, sources = _run_rag_pipeline(
        query=request.query,
        company_id=current_user.company_id,
        document_ids=request.document_ids,
        db=db,
        source_label="authenticated",
    )

    elapsed_ms = int((time.time() - start_time) * 1000)

    chat_msg = ChatMessage(
        company_id=current_user.company_id,
        user_id=current_user.id,
        query=request.query,
        answer=answer,
        response_time_ms=elapsed_ms,
        sources=sources,
    )
    db.add(chat_msg)
    db.commit()

    return ChatResponse(answer=answer, sources=sources)


# ── Chat history ──────────────────────────────────────────────────────────────

@router.get("/history", response_model=List[ChatHistoryResponse])
def get_chat_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    history = (
        db.query(ChatMessage)
        .filter(ChatMessage.company_id == current_user.company_id)
        .order_by(ChatMessage.created_at.desc())
        .limit(100)
        .all()
    )
    logger.debug(
        "chat | history_fetched | company_id=%d | count=%d",
        current_user.company_id, len(history),
    )
    return history


@router.delete("/history")
def clear_chat_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    deleted = (
        db.query(ChatMessage)
        .filter(ChatMessage.company_id == current_user.company_id)
        .delete()
    )
    db.commit()
    logger.info(
        "chat | history_cleared | company_id=%d | deleted=%d",
        current_user.company_id, deleted,
    )
    return {"detail": "Chat history cleared"}


# ── Public widget endpoint ────────────────────────────────────────────────────

@router.post("/public/chat", response_model=ChatResponse)
def query_rag_public(
    request: ChatQueryRequest,
    company: Company = Depends(get_company_by_api_key),
    db: Session = Depends(get_db),
):
    logger.info(
        "chat | widget_query | company_id=%d | query_len=%d",
        company.id, len(request.query),
    )
    start_time = time.time()

    answer, sources = _run_rag_pipeline(
        query=request.query,
        company_id=company.id,
        document_ids=request.document_ids,
        db=db,
        source_label="widget",
    )

    elapsed_ms = int((time.time() - start_time) * 1000)

    chat_msg = ChatMessage(
        company_id=company.id,
        user_id=None,  # Anonymous widget request
        query=request.query,
        answer=answer,
        response_time_ms=elapsed_ms,
        sources=sources,
    )
    db.add(chat_msg)
    db.commit()

    return ChatResponse(answer=answer, sources=sources)
