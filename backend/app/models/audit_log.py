"""
EmpowerX Backend — AuditLog ORM Model.

Represents the ``audit_logs`` table for tracking user actions.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Index, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class AuditLog(Base):
    """SQLAlchemy ORM model for the ``audit_logs`` table.

    Fields:
        id: UUID primary key.
        user_id: FK to users table.
        action: The action performed (e.g., "login", "translate", "subscribe").
        resource: The resource acted upon (e.g., "auth", "translation").
        ip_address: Client IP address.
        timestamp: When the action occurred (UTC).
    """

    __tablename__ = "audit_logs"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    action: Mapped[str] = mapped_column(
        String(128),
        nullable=False,
    )
    resource: Mapped[str] = mapped_column(
        String(256),
        nullable=False,
        default="",
    )
    ip_address: Mapped[str] = mapped_column(
        String(45),  # IPv6 max length
        nullable=True,
        default="",
    )
    timestamp: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    # ---- Relationships ----
    user = relationship("User", back_populates="audit_logs")

    # ---- Indexes ----
    __table_args__ = (
        Index("ix_audit_logs_user_id", "user_id"),
        Index("ix_audit_logs_timestamp", "timestamp"),
    )

    def __repr__(self) -> str:
        return f"<AuditLog id={self.id} action={self.action}>"
