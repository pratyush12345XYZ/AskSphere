"""
Settings routes — RAG configuration and API key management.
API key values are NEVER logged; only company_id and event type.
"""

from __future__ import annotations

import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.api.deps import get_current_user
from backend.database.db import get_db
from backend.models import Company, Settings, User
from backend.schemas import SettingsResponse, SettingsUpdateRequest
from backend.utils.logging_config import get_logger

logger = get_logger(__name__)

router = APIRouter(prefix="/settings", tags=["Settings"])


@router.get("", response_model=SettingsResponse)
def get_settings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings_obj = db.query(Settings).filter(
        Settings.company_id == current_user.company_id
    ).first()

    if not settings_obj:
        settings_obj = Settings(
            company_id=current_user.company_id,
            chunk_size=500,
            chunk_overlap=50,
            top_k=5,
            similarity_threshold=0.0,
            gemini_temperature=0.7,
            max_tokens=1024,
        )
        db.add(settings_obj)
        db.commit()
        db.refresh(settings_obj)
        logger.info(
            "settings | defaults_created | company_id=%d", current_user.company_id
        )

    return settings_obj


@router.post("", response_model=SettingsResponse)
def update_settings(
    request: SettingsUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings_obj = db.query(Settings).filter(
        Settings.company_id == current_user.company_id
    ).first()

    if not settings_obj:
        settings_obj = Settings(company_id=current_user.company_id)
        db.add(settings_obj)

    update_data = request.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(settings_obj, key, value)

    settings_obj.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(settings_obj)

    logger.info(
        "settings | updated | company_id=%d | fields=%s",
        current_user.company_id, list(update_data.keys()),
    )
    return settings_obj


# ── API key management ────────────────────────────────────────────────────────

@router.get("/api-key")
def get_api_key(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    company = db.query(Company).filter(Company.id == current_user.company_id).first()
    if not company:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Company not found")

    logger.info(
        "settings | api_key_fetched | company_id=%d | has_key=%s",
        current_user.company_id, company.api_key is not None,
    )
    return {"api_key": company.api_key}


@router.post("/api-key/regenerate")
def regenerate_api_key(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    company = db.query(Company).filter(Company.id == current_user.company_id).first()
    if not company:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Company not found")

    company.api_key = f"sk_live_{uuid.uuid4().hex}"
    db.commit()

    # Log event but NEVER the new key value
    logger.info(
        "settings | api_key_regenerated | company_id=%d", current_user.company_id
    )
    return {"api_key": company.api_key}


@router.post("/api-key/revoke")
def revoke_api_key(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    company = db.query(Company).filter(Company.id == current_user.company_id).first()
    if not company:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Company not found")

    company.api_key = None
    db.commit()

    logger.info(
        "settings | api_key_revoked | company_id=%d", current_user.company_id
    )
    return {"detail": "API key successfully revoked"}
