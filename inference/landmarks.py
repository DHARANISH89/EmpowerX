"""
inference/landmarks.py

MediaPipe hand-landmark extraction for inference.
No training / augmentation code.

IMPORTANT: normalization here (wrist-relative, per-frame scale) must match
the training script's preprocessing exactly, or the model will perform near
randomly despite good validation accuracy. If you change one, change both.
"""

import logging
from typing import Optional
import numpy as np

try:
    import mediapipe as mp
    HAS_MP = True
except ImportError:
    HAS_MP = False
    logging.warning("mediapipe not installed — landmark extraction disabled.")


class HandLandmarkExtractor:
    """
    Extracts 21 3D hand landmarks from a single RGB frame, normalized
    wrist-relative and scaled — matching the training data pipeline.
    Output: (63,) flat vector or None if no hand detected.
    """

    def __init__(self, static_image_mode: bool = False, max_num_hands: int = 1):
        if not HAS_MP:
            raise RuntimeError("mediapipe is required for landmark extraction.")

        self.mp_hands = mp.solutions.hands
        self.detector = self.mp_hands.Hands(
            static_image_mode=static_image_mode,
            max_num_hands=max_num_hands,
            min_detection_confidence=0.5,
            min_tracking_confidence=0.5,
        )

    def extract(self, frame: np.ndarray) -> Optional[np.ndarray]:
        """
        Args:
            frame: RGB image, shape (H, W, 3), uint8

        Returns:
            Normalised landmarks (63,) float32, or None if no hand detected.
        """
        results = self.detector.process(frame)
        if not results.multi_hand_landmarks:
            return None

        landmarks = results.multi_hand_landmarks[0].landmark
        vec = np.array([[lm.x, lm.y, lm.z] for lm in landmarks], dtype=np.float32)  # (21, 3)

        # Wrist-relative, then scale-normalize by the frame's own landmark
        # spread. Matches train_kaggle_pytorch.py's per-frame normalization.
        wrist = vec[0:1]  # landmark 0 = wrist
        centered = vec - wrist
        scale = np.linalg.norm(centered.flatten())
        if scale < 1e-6:
            scale = 1.0
        normalised = centered / scale

        return normalised.flatten().astype(np.float32)  # (63,)

    def close(self):
        self.detector.close()