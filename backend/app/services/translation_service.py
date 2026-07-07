"""
EmpowerX Backend — Translation Service.

Handles TFLite model loading and sign language inference.
Processes base64-encoded video chunks and returns predicted text.
"""

from __future__ import annotations

import base64
import logging
import time
from typing import Optional

import cv2
import numpy as np

from app.core.config import settings

logger = logging.getLogger("empowerx.translation")


class TranslationService:
    """Service for sign language → text translation using TFLite.

    The TFLite model is loaded once at startup and reused for all inferences.
    """

    def __init__(self):
        self._interpreter = None
        self._labels: list[str] = []
        self._input_details = None
        self._output_details = None

    async def load_model(self) -> None:
        """Load the TFLite model from the configured path.

        This should be called once during application startup.
        """
        model_path = settings.TFLITE_MODEL_PATH
        try:
            # Try tflite_runtime first (lighter), fall back to tensorflow
            try:
                import tflite_runtime.interpreter as tflite

                self._interpreter = tflite.Interpreter(model_path=model_path)
            except ImportError:
                import tensorflow as tf

                self._interpreter = tf.lite.Interpreter(model_path=model_path)

            self._interpreter.allocate_tensors()
            self._input_details = self._interpreter.get_input_details()
            self._output_details = self._interpreter.get_output_details()
            logger.info("TFLite model loaded from %s", model_path)
        except Exception as e:
            logger.warning(
                "Failed to load TFLite model from %s: %s. "
                "Translation endpoint will return mock results.",
                model_path,
                e,
            )

    async def predict(
        self, video_chunk_b64: str, language: str = "en"
    ) -> dict:
        """Run sign language inference on a base64-encoded video chunk.

        Args:
            video_chunk_b64: Base64-encoded video data.
            language: Target language code.

        Returns:
            Dict with ``text``, ``confidence``, ``latency_ms``, ``language``.
        """
        start = time.perf_counter()

        try:
            # Decode base64 video chunk
            video_bytes = base64.b64decode(video_chunk_b64)
            frames = self._decode_video_bytes(video_bytes)

            if self._interpreter is not None and len(frames) > 0:
                # Preprocess frames for the model
                input_data = self._preprocess_frames(frames)

                # Run inference
                self._interpreter.set_tensor(
                    self._input_details[0]["index"], input_data
                )
                self._interpreter.invoke()
                output = self._interpreter.get_tensor(
                    self._output_details[0]["index"]
                )

                # Extract prediction
                predicted_idx = int(np.argmax(output[0]))
                confidence = float(np.max(output[0]))
                text = (
                    self._labels[predicted_idx]
                    if predicted_idx < len(self._labels)
                    else f"sign_{predicted_idx}"
                )
            else:
                # Fallback: model not loaded or no valid frames
                text = "[model not loaded — mock prediction]"
                confidence = 0.0

        except Exception as e:
            logger.error("Translation inference failed: %s", e)
            text = "[inference error]"
            confidence = 0.0

        latency_ms = (time.perf_counter() - start) * 1000

        return {
            "text": text,
            "confidence": round(confidence, 4),
            "latency_ms": round(latency_ms, 2),
            "language": language,
        }

    def _decode_video_bytes(self, video_bytes: bytes) -> list[np.ndarray]:
        """Decode raw video bytes into a list of BGR frames."""
        frames = []
        try:
            # Write to temporary numpy buffer for OpenCV
            nparr = np.frombuffer(video_bytes, np.uint8)
            # Try decoding as a single image first
            img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            if img is not None:
                frames.append(img)
        except Exception as e:
            logger.debug("Frame decode error: %s", e)
        return frames

    def _preprocess_frames(self, frames: list[np.ndarray]) -> np.ndarray:
        """Preprocess frames to match model input shape."""
        if not self._input_details:
            raise RuntimeError("Model not loaded")

        input_shape = self._input_details[0]["shape"]
        input_dtype = self._input_details[0]["dtype"]

        # Resize first frame to model input size
        frame = cv2.resize(frames[0], (input_shape[2], input_shape[1]))
        frame = frame.astype(np.float32) / 255.0

        # Add batch dimension
        return np.expand_dims(frame, axis=0).astype(input_dtype)


# Singleton instance
translation_service = TranslationService()
