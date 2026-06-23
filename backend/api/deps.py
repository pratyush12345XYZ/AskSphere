"""
FastAPI dependency providers — authentication, company resolution.
Logs auth failures and API key usage without exposing token values.
"""

from __future__ import annotations

import uuid

from fastapi import Depends, HTTPException, status
from fastapi.security import APIKeyHeader, OAuth2PasswordBearer
from sqlalchemy.orm import Session

from backend.database.db import get_db
from backend.models import Company, User
from backend.utils.logging_config import get_logger
from backend.utils.security import decode_access_token

logger = get_logger(__name__)

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login", auto_error=False)
api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)


def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    if not token:
        logger.warning("auth | dependency | no_token_provided")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = decode_access_token(token)
    if not payload or not payload.get("sub"):
        logger.warning("auth | dependency | invalid_or_expired_token")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id = payload.get("sub")
    email = payload.get("email", "")
    provider = payload.get("provider", "local")

    user = db.query(User).filter(User.id == user_id).first()

    if not user:
        if provider == "supabase" and email:
            # Auto-provision Supabase user on first request
            logger.info(
                "auth | dependency | supabase_user_provision | user_id=%s", user_id
            )
            company = db.query(Company).first()
            if not company:
                company = Company(
                    name="Default Workspace",
                    api_key=f"sk_live_{uuid.uuid4().hex}",
                )
                db.add(company)
                db.commit()
                db.refresh(company)
                logger.info(
                    "auth | dependency | default_company_created | company_id=%d",
                    company.id,
                )

            user = User(id=user_id, email=email, company_id=company.id)
            db.add(user)
            db.commit()
            db.refresh(user)
            logger.info(
                "auth | dependency | supabase_user_created | user_id=%s | company_id=%d",
                user_id, company.id,
            )
        else:
            logger.warning(
                "auth | dependency | user_not_found | user_id=%s | provider=%s",
                user_id, provider,
            )
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not found",
            )

    return user


def get_current_company(current_user: User = Depends(get_current_user)) -> Company:
    return current_user.company


def get_company_by_api_key(
    api_key: str = Depends(api_key_header),
    db: Session = Depends(get_db),
) -> Company:
    if not api_key:
        logger.warning("auth | api_key | missing_header")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="API Key header 'X-API-Key' is missing",
        )

    company = db.query(Company).filter(Company.api_key == api_key).first()
    if not company:
        # Log presence/absence only — never log the key itself
        logger.warning("auth | api_key | invalid_or_revoked")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or revoked API Key",
        )

    logger.info(
        "auth | api_key | valid | company_id=%d", company.id
    )
    return company
