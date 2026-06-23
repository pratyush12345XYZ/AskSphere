"""
AskSphere — FastAPI application entry point.

Responsibilities:
  - Bootstrap structured logging (must happen before any imports that log)
  - Create / migrate database tables
  - Register CORS middleware and request-logging middleware
  - Mount static assets
  - Include all route modules
"""

from __future__ import annotations

import os
import time
import uuid

from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy.exc import SQLAlchemyError

# ── Logging must be configured FIRST ─────────────────────────────────────────
from backend.utils.logging_config import setup_logging, get_logger, set_request_id

setup_logging()
logger = get_logger(__name__)

# ── Remaining imports (they will inherit the configured logging) ──────────────
from backend.utils.config import settings
from backend.database.db import engine, Base
from backend.api.routes import auth, documents, chat
from backend.api.routes import settings as settings_route
from backend.api.routes import dashboard


def _safe_db_host() -> str:
    """Return only the host portion of the DB URL (never credentials)."""
    try:
        url = settings.DATABASE_URL
        # Strip scheme + credentials, keep host:port/db
        after_at = url.split("@")[-1] if "@" in url else url.split("://")[-1]
        return after_at.split("?")[0]
    except Exception:
        return "<unknown>"


# ── Database initialisation ───────────────────────────────────────────────────
try:
    logger.info("Initialising database tables | db_url_host=%s", _safe_db_host())
    Base.metadata.create_all(bind=engine)
    logger.info("Database tables initialised successfully.")
except Exception:
    logger.critical("Failed to initialise database tables.", exc_info=True)


# ── FastAPI app ───────────────────────────────────────────────────────────────
app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Multi-tenant Enterprise RAG Platform API",
    version="1.0.0",
)

# ── CORS ─────────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],          # Lock down to frontend URL in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Request-logging middleware ────────────────────────────────────────────────
@app.middleware("http")
async def request_logging_middleware(request: Request, call_next):
    """
    Log every incoming request and its response:
      - Assigns a unique request_id for log tracing
      - Measures end-to-end duration
      - Never logs Authorization / Cookie headers or body content
    """
    request_id = str(uuid.uuid4())[:8]
    set_request_id(request_id)

    start = time.perf_counter()

    logger.info(
        "request_start | method=%s | path=%s | client=%s | request_id=%s",
        request.method,
        request.url.path,
        request.client.host if request.client else "unknown",
        request_id,
    )

    try:
        response = await call_next(request)
    except Exception:
        elapsed_ms = int((time.perf_counter() - start) * 1000)
        logger.error(
            "request_error | method=%s | path=%s | duration_ms=%d | request_id=%s",
            request.method, request.url.path, elapsed_ms, request_id,
            exc_info=True,
        )
        raise

    elapsed_ms = int((time.perf_counter() - start) * 1000)
    log_level = (
        logger.warning if response.status_code >= 400 else logger.info
    )
    log_level(
        "request_end | method=%s | path=%s | status=%d | duration_ms=%d | request_id=%s",
        request.method,
        request.url.path,
        response.status_code,
        elapsed_ms,
        request_id,
    )

    response.headers["X-Request-ID"] = request_id
    return response


# ── Global exception handlers ─────────────────────────────────────────────────
@app.exception_handler(SQLAlchemyError)
async def sqlalchemy_exception_handler(request: Request, exc: SQLAlchemyError):
    logger.error(
        "db_error | path=%s | exc_type=%s | error=%s",
        request.url.path, type(exc).__name__, exc,
        exc_info=True,
    )
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"error": "A database error occurred.", "code": "DATABASE_ERROR"},
    )


@app.exception_handler(Exception)
async def general_exception_handler(request: Request, exc: Exception):
    logger.error(
        "unhandled_error | path=%s | exc_type=%s | error=%s",
        request.url.path, type(exc).__name__, exc,
        exc_info=True,
    )
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"error": "An internal server error occurred.", "code": "INTERNAL_SERVER_ERROR"},
    )


# ── Static files ──────────────────────────────────────────────────────────────
_static_dir = os.path.join(os.path.dirname(__file__), "static")
os.makedirs(_static_dir, exist_ok=True)
app.mount("/static", StaticFiles(directory=_static_dir), name="static")

# ── Routers ───────────────────────────────────────────────────────────────────
app.include_router(auth.router)
app.include_router(documents.router)
app.include_router(chat.router)
app.include_router(settings_route.router)
app.include_router(dashboard.router)


@app.get("/", tags=["Health"])
def health_check():
    return {
        "status": "healthy",
        "app": settings.PROJECT_NAME,
        "embedding_provider": settings.EMBEDDING_PROVIDER,
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=True)
