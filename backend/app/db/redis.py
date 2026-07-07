"""
EmpowerX Backend — Redis Connection Manager.

Provides:
  - `redis_client`: A lazily-initialized async Redis client.
  - `init_redis()` / `close_redis()`: Lifespan hooks.
  - `get_redis()`: FastAPI dependency.
"""

from __future__ import annotations

from typing import Optional

import redis.asyncio as aioredis

from app.core.config import settings

# ---------------------------------------------------------------------------
# Module-level client — initialized during app lifespan startup.
# ---------------------------------------------------------------------------
_redis_client: Optional[aioredis.Redis] = None


async def init_redis() -> aioredis.Redis:
    """Create and return the global async Redis client.

    Called once during FastAPI lifespan startup.
    """
    global _redis_client
    _redis_client = aioredis.from_url(
        settings.REDIS_URL,
        encoding="utf-8",
        decode_responses=True,
        max_connections=50,
    )
    # Verify connectivity
    await _redis_client.ping()
    return _redis_client


async def close_redis() -> None:
    """Gracefully close the Redis connection pool.

    Called once during FastAPI lifespan shutdown.
    """
    global _redis_client
    if _redis_client is not None:
        await _redis_client.aclose()
        _redis_client = None


async def get_redis() -> aioredis.Redis:
    """FastAPI dependency — returns the global Redis client.

    Usage::

        @router.get("/cached")
        async def cached_endpoint(redis: aioredis.Redis = Depends(get_redis)):
            ...
    """
    if _redis_client is None:
        raise RuntimeError("Redis client not initialized. Check lifespan setup.")
    return _redis_client
