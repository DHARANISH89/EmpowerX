"""
EmpowerX Backend — User ORM Model.

Represents the ``users`` table in PostgreSQL.
"""

from __future__ import annotations

import enum
import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Enum, Index, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class UserRoleEnum(str, enum.Enum):
    """Database-level user role enumeration."""

    USER = "user"
    PREMIUM_USER = "premium_user"
    ADMIN = "admin"


class User(Base):
    """SQLAlchemy ORM model for the ``users`` table.

    Fields:
        id: UUID primary key (auto-generated).
        email: Unique user email address.
        hashed_password: bcrypt hash of the user's password.
        role: One of user / premium_user / admin.
        is_active: Whether the account is enabled.
        created_at: Account creation timestamp (UTC).
    """

    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    email: Mapped[str] = mapped_column(
        String(320),
        unique=True,
        nullable=False,
        index=True,
    )
    hashed_password: Mapped[str] = mapped_column(
        String(128),
        nullable=False,
    )
    role: Mapped[str] = mapped_column(
        Enum(UserRoleEnum, name="user_role_enum", create_constraint=True),
        nullable=False,
        default=UserRoleEnum.USER,
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    # -------------------------------------------------------------------------
    # Relationships (back-populated by child models)
    # -------------------------------------------------------------------------
    sessions = relationship("Session", back_populates="user", lazy="selectin")
    subscriptions = relationship("Subscription", back_populates="user", lazy="selectin")
    audit_logs = relationship("AuditLog", back_populates="user", lazy="selectin")

    # -------------------------------------------------------------------------
    # Indexes
    # -------------------------------------------------------------------------
    __table_args__ = (
        Index("ix_users_created_at", "created_at"),
    )

    def __repr__(self) -> str:
        return f"<User id={self.id} email={self.email} role={self.role}>"
