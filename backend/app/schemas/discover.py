"""Discover response schemas."""

from __future__ import annotations

from typing import List

from pydantic import BaseModel, Field


class BoundingBox(BaseModel):
    x1: float
    y1: float
    x2: float
    y2: float


class DetectedObject(BaseModel):
    label: str
    confidence: float = Field(..., ge=0.0, le=1.0)
    bbox: BoundingBox
    position: str


class DiscoverResult(BaseModel):
    detections: List[DetectedObject]
    description: str
    latency_ms: float = Field(..., ge=0.0)
