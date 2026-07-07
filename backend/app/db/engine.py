"""
EmpowerX Backend — Async SQLAlchemy Engine & Session Factory.

Provides:
  - `async_engine`: The async engine instance bound to DATABASE_URL.
  - `AsyncSessionLocal`: A session factory producing `AsyncSession` objects.
  - `get_db()`: FastAPI dependency that yields an async session per request.
"""

from __future__ import annotations

from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.core.config import settings

# ---------------------------------------------------------------------------
# Engine — pool_pre_ping keeps connections healthy across idle periods.
# ---------------------------------------------------------------------------
async_engine = create_async_engine(
    settings.DATABASE_URL,
    echo=settings.DEBUG,
    pool_pre_ping=True,
    pool_size=20,
    max_overflow=10,
)

# ---------------------------------------------------------------------------
# Session factory — expire_on_commit=False avoids lazy-load errors after commit.
# ---------------------------------------------------------------------------
AsyncSessionLocal = async_sessionmaker(
    bind=async_engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


async def get_db() -> AsyncSession:
    """FastAPI dependency — yields an async database session per request.

    Usage::

        @router.get("/items")
        async def list_items(db: AsyncSession = Depends(get_db)):
            ...
    """
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
