"""
EmpowerX Backend — Session ORM Model.

Represents the ``sessions`` table tracking user interaction sessions.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import DateTime, ForeignKey, Index, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class Session(Base):
    """SQLAlchemy ORM model for the ``sessions`` table.

    Fields:
        id: UUID primary key.
        user_id: FK to users table.
        device_id: Identifier for the device (e.g., smart glasses serial).
        started_at: Session start timestamp (UTC).
        ended_at: Session end timestamp (nullable, null = active session).
    """

    __tablename__ = "sessions"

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
    device_id: Mapped[Optional[str]] = mapped_column(
        String(256),
        nullable=True,
    )
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )
    ended_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    # ---- Relationships ----
    user = relationship("User", back_populates="sessions")
    translations = relationship("Translation", back_populates="session", lazy="selectin")

    # ---- Indexes ----
    __table_args__ = (
        Index("ix_sessions_user_id", "user_id"),
        Index("ix_sessions_started_at", "started_at"),
    )

    def __repr__(self) -> str:
        return f"<Session id={self.id} user_id={self.user_id}>"
