"""
EmpowerX Backend — Translation Schemas.

Request/response models for the sign language translation endpoint.
"""

from __future__ import annotations

from typing import Optional

from pydantic import BaseModel, Field


class TranslationRequest(BaseModel):
    """Request schema for sign language translation.

    Attributes:
        video_chunk: Base64-encoded video chunk containing sign language.
        language: Target language for translation (default: English).
    """

    video_chunk: str = Field(
        ...,
        description="Base64-encoded video chunk containing sign language gestures.",
    )
    language: str = Field(
        default="en",
        description="Target language code for translation output.",
    )


class TranslationResult(BaseModel):
    """Single translation result.

    Attributes:
        text: The predicted text from sign language inference.
        confidence: Model confidence score (0.0 – 1.0).
        latency_ms: Inference time in milliseconds.
        language: The output language code.
    """

    text: str
    confidence: float = Field(..., ge=0.0, le=1.0)
    latency_ms: float = Field(..., ge=0.0)
    language: str = "en"


class WebSocketTranslationEvent(BaseModel):
    """Real-time translation event sent over WebSocket.

    Attributes:
        event_type: The type of event (e.g., "translation", "status").
        text: Translated text.
        confidence: Model confidence score.
        mode: Translation mode (sign or speech).
        timestamp: ISO-8601 timestamp of the event.
    """

    event_type: str = "translation"
    text: str = ""
    confidence: float = 0.0
    mode: str = "sign"
    timestamp: str = ""
