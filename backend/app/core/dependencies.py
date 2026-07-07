"""
EmpowerX Backend — FastAPI Dependencies.

Reusable dependency functions for:
  - Extracting and validating the current user from JWT
  - Role-based access control
  - Database session injection
  - Redis client injection
"""

from __future__ import annotations

from typing import Callable, List

from fastapi import Depends, Header, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import decode_token
from app.db.engine import get_db
from app.db.redis import get_redis
from app.models.user import User

# ---------------------------------------------------------------------------
# OAuth2 scheme — extracts Bearer token from Authorization header
# ---------------------------------------------------------------------------
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")


# ---------------------------------------------------------------------------
# get_current_user — core auth dependency
# ---------------------------------------------------------------------------
async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Decode JWT, fetch the user from DB, and validate the account.

    Raises:
        HTTPException 401: If the token is invalid/expired or user not found.
        HTTPException 403: If the user account is deactivated.
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        payload = decode_token(token)
        user_id: str | None = payload.get("sub")
        token_type: str | None = payload.get("type")

        if user_id is None or token_type != "access":
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    # Check if token is blacklisted
    try:
        redis = await get_redis()
        is_blacklisted = await redis.get(f"blacklist:{token}")
        if is_blacklisted:
            raise credentials_exception
    except RuntimeError:
        # Redis unavailable — skip blacklist check
        pass

    # Fetch user from database
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()

    if user is None:
        raise credentials_exception

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated",
        )

    return user


# ---------------------------------------------------------------------------
# require_role — role-based access control dependency factory
# ---------------------------------------------------------------------------
def require_role(*allowed_roles: str) -> Callable:
    """Create a dependency that enforces role-based access.

    Usage::

        @router.get("/admin-only")
        async def admin_route(
            user: User = Depends(require_role("admin"))
        ):
            ...

    Args:
        allowed_roles: One or more role strings that are permitted.

    Returns:
        A FastAPI dependency function.
    """

    async def role_checker(
        current_user: User = Depends(get_current_user),
    ) -> User:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role '{current_user.role}' is not authorized. "
                       f"Required: {', '.join(allowed_roles)}",
            )
        return current_user

    return role_checker


# ---------------------------------------------------------------------------
# require_premium — verifies premium user status either via database role
# or via on-chain contract check on Coston2 testnet.
# ---------------------------------------------------------------------------
async def require_premium(
    x_wallet_address: str | None = Header(None, alias="X-Wallet-Address"),
    current_user: User = Depends(get_current_user),
) -> User:
    """FastAPI dependency that enforces premium access.

    Allows access if:
      1. User's database role is 'admin' or 'premium_user'.
      2. Or the X-Wallet-Address header is provided and has an active on-chain subscription.
    """
    if current_user.role in ("admin", "premium_user"):
        return current_user

    if not x_wallet_address:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Premium access required. Please provide a wallet address via the 'X-Wallet-Address' header.",
        )

    from app.services.blockchain_service import BlockchainService
    blockchain_service = BlockchainService()
    is_subscribed = await blockchain_service.verify_subscription(x_wallet_address)

    if not is_subscribed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"No active subscription found for wallet address: {x_wallet_address}",
        )

    return current_user
