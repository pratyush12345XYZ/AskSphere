"""
Storage service — file save / delete with structured logging.
"""

from __future__ import annotations

import os
import re
from pathlib import Path

from fastapi import UploadFile

from backend.utils.config import settings
from backend.utils.logging_config import get_logger

logger = get_logger(__name__)


class StorageService:
    @staticmethod
    def sanitize_filename(filename: str) -> str:
        filename = os.path.basename(filename)
        filename = re.sub(r"[^a-zA-Z0-9._-]", "_", filename)
        while ".." in filename:
            filename = filename.replace("..", ".")
        return filename

    @classmethod
    def save_file(cls, file: UploadFile, company_id: int) -> tuple[Path, int]:
        company_dir = settings.UPLOAD_DIR / str(company_id)
        company_dir.mkdir(parents=True, exist_ok=True)

        safe_name = cls.sanitize_filename(file.filename or "unnamed_file")
        dest_path = company_dir / safe_name

        logger.info(
            "storage | save_start | company_id=%d | filename=%s",
            company_id, safe_name,
        )

        size_bytes = 0
        try:
            with open(dest_path, "wb") as f:
                while chunk := file.file.read(1024 * 1024):
                    f.write(chunk)
                    size_bytes += len(chunk)
        except OSError:
            logger.error(
                "storage | save_failed | company_id=%d | filename=%s",
                company_id, safe_name,
                exc_info=True,
            )
            raise

        logger.info(
            "storage | save_complete | company_id=%d | filename=%s | size_bytes=%d",
            company_id, safe_name, size_bytes,
        )
        return dest_path, size_bytes

    @staticmethod
    def delete_file(file_path: str) -> bool:
        path = Path(file_path)
        try:
            if path.exists():
                path.unlink()
                logger.info(
                    "storage | delete_complete | path=%s", path.name
                )
                return True
            logger.debug(
                "storage | delete_skipped | file_not_found | path=%s", path.name
            )
            return False
        except OSError:
            logger.error(
                "storage | delete_failed | path=%s", path.name,
                exc_info=True,
            )
            return False
