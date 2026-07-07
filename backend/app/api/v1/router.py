"""
EmpowerX Backend — API v1 Router.

Aggregates all v1 sub-routers into a single router for mounting in main.py.
"""

from __future__ import annotations

from fastapi import APIRouter

from app.api.v1.auth import router as auth_router
from app.api.v1.discover import router as discover_router
from app.api.v1.speech import router as speech_router
from app.api.v1.translation import router as translation_router
from app.api.v1.websocket import router as websocket_router

v1_router = APIRouter()

# REST endpoints
v1_router.include_router(auth_router)
v1_router.include_router(translation_router)
v1_router.include_router(speech_router)
v1_router.include_router(discover_router)

# WebSocket endpoint (mounted at root level since it uses /ws/ prefix)
v1_router.include_router(websocket_router)
