from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session
from datetime import datetime, time as datetime_time
from collections import Counter
from typing import Dict, Any

from backend.database.db import get_db
from backend.models import Document, ChatMessage, User
from backend.schemas import DashboardStatsResponse
from backend.api.deps import get_current_user

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

@router.get("/stats", response_model=DashboardStatsResponse)
def get_dashboard_stats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    
    # 1. Total Documents count
    doc_count = db.query(Document).filter(Document.company_id == company_id).count()
    
    # 2. Processing Queue count (Processing + Indexing status)
    processing_count = db.query(Document).filter(
        Document.company_id == company_id,
        Document.status.in_(["Processing", "Indexing"])
    ).count()
    
    # 3. Questions Asked (Total Chat Messages)
    questions_asked = db.query(ChatMessage).filter(ChatMessage.company_id == company_id).count()
    
    # 4. Questions Asked Today
    today_start = datetime.combine(datetime.utcnow().date(), datetime_time.min)
    questions_today = db.query(ChatMessage).filter(
        ChatMessage.company_id == company_id,
        ChatMessage.created_at >= today_start
    ).count()
    
    # 5. Average Response Time (ms)
    avg_response_res = db.query(func.avg(ChatMessage.response_time_ms)).filter(
        ChatMessage.company_id == company_id
    ).scalar()
    avg_response_time_ms = float(avg_response_res) if avg_response_res is not None else 0.0
    
    # 6. Storage Used (Bytes)
    storage_res = db.query(func.sum(Document.size_bytes)).filter(
        Document.company_id == company_id
    ).scalar()
    storage_used_bytes = int(storage_res) if storage_res is not None else 0
    
    # 7. Most Queried/Cited Documents (Calculate from ChatMessage sources JSON field in Python for DB-independence)
    chat_messages = db.query(ChatMessage).filter(
        ChatMessage.company_id == company_id,
        ChatMessage.sources.isnot(None)
    ).all()
    
    citations_counter = Counter()
    for msg in chat_messages:
        # msg.sources is expected to be a list of dicts, e.g. [{"filename": "doc.pdf", ...}]
        if isinstance(msg.sources, list):
            seen_in_message = set()
            for source in msg.sources:
                filename = source.get("filename")
                if filename and filename not in seen_in_message:
                    citations_counter[filename] += 1
                    seen_in_message.add(filename)
                    
    # Format top 5 cited files
    most_queried = []
    top_citations = citations_counter.most_common(5)
    for filename, count in top_citations:
        # Find document metadata to get size and type
        doc = db.query(Document).filter(
            Document.company_id == company_id,
            Document.filename == filename
        ).first()
        
        most_queried.append({
            "filename": filename,
            "citations": count,
            "file_type": doc.file_type if doc else "unknown",
            "size_bytes": doc.size_bytes if doc else 0
        })
        
    return DashboardStatsResponse(
        doc_count=doc_count,
        processing_count=processing_count,
        questions_asked=questions_asked,
        questions_today=questions_today,
        avg_response_time_ms=avg_response_time_ms,
        storage_used_bytes=storage_used_bytes,
        most_queried_docs=most_queried
    )
