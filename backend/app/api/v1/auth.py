"""
EmpowerX Backend — Auth API Routes.

Endpoints:
  POST /register  — Create a new user account
  POST /login     — Authenticate and receive JWT tokens
  POST /refresh   — Refresh an expired access token
  POST /logout    — Blacklist the current access token
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_current_user, oauth2_scheme, require_premium
from app.db.engine import get_db
from app.db.redis import get_redis
from app.models.user import User
from app.schemas.auth import (
    AuthResponse,
    TokenRefreshRequest,
    TokenResponse,
    UserLoginRequest,
    UserRegisterRequest,
    UserResponse,
)
from app.schemas.common import APIResponse
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["Authentication"])


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
async def _get_auth_service(
    db: AsyncSession = Depends(get_db),
) -> AuthService:
    """Build an AuthService with DB session and optional Redis client."""
    try:
        redis = await get_redis()
    except RuntimeError:
        redis = None
    return AuthService(db=db, redis=redis)


# ---------------------------------------------------------------------------
# POST /register
# ---------------------------------------------------------------------------
@router.post(
    "/register",
    response_model=APIResponse[UserResponse],
    status_code=status.HTTP_201_CREATED,
    summary="Register a new user",
)
async def register(
    body: UserRegisterRequest,
    auth_service: AuthService = Depends(_get_auth_service),
):
    """Create a new user account with email, password, and optional role."""
    try:
        user = await auth_service.register(
            email=body.email,
            password=body.password,
            role=body.role.value,
        )
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(e),
        )

    return APIResponse.ok(
        UserResponse(
            id=str(user.id),
            email=user.email,
            role=user.role,
            is_active=user.is_active,
            created_at=user.created_at,
        )
    )


# ---------------------------------------------------------------------------
# POST /login
# ---------------------------------------------------------------------------
@router.post(
    "/login",
    response_model=APIResponse[AuthResponse],
    summary="Login and receive JWT tokens",
)
async def login(
    body: UserLoginRequest,
    auth_service: AuthService = Depends(_get_auth_service),
):
    """Authenticate with email/password and receive access + refresh tokens."""
    try:
        user, tokens = await auth_service.login(
            email=body.email,
            password=body.password,
        )
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(e),
        )

    return APIResponse.ok(
        AuthResponse(
            user=UserResponse(
                id=str(user.id),
                email=user.email,
                role=user.role,
                is_active=user.is_active,
                created_at=user.created_at,
            ),
            tokens=tokens,
        )
    )


# ---------------------------------------------------------------------------
# POST /refresh
# ---------------------------------------------------------------------------
@router.post(
    "/refresh",
    response_model=APIResponse[TokenResponse],
    summary="Refresh access token",
)
async def refresh(
    body: TokenRefreshRequest,
    auth_service: AuthService = Depends(_get_auth_service),
):
    """Exchange a valid refresh token for a new access + refresh token pair."""
    try:
        tokens = await auth_service.refresh_tokens(body.refresh_token)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(e),
        )

    return APIResponse.ok(tokens)


# ---------------------------------------------------------------------------
# POST /logout
# ---------------------------------------------------------------------------
@router.post(
    "/logout",
    response_model=APIResponse,
    summary="Logout and blacklist token",
)
async def logout(
    token: str = Depends(oauth2_scheme),
    current_user: User = Depends(get_current_user),
    auth_service: AuthService = Depends(_get_auth_service),
):
    """Blacklist the current access token and revoke the refresh token."""
    await auth_service.logout(
        access_token=token,
        user_id=str(current_user.id),
    )
    return APIResponse.ok({"message": "Successfully logged out"})


# ---------------------------------------------------------------------------
# GET /premium-content
# ---------------------------------------------------------------------------
@router.get(
    "/premium-content",
    response_model=APIResponse,
    summary="Access premium content (requires subscription)",
)
async def get_premium_content(
    user: User = Depends(require_premium),
):
    """Return premium content if user has an active subscription."""
    return APIResponse.ok({"message": "Welcome to premium content!", "user": user.email})


# ---------------------------------------------------------------------------
# GET /me
# ---------------------------------------------------------------------------
@router.get(
    "/me",
    response_model=APIResponse[UserResponse],
    summary="Get current user profile",
)
async def get_me(
    current_user: User = Depends(get_current_user),
):
    """Return the authenticated user's profile information."""
    return APIResponse.ok(
        UserResponse(
            id=str(current_user.id),
            email=current_user.email,
            role=current_user.role,
            is_active=current_user.is_active,
            created_at=current_user.created_at,
        )
    )


# ---------------------------------------------------------------------------
# GET /subscription
# ---------------------------------------------------------------------------
@router.get(
    "/subscription",
    response_model=APIResponse[dict],
    summary="Get user subscription details from blockchain",
)
async def get_user_subscription(
    wallet: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
):
    """Query the blockchain for subscription details for a wallet address."""
    from app.services.blockchain_service import BlockchainService
    service = BlockchainService()
    details = await service.get_subscription_details(wallet)
    return APIResponse.ok(details)

