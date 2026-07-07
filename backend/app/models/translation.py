"""
EmpowerX Backend — Translation ORM Model.

Represents the ``translations`` table storing inference results.
"""

from __future__ import annotations

import enum
import uuid
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import DateTime, Enum, Float, ForeignKey, Index, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class InputType(str, enum.Enum):
    """Type of input that produced the translation."""

    SIGN = "sign"
    SPEECH = "speech"


class Translation(Base):
    """SQLAlchemy ORM model for the ``translations`` table.

    Fields:
        id: UUID primary key.
        session_id: FK to sessions table.
        input_type: Whether the input was sign language or speech.
        input_data_ref: Reference path/URL to the original input data.
        output_text: The translated/transcribed text.
        confidence: Model confidence score (0.0 – 1.0).
        latency_ms: Inference time in milliseconds.
        created_at: Record creation timestamp (UTC).
    """

    __tablename__ = "translations"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    session_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("sessions.id", ondelete="CASCADE"),
        nullable=False,
    )
    input_type: Mapped[str] = mapped_column(
        Enum(InputType, name="input_type_enum", create_constraint=True),
        nullable=False,
    )
    input_data_ref: Mapped[Optional[str]] = mapped_column(
        String(1024),
        nullable=True,
    )
    output_text: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        default="",
    )
    confidence: Mapped[float] = mapped_column(
        Float,
        nullable=False,
        default=0.0,
    )
    latency_ms: Mapped[float] = mapped_column(
        Float,
        nullable=False,
        default=0.0,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    # ---- Relationships ----
    session = relationship("Session", back_populates="translations")

    # ---- Indexes ----
    __table_args__ = (
        Index("ix_translations_session_id", "session_id"),
        Index("ix_translations_created_at", "created_at"),
    )

    def __repr__(self) -> str:
        return (
            f"<Translation id={self.id} type={self.input_type} "
            f"confidence={self.confidence}>"
        )
