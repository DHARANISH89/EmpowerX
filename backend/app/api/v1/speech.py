"""Speech API route for audio transcription."""

from __future__ import annotations

from fastapi import APIRouter, File, HTTPException, UploadFile

from app.core.config import settings
from app.schemas.speech import SpeechResult
from app.services.speech_service import process_audio_bytes

router = APIRouter(prefix="/speech", tags=["Speech"])


@router.post(
    "/",
    response_model=SpeechResult,
    summary="Transcribe uploaded audio to text",
)
async def transcribe_speech(file: UploadFile = File(...)):
    """Accept an audio upload and return a faster-whisper transcription."""
    if not file.content_type or not file.content_type.startswith("audio/"):
        raise HTTPException(status_code=400, detail="Upload must be an audio file")

    audio_bytes = await file.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Audio file is empty")

    if len(audio_bytes) > settings.WHISPER_MAX_AUDIO_BYTES:
        raise HTTPException(
            status_code=413,
            detail=(
                f"Audio upload exceeds maximum size of "
                f"{settings.WHISPER_MAX_AUDIO_BYTES // (1024*1024)} MB"
            ),
        )

    return process_audio_bytes(audio_bytes, filename=file.filename or "audio.wav")
