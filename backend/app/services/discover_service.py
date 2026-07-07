from __future__ import annotations

import time
import sys
from pathlib import Path

import cv2
import numpy as np

from app.core.config import settings

PROJECT_ROOT = Path(__file__).resolve().parents[3]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from inference.object_detector import ObjectDetector

_detector = None


def get_detector():
    global _detector
    if _detector is None:
        _detector = ObjectDetector(
            model_path=settings.YOLO_MODEL_PATH,
            confidence_threshold=settings.YOLO_CONFIDENCE_THRESHOLD,
        )
    return _detector


def process_image_bytes(image_bytes: bytes):
    started_at = time.perf_counter()
    nparr = np.frombuffer(image_bytes, np.uint8)
    frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    if frame is None:
        raise ValueError("Invalid image file")

    detector = get_detector()
    detections = detector.detect(frame)
    description = generate_description(detections)
    latency_ms = (time.perf_counter() - started_at) * 1000

    return {
        "detections": detections,
        "description": description,
        "latency_ms": round(latency_ms, 2),
    }


def generate_description(detections):
    if not detections:
        return "No objects detected."

    parts = [
        f"{d['label']} to your {d['position']} ({d['confidence'] * 100:.0f}% confidence)"
        for d in detections
    ]
    return "Detected: " + "; ".join(parts)
