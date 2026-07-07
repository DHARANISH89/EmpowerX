"""
EmpowerX Backend — FastAPI Application Entry Point.

Sets up:
  - Async lifespan events (DB engine, Redis, ML model preloading)
  - CORS middleware with configurable origins
  - Health check endpoint
  - API v1 router mounting
"""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.db.engine import async_engine
from app.db.redis import close_redis, init_redis

logger = logging.getLogger("empowerx")


# =============================================================================
# Lifespan — replaces deprecated @app.on_event("startup") / ("shutdown")
# =============================================================================
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Manage application startup and shutdown resources."""
    # --- Startup ---
    logger.info("🚀 Starting EmpowerX backend v%s", settings.APP_VERSION)

    # Initialize Redis connection
    try:
        redis = await init_redis()
        logger.info("✅ Redis connected")
    except Exception as e:
        logger.warning("⚠️  Redis connection failed: %s (continuing without cache)", e)

    # Verify database connectivity
    try:
        async with async_engine.begin() as conn:
            await conn.run_sync(lambda c: None)
        logger.info("✅ PostgreSQL connected")
    except Exception as e:
        logger.warning("⚠️  PostgreSQL connection failed: %s", e)

    logger.info("✅ EmpowerX backend ready")

    yield  # --- Application runs here ---

    # --- Shutdown ---
    logger.info("🛑 Shutting down EmpowerX backend")
    await close_redis()
    await async_engine.dispose()
    logger.info("✅ All connections closed")


# =============================================================================
# FastAPI Application
# =============================================================================
app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description=(
        "EmpowerX — AI-powered accessibility platform providing real-time "
        "sign language translation, speech transcription, and object detection."
    ),
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# =============================================================================
# Middleware
# =============================================================================
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# =============================================================================
# Health Check
# =============================================================================
@app.get(
    "/health",
    tags=["System"],
    summary="Health check",
    response_description="Returns service health status.",
)
async def health_check():
    """Returns current service health, version, and timestamp."""
    return {
        "status": "ok",
        "version": settings.APP_VERSION,
        "service": settings.APP_NAME,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


# =============================================================================
# Router Registration — imported after app creation to avoid circular imports
# =============================================================================
from app.api.v1.router import v1_router  # noqa: E402

app.include_router(v1_router, prefix="/api/v1")


# =============================================================================
# Global Exception Handler
# =============================================================================
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    """Catch-all handler for unhandled exceptions."""
    logger.error("Unhandled exception on %s: %s", request.url.path, exc, exc_info=True)
    return JSONResponse(
        status_code=500,
        content={
            "success": False,
            "data": None,
            "error": "Internal server error",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    )


# =============================================================================
# Logging Configuration
# =============================================================================
logging.basicConfig(
    level=logging.DEBUG if settings.DEBUG else logging.INFO,
    format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
