from __future__ import annotations

import os
import sys
import tempfile
import time
from pathlib import Path

from app.core.config import settings

PROJECT_ROOT = Path(__file__).resolve().parents[3]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from inference.speech_recognizer import SpeechRecognizer

_recognizer = None


def get_recognizer():
    global _recognizer
    if _recognizer is None:
        _recognizer = SpeechRecognizer(
            model_size=settings.WHISPER_MODEL_SIZE,
            device=settings.WHISPER_DEVICE,
            compute_type=settings.WHISPER_COMPUTE_TYPE,
        )
    return _recognizer


def process_audio_bytes(audio_bytes: bytes, filename: str = "audio.wav"):
    started_at = time.perf_counter()
    suffix = Path(filename or "audio.wav").suffix or ".wav"

    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        tmp.write(audio_bytes)
        tmp_path = tmp.name

    try:
        recognizer = get_recognizer()
        result = recognizer.transcribe(tmp_path)
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)

    latency_ms = (time.perf_counter() - started_at) * 1000
    return {
        **result,
        "latency_ms": round(latency_ms, 2),
    }
