"""Speech response schemas."""

from __future__ import annotations

from pydantic import BaseModel, Field


class SpeechResult(BaseModel):
    text: str
    language: str
    language_probability: float = Field(..., ge=0.0, le=1.0)
    latency_ms: float = Field(..., ge=0.0)
