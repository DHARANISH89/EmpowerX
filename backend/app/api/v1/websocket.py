"""
EmpowerX Backend — WebSocket Endpoint for Real-Time Translation.

WS /ws/translation — Streams translation events to connected clients.
Authenticates via JWT token passed as a query parameter.
"""

from __future__ import annotations

import base64
import json
import logging
import time
from datetime import datetime, timezone

import cv2
import numpy as np
from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect
from jose import JWTError

from app.core.security import decode_token
from app.services.inference_service import inference_service
from inference.buffer import TemporalBuffer
from inference.landmarks import HandLandmarkExtractor

logger = logging.getLogger("empowerx.ws")

router = APIRouter()

# ---------------------------------------------------------------------------
# Connection Manager — tracks active WebSocket clients
# ---------------------------------------------------------------------------
class ConnectionManager:
    """Manages active WebSocket connections for broadcasting."""

    def __init__(self):
        self.active_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket) -> None:
        """Accept and register a new WebSocket connection."""
        await websocket.accept()
        self.active_connections.append(websocket)
        logger.info(
            "WebSocket connected. Active: %d", len(self.active_connections)
        )

    def disconnect(self, websocket: WebSocket) -> None:
        """Remove a disconnected WebSocket."""
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
        logger.info(
            "WebSocket disconnected. Active: %d", len(self.active_connections)
        )

    async def broadcast(self, message: dict) -> None:
        """Send a message to all connected clients."""
        disconnected = []
        for conn in self.active_connections:
            try:
                await conn.send_json(message)
            except Exception:
                disconnected.append(conn)

        for conn in disconnected:
            self.disconnect(conn)


manager = ConnectionManager()


def _decode_jpeg_to_rgb(base64_data: str) -> np.ndarray:
    """Decode a base64 JPEG string (as sent by canvas.toDataURL) to an RGB array."""
    jpeg_bytes = base64.b64decode(base64_data)
    bgr = cv2.imdecode(np.frombuffer(jpeg_bytes, dtype=np.uint8), cv2.IMREAD_COLOR)
    return cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)


async def _send_websocket_json(websocket: WebSocket, payload: dict) -> bool:
    """Send JSON over a WebSocket connection and handle disconnects cleanly."""
    try:
        await websocket.send_json(payload)
        return True
    except WebSocketDisconnect:
        logger.info("WebSocket disconnected while sending payload")
        return False
    except Exception as exc:
        logger.warning("WebSocket send failed: %s", exc)
        return False


# ---------------------------------------------------------------------------
# WebSocket Endpoint
# ---------------------------------------------------------------------------
@router.websocket("/ws/translation")
async def websocket_translation(
    websocket: WebSocket,
    token: str = Query(default=None),
):
    """WebSocket endpoint for real-time sign language translation.

    Clients connect with a JWT token as a query parameter for authentication.
    Incoming messages should be JSON with a ``video_chunk`` (base64 JPEG) field.
    The server responds with translation events.

    Connection URL: ``ws://host/ws/translation?token=<jwt>``
    """
    # ---- Authenticate ----
    if not token:
        await websocket.close(code=4001, reason="Missing authentication token")
        return

    try:
        payload = decode_token(token)
        if payload.get("type") != "access":
            raise JWTError("Not an access token")
        user_id = payload.get("sub")
    except JWTError:
        await websocket.close(code=4001, reason="Invalid or expired token")
        return

    # ---- Connect ----
    await manager.connect(websocket)

    # Per-connection state: each client gets its own hand detector and
    # sliding window so concurrent demo users don't share/scramble state.
    extractor = HandLandmarkExtractor()
    buffer = TemporalBuffer(window_size=30, landmark_dim=63)

    # Send connection confirmation
    await _send_websocket_json(
        websocket,
        {
            "event_type": "connected",
            "text": "Connected to translation stream",
            "confidence": 0.0,
            "mode": "sign",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    )

    try:
        while True:
            raw = await websocket.receive_text()

            try:
                data = json.loads(raw)
            except json.JSONDecodeError:
                await _send_websocket_json(
                    websocket,
                    {
                        "event_type": "error",
                        "text": "Invalid JSON",
                        "confidence": 0.0,
                        "mode": "sign",
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                    },
                )
                continue

            mode = data.get("mode", "sign")
            video_chunk = data.get("video_chunk")

            if mode != "sign" or video_chunk is None:
                await _send_websocket_json(
                    websocket,
                    {
                        "event_type": "status",
                        "text": "No frames received",
                        "confidence": 0.0,
                        "mode": mode,
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                    },
                )
                continue

            start = time.perf_counter()

            try:
                rgb_frame = _decode_jpeg_to_rgb(video_chunk)
            except Exception:
                logger.warning("Failed to decode incoming video_chunk", exc_info=True)
                continue

            landmarks = extractor.extract(rgb_frame)  # (63,) or None
            buffer.push(landmarks)

            if not buffer.is_full:
                # Still filling the 30-frame window — no prediction yet.
                if not await _send_websocket_json(
                    websocket,
                    {
                        "event_type": "status",
                        "text": "Buffering",
                        "confidence": 0.0,
                        "mode": "sign",
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                    },
                ):
                    break
                continue

            if not inference_service.ready:
                if not await _send_websocket_json(
                    websocket,
                    {
                        "event_type": "error",
                        "text": "Model not loaded on server",
                        "confidence": 0.0,
                        "mode": "sign",
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                    },
                ):
                    break
                continue

            model_input = buffer.to_model_input()  # (1, 30, 63)
            result = inference_service.predict(model_input)
            latency_ms = (time.perf_counter() - start) * 1000

            if not await _send_websocket_json(
                websocket,
                {
                    "event_type": "translation",
                    "text": result["label"],
                    "confidence": result["confidence"],
                    "top5": result["top5"],
                    "mode": "sign",
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                    "latency_ms": round(latency_ms, 2),
                },
            ):
                break

    except WebSocketDisconnect:
        manager.disconnect(websocket)
        logger.info("Client %s disconnected", user_id)
    except Exception as e:
        logger.error("WebSocket error for user %s: %s", user_id, e)
        manager.disconnect(websocket)
    finally:
        extractor.close()