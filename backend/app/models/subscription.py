"""
EmpowerX Backend — Subscription ORM Model.

Represents the ``subscriptions`` table tracking user subscription plans,
including blockchain transaction references.
"""

from __future__ import annotations

import enum
import uuid
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import DateTime, Enum, ForeignKey, Index, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class SubscriptionPlan(str, enum.Enum):
    """Available subscription plans."""

    BASIC = "basic"
    PREMIUM = "premium"
    ENTERPRISE = "enterprise"


class SubscriptionStatus(str, enum.Enum):
    """Subscription lifecycle statuses."""

    ACTIVE = "active"
    EXPIRED = "expired"
    CANCELLED = "cancelled"
    PENDING = "pending"


class Subscription(Base):
    """SQLAlchemy ORM model for the ``subscriptions`` table.

    Fields:
        id: UUID primary key.
        user_id: FK to users table.
        plan: Subscription plan (basic / premium / enterprise).
        status: Current status (active / expired / cancelled / pending).
        blockchain_tx_hash: Transaction hash on Flare network (nullable).
        started_at: Subscription activation timestamp.
        expires_at: Subscription expiration timestamp.
    """

    __tablename__ = "subscriptions"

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
    plan: Mapped[str] = mapped_column(
        Enum(SubscriptionPlan, name="subscription_plan_enum", create_constraint=True),
        nullable=False,
    )
    status: Mapped[str] = mapped_column(
        Enum(
            SubscriptionStatus,
            name="subscription_status_enum",
            create_constraint=True,
        ),
        nullable=False,
        default=SubscriptionStatus.PENDING,
    )
    blockchain_tx_hash: Mapped[Optional[str]] = mapped_column(
        String(66),  # 0x + 64 hex chars
        nullable=True,
    )
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )
    expires_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )

    # ---- Relationships ----
    user = relationship("User", back_populates="subscriptions")

    # ---- Indexes ----
    __table_args__ = (
        Index("ix_subscriptions_user_id", "user_id"),
        Index("ix_subscriptions_expires_at", "expires_at"),
    )

    def __repr__(self) -> str:
        return (
            f"<Subscription id={self.id} plan={self.plan} "
            f"status={self.status}>"
        )
