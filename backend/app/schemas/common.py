"""
EmpowerX Backend — Standardized Response Schemas.

Provides a generic ``APIResponse`` wrapper so every endpoint returns a
consistent JSON shape: ``{ success, data, error, timestamp }``.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Generic, Optional, TypeVar

from pydantic import BaseModel, Field

T = TypeVar("T")


class APIResponse(BaseModel, Generic[T]):
    """Standardized API response wrapper.

    Attributes:
        success: Whether the request was successful.
        data: The response payload (type varies per endpoint).
        error: Error message if ``success`` is False; ``None`` otherwise.
        timestamp: UTC ISO-8601 timestamp of the response.
    """

    success: bool = True
    data: Optional[T] = None
    error: Optional[str] = None
    timestamp: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )

    @classmethod
    def ok(cls, data: T) -> "APIResponse[T]":
        """Create a successful response."""
        return cls(success=True, data=data)

    @classmethod
    def fail(cls, error: str) -> "APIResponse":
        """Create a failure response."""
        return cls(success=False, error=error)
