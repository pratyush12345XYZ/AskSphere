"""
Authentication routes — login, signup, logout.
Logs auth events without exposing passwords, tokens, or full email addresses.
"""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.database.db import get_db
from backend.models import User, Company, Settings
from backend.schemas import UserSignupRequest, UserLoginRequest, TokenResponse, UserResponse
from backend.utils.security import get_password_hash, verify_password, create_access_token
from backend.utils.logging_config import get_logger

logger = get_logger(__name__)

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _email_domain(email: str) -> str:
    """Return only the domain part of an email for safe logging."""
    try:
        return email.split("@")[1]
    except Exception:
        return "<unknown>"


@router.post("/signup", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def signup(request: UserSignupRequest, db: Session = Depends(get_db)):
    logger.info(
        "auth | signup_attempt | email_domain=%s | company_name=%s",
        _email_domain(request.email), request.company_name,
    )

    # Check if company name already exists
    company = db.query(Company).filter(Company.name == request.company_name).first()
    if company:
        logger.warning(
            "auth | signup_failed | reason=company_already_exists | company_name=%s",
            request.company_name,
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Company already registered",
        )

    # Check if user email already exists
    user = db.query(User).filter(User.email == request.email).first()
    if user:
        logger.warning(
            "auth | signup_failed | reason=email_already_registered | email_domain=%s",
            _email_domain(request.email),
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email address already registered",
        )

    # Create company
    new_company = Company(
        name=request.company_name,
        api_key=f"sk_live_{uuid.uuid4().hex}",
    )
    db.add(new_company)
    db.commit()
    db.refresh(new_company)

    logger.info(
        "auth | company_created | company_id=%d | company_name=%s",
        new_company.id, new_company.name,
    )

    # Create default settings
    db.add(Settings(
        company_id=new_company.id,
        chunk_size=500,
        chunk_overlap=50,
        top_k=5,
        similarity_threshold=0.3,
        gemini_temperature=0.7,
        max_tokens=1024,
    ))

    # Create user
    new_user = User(
        id=str(uuid.uuid4()),
        email=request.email,
        hashed_password=get_password_hash(request.password),
        company_id=new_company.id,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    logger.info(
        "auth | signup_success | user_id=%s | email_domain=%s | company_id=%d",
        new_user.id, _email_domain(request.email), new_company.id,
    )
    return new_user


@router.post("/login", response_model=TokenResponse)
def login(request: UserLoginRequest, db: Session = Depends(get_db)):
    logger.info(
        "auth | login_attempt | email_domain=%s", _email_domain(request.email)
    )

    user = db.query(User).filter(User.email == request.email).first()

    if not user or not user.hashed_password:
        logger.warning(
            "auth | login_failed | reason=user_not_found | email_domain=%s",
            _email_domain(request.email),
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
        )

    if not verify_password(request.password, user.hashed_password):
        logger.warning(
            "auth | login_failed | reason=wrong_password | email_domain=%s | user_id=%s",
            _email_domain(request.email), user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
        )

    access_token = create_access_token(
        data={"sub": user.id, "email": user.email, "company_id": user.company_id}
    )

    logger.info(
        "auth | login_success | user_id=%s | company_id=%d",
        user.id, user.company_id,
    )

    return TokenResponse(
        access_token=access_token,
        user={
            "id": user.id,
            "email": user.email,
            "company_id": user.company_id,
            "company_name": user.company.name,
        },
    )


@router.post("/logout")
def logout():
    logger.info("auth | logout")
    return {"detail": "Successfully logged out"}
