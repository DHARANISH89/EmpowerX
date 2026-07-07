"""Discover API route for object detection."""

from __future__ import annotations

from fastapi import APIRouter, File, HTTPException, UploadFile

from app.schemas.discover import DiscoverResult
from app.services.discover_service import process_image_bytes

router = APIRouter(prefix="/discover", tags=["Discover"])


@router.post(
    "/",
    response_model=DiscoverResult,
    summary="Detect objects in an uploaded image",
)
async def discover_objects(file: UploadFile = File(...)):
    """Accept an image upload and return YOLO detections plus a short description."""
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Upload must be an image file")

    image_bytes = await file.read()
    try:
        return process_image_bytes(image_bytes)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
