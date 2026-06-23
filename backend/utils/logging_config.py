"""
Centralized logging configuration for AskSphere.

Features:
  - Colored console output (development)
  - Rotating file handler → logs/asksphere.log  (all levels)
  - Rotating file handler → logs/errors.log     (ERROR+ only)
  - SensitiveDataFilter  — scrubs API keys, tokens, passwords from log messages
  - RequestIdFilter      — injects per-request UUID for tracing
  - get_logger()         — factory used by every module

Usage:
    from backend.utils.logging_config import setup_logging, get_logger

    setup_logging()                        # call once at app startup
    logger = get_logger(__name__)          # in every module
"""

from __future__ import annotations

import logging
import logging.handlers
import os
import re
import uuid
from pathlib import Path
from typing import Optional

# ── Optional dependency ─────────────────────────────────────────────────────
try:
    import colorlog  # type: ignore
    _COLORLOG_AVAILABLE = True
except ImportError:
    _COLORLOG_AVAILABLE = False

# ── Paths ───────────────────────────────────────────────────────────────────
_BASE_DIR = Path(__file__).resolve().parent.parent.parent  # project root
_LOG_DIR = _BASE_DIR / "logs"

# ── Patterns that must never appear in log output ───────────────────────────
_SENSITIVE_PATTERNS = re.compile(
    r"(api[_\-]?key|apikey|password|passwd|pwd|token|secret|authorization|bearer|jwt)[^\s=:]*"
    r"[\s=:]+([^\s,;\"'&\n]{4,})",
    re.IGNORECASE,
)
_REDACTED = r"\1=<REDACTED>"


# ── Filters ─────────────────────────────────────────────────────────────────

class SensitiveDataFilter(logging.Filter):
    """
    Scrubs known-sensitive values from every log record before it is emitted.
    Only operates on string fields — int/float args are left untouched so that
    %-style format specifiers like %d still work correctly.
    """

    def filter(self, record: logging.LogRecord) -> bool:  # noqa: A003
        if isinstance(record.msg, str):
            record.msg = self._scrub(record.msg)
        if record.args:
            if isinstance(record.args, dict):
                record.args = {
                    k: self._scrub(v) if isinstance(v, str) else v
                    for k, v in record.args.items()
                }
            elif isinstance(record.args, tuple):
                record.args = tuple(
                    self._scrub(a) if isinstance(a, str) else a
                    for a in record.args
                )
        return True

    @staticmethod
    def _scrub(text: str) -> str:
        return _SENSITIVE_PATTERNS.sub(_REDACTED, text)


class RequestIdFilter(logging.Filter):
    """
    Injects a ``request_id`` attribute into every LogRecord.
    The value defaults to "system" when no active request context exists.
    It is overridden per-request by the FastAPI middleware.
    """

    def filter(self, record: logging.LogRecord) -> bool:  # noqa: A003
        if not hasattr(record, "request_id"):
            record.request_id = "system"
        return True


# ── Thread-local request-ID store ───────────────────────────────────────────
import threading

_request_id_ctx: threading.local = threading.local()


def set_request_id(request_id: str) -> None:
    """Set the request ID for the current thread."""
    _request_id_ctx.value = request_id


def get_request_id() -> str:
    """Return the current thread's request ID (or a new UUID if none set)."""
    return getattr(_request_id_ctx, "value", str(uuid.uuid4())[:8])


class DynamicRequestIdFilter(logging.Filter):
    """
    Injects the *current thread's* request ID so that log lines within a
    FastAPI request handler are automatically tagged.
    """

    def filter(self, record: logging.LogRecord) -> bool:  # noqa: A003
        record.request_id = get_request_id()
        return True


# ── Formatters ───────────────────────────────────────────────────────────────

_PLAIN_FMT = (
    "%(asctime)s | %(levelname)-8s | %(request_id)s | %(name)-40s | %(message)s"
)
_DATE_FMT = "%Y-%m-%d %H:%M:%S"

_COLOR_FMT = (
    "%(log_color)s%(asctime)s%(reset)s | "
    "%(log_color)s%(levelname)-8s%(reset)s | "
    "%(cyan)s%(request_id)s%(reset)s | "
    "%(name)-40s | "
    "%(log_color)s%(message)s%(reset)s"
)

_LOG_COLORS = {
    "DEBUG":    "white",
    "INFO":     "green",
    "WARNING":  "yellow",
    "ERROR":    "red",
    "CRITICAL": "bold_red",
}


def _make_console_handler() -> logging.StreamHandler:
    handler = logging.StreamHandler()
    if _COLORLOG_AVAILABLE:
        formatter = colorlog.ColoredFormatter(
            _COLOR_FMT,
            datefmt=_DATE_FMT,
            log_colors=_LOG_COLORS,
            reset=True,
            style="%",
        )
    else:
        formatter = logging.Formatter(_PLAIN_FMT, datefmt=_DATE_FMT)
    handler.setFormatter(formatter)
    handler.setLevel(logging.DEBUG)
    return handler


def _make_file_handler(
    filename: str,
    level: int = logging.DEBUG,
    max_bytes: int = 10 * 1024 * 1024,  # 10 MB
    backup_count: int = 5,
) -> logging.handlers.RotatingFileHandler:
    _LOG_DIR.mkdir(parents=True, exist_ok=True)
    handler = logging.handlers.RotatingFileHandler(
        _LOG_DIR / filename,
        maxBytes=max_bytes,
        backupCount=backup_count,
        encoding="utf-8",
    )
    handler.setFormatter(logging.Formatter(_PLAIN_FMT, datefmt=_DATE_FMT))
    handler.setLevel(level)
    return handler


# ── Public API ───────────────────────────────────────────────────────────────

def setup_logging(level: int = logging.DEBUG) -> None:
    """
    Configure the root logger. Call once at application startup (in main.py).

    All handlers include the SensitiveDataFilter and DynamicRequestIdFilter.
    """
    shared_filters: list[logging.Filter] = [
        SensitiveDataFilter(),
        DynamicRequestIdFilter(),
    ]

    console_handler = _make_console_handler()
    all_file_handler = _make_file_handler("asksphere.log", level=logging.DEBUG)
    error_file_handler = _make_file_handler("errors.log", level=logging.ERROR)

    for f in shared_filters:
        console_handler.addFilter(f)
        all_file_handler.addFilter(f)
        error_file_handler.addFilter(f)

    root = logging.getLogger()
    root.setLevel(level)

    # Remove existing handlers to avoid duplicates on hot-reload
    root.handlers.clear()
    root.addHandler(console_handler)
    root.addHandler(all_file_handler)
    root.addHandler(error_file_handler)

    # Suppress noisy third-party loggers
    for noisy in ("uvicorn.access", "httpcore", "httpx", "faiss"):
        logging.getLogger(noisy).setLevel(logging.WARNING)

    logging.getLogger(__name__).info(
        "Logging initialised | log_dir=%s | console_color=%s",
        str(_LOG_DIR),
        _COLORLOG_AVAILABLE,
    )


def get_logger(name: str) -> logging.Logger:
    """Return a named logger. Filters are inherited from the root logger."""
    return logging.getLogger(name)
