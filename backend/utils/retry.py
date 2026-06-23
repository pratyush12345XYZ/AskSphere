"""
Retry utilities for AskSphere.

Provides a decorator and a context-manager for retrying Gemini / network calls
with exponential back-off + full jitter.

Transient errors that trigger a retry:
  - ConnectionError, TimeoutError, OSError (network-level)
  - google.api_core.exceptions: ServiceUnavailable, InternalServerError,
    DeadlineExceeded, ResourceExhausted (429 / quota)

Errors that are NOT retried (permanent):
  - google.api_core.exceptions: PermissionDenied, Unauthenticated,
    InvalidArgument, NotFound
  - Safety / policy blocks (detected via finish_reason from the generator)
  - Any non-transient ValueError / TypeError
"""

from __future__ import annotations

import functools
import logging
import random
import time
from typing import Any, Callable, FrozenSet, Optional, Tuple, Type

logger = logging.getLogger(__name__)

# ── Transient exception types ─────────────────────────────────────────────────

def _build_transient_exceptions() -> Tuple[type, ...]:
    """
    Build the tuple of exception classes that should trigger a retry.
    Gracefully handles environments where google-api-core is not installed.
    """
    base: list[type] = [ConnectionError, TimeoutError, OSError]

    try:
        import google.api_core.exceptions as gex  # type: ignore

        base += [
            gex.ServiceUnavailable,   # 503
            gex.InternalServerError,  # 500
            gex.DeadlineExceeded,     # 504
            gex.ResourceExhausted,    # 429 – rate limit / quota
        ]
    except ImportError:
        pass

    return tuple(base)


def _build_permanent_exceptions() -> Tuple[type, ...]:
    """
    Build the tuple of exception classes that must NOT be retried.
    """
    base: list[type] = []

    try:
        import google.api_core.exceptions as gex  # type: ignore

        base += [
            gex.PermissionDenied,    # 403 – bad API key / project
            gex.Unauthenticated,     # 401
            gex.InvalidArgument,     # 400 – malformed request
            gex.NotFound,            # 404
        ]
    except ImportError:
        pass

    return tuple(base) if base else (type(None),)  # sentinel if no google-api-core


_TRANSIENT_EXCEPTIONS: Tuple[type, ...] = _build_transient_exceptions()
_PERMANENT_EXCEPTIONS: Tuple[type, ...] = _build_permanent_exceptions()


# ── Core retry logic ──────────────────────────────────────────────────────────

def retry_call(
    func: Callable[..., Any],
    args: tuple = (),
    kwargs: Optional[dict] = None,
    max_attempts: int = 3,
    base_delay: float = 1.0,
    max_delay: float = 30.0,
    operation_name: str = "",
) -> Any:
    """
    Execute *func* with positional *args* and keyword *kwargs*, retrying on
    transient failures with exponential back-off + full jitter.

    Parameters
    ----------
    func           : Callable to execute.
    args           : Positional arguments for *func*.
    kwargs         : Keyword arguments for *func*.
    max_attempts   : Maximum number of total attempts (default 3).
    base_delay     : Starting delay in seconds (default 1.0).
    max_delay      : Cap on the computed delay (default 30.0 s).
    operation_name : Human-readable label for log messages.

    Returns
    -------
    The return value of *func* on success.

    Raises
    ------
    The last exception if all attempts are exhausted.
    """
    if kwargs is None:
        kwargs = {}

    label = operation_name or getattr(func, "__name__", str(func))
    last_exc: Optional[Exception] = None

    for attempt in range(1, max_attempts + 1):
        try:
            result = func(*args, **kwargs)
            if attempt > 1:
                logger.info(
                    "retry | operation=%s | attempt=%d | status=success",
                    label, attempt,
                )
            return result

        except _PERMANENT_EXCEPTIONS as exc:
            # Never retry permanent errors
            logger.error(
                "retry | operation=%s | attempt=%d | status=permanent_failure "
                "| exc_type=%s | error=%s",
                label, attempt, type(exc).__name__, exc,
                exc_info=False,
            )
            raise

        except _TRANSIENT_EXCEPTIONS as exc:
            last_exc = exc
            if attempt >= max_attempts:
                break

            # Exponential back-off with full jitter
            delay = min(base_delay * (2 ** (attempt - 1)), max_delay)
            jitter = random.uniform(0, delay)
            wait = round(delay + jitter, 2)

            logger.warning(
                "retry | operation=%s | attempt=%d/%d | exc_type=%s | error=%s "
                "| retry_in=%.2fs",
                label, attempt, max_attempts,
                type(exc).__name__, exc,
                wait,
            )
            time.sleep(wait)

        except Exception as exc:
            # Unknown / non-transient — re-raise immediately
            logger.error(
                "retry | operation=%s | attempt=%d | status=non_transient_failure "
                "| exc_type=%s | error=%s",
                label, attempt, type(exc).__name__, exc,
                exc_info=True,
            )
            raise

    # Exhausted all retries
    logger.error(
        "retry | operation=%s | status=all_attempts_exhausted | max_attempts=%d "
        "| last_exc_type=%s | last_error=%s",
        label, max_attempts,
        type(last_exc).__name__ if last_exc else "None", last_exc,
        exc_info=True,
    )
    raise last_exc  # type: ignore[misc]


# ── Decorator interface ────────────────────────────────────────────────────────

def retry_on_transient(
    max_attempts: int = 3,
    base_delay: float = 1.0,
    max_delay: float = 30.0,
) -> Callable[[Callable[..., Any]], Callable[..., Any]]:
    """
    Decorator factory.  Usage::

        @retry_on_transient(max_attempts=3, base_delay=1.0)
        def call_gemini(...):
            ...
    """
    def decorator(func: Callable[..., Any]) -> Callable[..., Any]:
        @functools.wraps(func)
        def wrapper(*args: Any, **kwargs: Any) -> Any:
            return retry_call(
                func,
                args=args,
                kwargs=kwargs,
                max_attempts=max_attempts,
                base_delay=base_delay,
                max_delay=max_delay,
                operation_name=func.__qualname__,
            )
        return wrapper
    return decorator
