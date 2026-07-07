"""
EmpowerX Backend — Auth Request/Response Schemas.

Pydantic models for registration, login, token refresh, and user info.
"""

from __future__ import annotations

import enum
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field


# ---------------------------------------------------------------------------
# Enums
# ---------------------------------------------------------------------------
class UserRole(str, enum.Enum):
    """User roles for RBAC."""

    USER = "user"
    PREMIUM_USER = "premium_user"
    ADMIN = "admin"


# ---------------------------------------------------------------------------
# Request Schemas
# ---------------------------------------------------------------------------
class UserRegisterRequest(BaseModel):
    """Schema for user registration."""

    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    role: UserRole = UserRole.USER


class UserLoginRequest(BaseModel):
    """Schema for user login."""

    email: EmailStr
    password: str


class TokenRefreshRequest(BaseModel):
    """Schema for token refresh."""

    refresh_token: str


# ---------------------------------------------------------------------------
# Response Schemas
# ---------------------------------------------------------------------------
class TokenResponse(BaseModel):
    """JWT token pair returned on login/refresh."""

    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int = Field(
        description="Access token lifetime in seconds."
    )


class UserResponse(BaseModel):
    """Public user information returned after registration / profile fetch."""

    id: str
    email: str
    role: UserRole
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True


class AuthResponse(BaseModel):
    """Combined auth response with user info + tokens."""

    user: UserResponse
    tokens: TokenResponse
