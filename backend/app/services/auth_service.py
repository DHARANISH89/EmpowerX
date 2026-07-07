"""
EmpowerX Backend — Authentication Service.

Business logic for user registration, login, token refresh, and logout.
Keeps route handlers thin by encapsulating all auth logic here.
"""

from __future__ import annotations

import logging
from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.models.user import User
from app.schemas.auth import TokenResponse, UserResponse

logger = logging.getLogger("empowerx.auth")


class AuthService:
    """Handles registration, login, token refresh, and logout."""

    def __init__(self, db: AsyncSession, redis=None):
        self.db = db
        self.redis = redis

    # -----------------------------------------------------------------
    # Registration
    # -----------------------------------------------------------------
    async def register(self, email: str, password: str, role: str = "user") -> User:
        """Register a new user.

        Args:
            email: Unique email address.
            password: Plaintext password (will be hashed).
            role: User role (default: "user").

        Returns:
            The created User ORM instance.

        Raises:
            ValueError: If the email is already registered.
        """
        # Check for existing user
        result = await self.db.execute(select(User).where(User.email == email))
        existing = result.scalar_one_or_none()
        if existing:
            raise ValueError(f"Email '{email}' is already registered")

        user = User(
            email=email,
            hashed_password=hash_password(password),
            role=role,
        )
        self.db.add(user)
        await self.db.flush()
        await self.db.refresh(user)
        logger.info("Registered user: %s (role=%s)", email, role)
        return user

    # -----------------------------------------------------------------
    # Login
    # -----------------------------------------------------------------
    async def login(self, email: str, password: str) -> tuple[User, TokenResponse]:
        """Authenticate user and return token pair.

        Args:
            email: User email.
            password: Plaintext password.

        Returns:
            Tuple of (User, TokenResponse).

        Raises:
            ValueError: If credentials are invalid.
        """
        result = await self.db.execute(select(User).where(User.email == email))
        user = result.scalar_one_or_none()

        if user is None or not verify_password(password, user.hashed_password):
            raise ValueError("Invalid email or password")

        if not user.is_active:
            raise ValueError("Account is deactivated")

        tokens = await self._create_token_pair(user)
        logger.info("User logged in: %s", email)
        return user, tokens

    # -----------------------------------------------------------------
    # Token Refresh
    # -----------------------------------------------------------------
    async def refresh_tokens(self, refresh_token: str) -> TokenResponse:
        """Validate a refresh token and issue a new token pair.

        Args:
            refresh_token: The refresh JWT string.

        Returns:
            A new TokenResponse with fresh access + refresh tokens.

        Raises:
            ValueError: If the refresh token is invalid, expired, or revoked.
        """
        try:
            payload = decode_token(refresh_token)
        except Exception:
            raise ValueError("Invalid or expired refresh token")

        if payload.get("type") != "refresh":
            raise ValueError("Token is not a refresh token")

        user_id = payload.get("sub")
        if not user_id:
            raise ValueError("Invalid token payload")

        # Check if refresh token exists in Redis (was issued by us)
        if self.redis:
            stored = await self.redis.get(f"refresh:{user_id}")
            if stored != refresh_token:
                raise ValueError("Refresh token has been revoked")

        # Fetch user
        result = await self.db.execute(select(User).where(User.id == user_id))
        user = result.scalar_one_or_none()
        if user is None or not user.is_active:
            raise ValueError("User not found or deactivated")

        # Revoke old refresh token and issue new pair
        tokens = await self._create_token_pair(user)
        logger.info("Tokens refreshed for user: %s", user.email)
        return tokens

    # -----------------------------------------------------------------
    # Logout
    # -----------------------------------------------------------------
    async def logout(self, access_token: str, user_id: str) -> None:
        """Blacklist the access token and revoke the refresh token.

        Args:
            access_token: The current access JWT to blacklist.
            user_id: The user's UUID string.
        """
        if self.redis:
            # Blacklist the access token for its remaining lifetime
            ttl = settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60
            await self.redis.setex(f"blacklist:{access_token}", ttl, "1")

            # Delete the stored refresh token
            await self.redis.delete(f"refresh:{user_id}")

        logger.info("User logged out: %s", user_id)

    # -----------------------------------------------------------------
    # Internal Helpers
    # -----------------------------------------------------------------
    async def _create_token_pair(self, user: User) -> TokenResponse:
        """Generate access + refresh token pair and store refresh in Redis."""
        token_data = {"sub": str(user.id), "role": user.role}

        access_token = create_access_token(token_data)
        refresh_token = create_refresh_token(token_data)

        # Store refresh token in Redis with TTL
        if self.redis:
            ttl = settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400  # days → seconds
            await self.redis.setex(
                f"refresh:{user.id}",
                ttl,
                refresh_token,
            )

        return TokenResponse(
            access_token=access_token,
            refresh_token=refresh_token,
            expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        )
