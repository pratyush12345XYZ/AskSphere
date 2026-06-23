"""
Document management routes — upload, list, rename, delete.
"""

from __future__ import annotations

import os
from typing import List

from fastapi import (
    APIRouter, BackgroundTasks, Depends, File, Form, HTTPException,
    UploadFile, status,
)
from sqlalchemy.orm import Session

from backend.api.deps import get_current_user
from backend.database.db import get_db
from backend.models import Document, DocumentChunk, User
from backend.rag.embedder import DocumentEmbedder
from backend.rag.retriever import FaissRetriever
from backend.schemas import DocumentRenameRequest, DocumentResponse
from backend.services.document_service import process_document_task
from backend.services.storage_service import StorageService
from backend.utils.logging_config import get_logger

logger = get_logger(__name__)

router = APIRouter(prefix="/documents", tags=["Documents"])

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt", ".md"}
MAX_FILE_SIZE = 50 * 1024 * 1024  # 50 MB


@router.get("", response_model=List[DocumentResponse])
def list_documents(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    docs = (
        db.query(Document)
        .filter(Document.company_id == current_user.company_id)
        .order_by(Document.created_at.desc())
        .all()
    )
    logger.debug(
        "documents | list | company_id=%d | count=%d",
        current_user.company_id, len(docs),
    )
    return docs


@router.post("/upload", response_model=List[DocumentResponse], status_code=status.HTTP_202_ACCEPTED)
def upload_documents(
    background_tasks: BackgroundTasks,
    files: List[UploadFile] = File(...),
    category: str = Form("company"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    logger.info(
        "documents | upload_start | company_id=%d | file_count=%d",
        current_user.company_id, len(files),
    )

    uploaded_docs: List[Document] = []

    for file in files:
        _, ext = os.path.splitext(file.filename or "")
        ext = ext.lower()

        if ext not in ALLOWED_EXTENSIONS:
            logger.warning(
                "documents | upload_rejected | reason=unsupported_extension "
                "| filename=%s | ext=%s | company_id=%d",
                file.filename, ext, current_user.company_id,
            )
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail=(
                    f"Unsupported file type '{ext}'. "
                    f"Allowed: {', '.join(ALLOWED_EXTENSIONS)}"
                ),
            )

        # Save to disk
        try:
            dest_path, size_bytes = StorageService.save_file(file, current_user.company_id)
        except Exception:
            logger.error(
                "documents | save_failed | filename=%s | company_id=%d",
                file.filename, current_user.company_id,
                exc_info=True,
            )
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to save file. Please try again.",
            )

        # Validate size after save (avoids reading entire file into memory twice)
        if size_bytes > MAX_FILE_SIZE:
            StorageService.delete_file(str(dest_path))
            logger.warning(
                "documents | upload_rejected | reason=file_too_large "
                "| filename=%s | size_bytes=%d | limit=%d",
                file.filename, size_bytes, MAX_FILE_SIZE,
            )
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"File {file.filename!r} exceeds the 50 MB limit.",
            )

        # Create DB record
        doc = Document(
            company_id=current_user.company_id,
            filename=file.filename,
            file_path=str(dest_path),
            file_type=ext[1:],
            size_bytes=size_bytes,
            status="Processing",
            category=category,
        )
        db.add(doc)
        db.commit()
        db.refresh(doc)

        logger.info(
            "documents | upload_accepted | document_id=%d | filename=%s "
            "| size_bytes=%d | company_id=%d",
            doc.id, file.filename, size_bytes, current_user.company_id,
        )

        # Queue background processing
        background_tasks.add_task(
            process_document_task,
            db,
            doc.id,
            current_user.company_id,
            str(dest_path),
            ext[1:],
        )
        uploaded_docs.append(doc)

    return uploaded_docs


@router.patch("/{document_id}", response_model=DocumentResponse)
def rename_document(
    document_id: int,
    request: DocumentRenameRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = db.query(Document).filter(
        Document.id == document_id,
        Document.company_id == current_user.company_id,
    ).first()

    if not doc:
        logger.warning(
            "documents | rename_failed | reason=not_found | document_id=%d | company_id=%d",
            document_id, current_user.company_id,
        )
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")

    old_name = doc.filename
    doc.filename = request.filename
    db.commit()
    db.refresh(doc)

    logger.info(
        "documents | renamed | document_id=%d | old=%s | new=%s | company_id=%d",
        document_id, old_name, request.filename, current_user.company_id,
    )
    return doc


@router.delete("/{document_id}")
def delete_document(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = db.query(Document).filter(
        Document.id == document_id,
        Document.company_id == current_user.company_id,
    ).first()

    if not doc:
        logger.warning(
            "documents | delete_failed | reason=not_found | document_id=%d | company_id=%d",
            document_id, current_user.company_id,
        )
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")

    chunks = db.query(DocumentChunk).filter(DocumentChunk.document_id == document_id).all()
    chunk_ids = [c.id for c in chunks]

    if chunk_ids:
        dim = DocumentEmbedder.get_embedding_dimension()
        FaissRetriever.remove_vectors(current_user.company_id, chunk_ids, dim)

    StorageService.delete_file(doc.file_path)
    db.delete(doc)
    db.commit()

    logger.info(
        "documents | deleted | document_id=%d | filename=%s | chunks=%d | company_id=%d",
        document_id, doc.filename, len(chunk_ids), current_user.company_id,
    )
    return {"detail": "Document successfully deleted"}
