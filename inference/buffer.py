"""
inference/buffer.py

Temporal sliding window for real-time sign recognition.
Maintains the last T frames of landmarks.
"""

import numpy as np
from collections import deque
from typing import Optional


class TemporalBuffer:
    """
    Circular buffer of hand landmarks.
    Once full, returns a (1, T, 63) tensor ready for model inference.
    """

    def __init__(self, window_size: int = 30, landmark_dim: int = 63):
        self.window_size = window_size
        self.landmark_dim = landmark_dim
        self._buf: deque = deque(maxlen=window_size)

    def push(self, landmarks: Optional[np.ndarray]):
        """
        Add a new frame's landmarks.
        If None (no hand detected), repeat the last valid frame or pad with zeros.
        """
        if landmarks is None:
            if len(self._buf) == 0:
                landmarks = np.zeros(self.landmark_dim, dtype=np.float32)
            else:
                landmarks = self._buf[-1]
        self._buf.append(landmarks)

    @property
    def is_full(self) -> bool:
        return len(self._buf) == self.window_size

    def to_model_input(self) -> Optional[np.ndarray]:
        """
        Returns (1, T, 63) float32 array, or None if buffer not full.
        """
        if not self.is_full:
            return None
        arr = np.stack(self._buf, axis=0)          # (T, 63)
        return np.expand_dims(arr, axis=0).astype(np.float32)  # (1, T, 63)

    def reset(self):
        self._buf.clear()
