import uuid
from datetime import datetime
from typing import Optional, Dict, Any
from sqlalchemy.orm import Session
from app.core.database import SessionLocal
from app.models import BackendLog
from app.core.timezone import now_india, format_india_dt
import logging


logger = logging.getLogger("paper_trading")


class StructuredLogger:
    """Persists structured logs to PostgreSQL and also logs to stdout."""

    def __init__(self, db: Optional[Session] = None):
        self._db = db

    def _get_db(self) -> Session:
        if self._db is not None:
            return self._db
        return SessionLocal()

    def log(
        self,
        level: str,
        message: str,
        component: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None,
        db: Optional[Session] = None,
    ) -> str:
        log_id = str(uuid.uuid4())
        timestamp = now_india()

        # Log to stdout
        print(f"[{format_india_dt(timestamp)}] [{level}] [{component or 'system'}] {message}")

        # Persist to database
        session = db or self._get_db()
        try:
            log_entry = BackendLog(
                id=log_id,
                level=level,
                message=message,
                component=component,
                details=details,
                timestamp=timestamp,
            )
            session.add(log_entry)
            if db is None:
                session.commit()
        except Exception:
            if db is None:
                session.rollback()
            # Don't let logging failures crash the system
            pass
        finally:
            if db is None:
                session.close()

        return log_id

    def info(self, message: str, component: str = "system", details: Optional[Dict[str, Any]] = None, db: Optional[Session] = None):
        return self.log("INFO", message, component, details, db)

    def warning(self, message: str, component: str = "system", details: Optional[Dict[str, Any]] = None, db: Optional[Session] = None):
        return self.log("WARNING", message, component, details, db)

    def error(self, message: str, component: str = "system", details: Optional[Dict[str, Any]] = None, db: Optional[Session] = None):
        return self.log("ERROR", message, component, details, db)

    def debug(self, message: str, component: str = "system", details: Optional[Dict[str, Any]] = None, db: Optional[Session] = None):
        return self.log("DEBUG", message, component, details, db)


backend_logger = StructuredLogger()