"""
backend/app/services/inference_service.py

Singleton wrapper around the trained SLR model. Loads models/model.onnx
(or .tflite/.pth — auto-detected by loader.py) once at process startup.

ASSUMPTION: this file lives at backend/app/services/inference_service.py
and the `inference/` and `models/` packages sit at the project root
(matching the README's layout). If your actual layout differs, adjust
PROJECT_ROOT below — that's the one path this file guesses at.
"""

import json
import logging
import sys
from pathlib import Path
import numpy as np

# Make the project-root `inference/` package importable regardless of
# where uvicorn is launched from (README says `cd backend && uvicorn ...`,
# which would NOT put the project root on sys.path by default).
PROJECT_ROOT = Path(__file__).resolve().parents[3]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from inference.loader import load_model  # noqa: E402
from inference.pytorch import SignTransformer  # noqa: E402

logger = logging.getLogger("empowerx.inference")

MODEL_DIR = PROJECT_ROOT / "models"
MODEL_PATHS = [
    MODEL_DIR / "model.onnx",
    MODEL_DIR / "model.tflite",
    MODEL_DIR / "model.pth",
    MODEL_DIR / "best_model.pth",
]
LABELS_PATH = MODEL_DIR / "labels.json"


class InferenceService:
    def __init__(self):
        self._loader = None
        self._labels: dict[int, str] = {}
        self._load()

    def _find_model_path(self) -> Path | None:
        for path in MODEL_PATHS:
            if path.exists():
                return path
        return None

    def _load(self):
        if not LABELS_PATH.exists():
            logger.warning(
                "Labels not found at %s — inference disabled until you "
                "copy labels.json from the Kaggle export into models/",
                LABELS_PATH,
            )
            return

        with open(LABELS_PATH) as f:
            raw = json.load(f)

        if isinstance(raw, dict) and "idx2label" in raw:
            raw_labels = raw["idx2label"]
        elif isinstance(raw, dict):
            raw_labels = raw
        elif isinstance(raw, list):
            raw_labels = {idx: label for idx, label in enumerate(raw)}
        else:
            logger.warning("Unsupported labels format at %s", LABELS_PATH)
            return

        self._labels = {int(k): v for k, v in raw_labels.items()}

        model_path = self._find_model_path()
        if model_path is None:
            logger.warning(
                "No supported model file found in %s — inference disabled. "
                "Place model.onnx, model.tflite, or model.pth in this directory.",
                MODEL_DIR,
            )
            return

        if model_path.suffix.lower() == ".pth":
            model_class = lambda: SignTransformer(
                feature_dim=126,
                seq_len=30,
                units=256,
                num_classes=len(self._labels),
                num_layers=4,
                num_heads=8,
            )
        else:
            model_class = None

        try:
            self._loader = load_model(model_path, model_class=model_class)
        except Exception as exc:
            logger.warning(
                "Failed to load sign recognition model %s: %s. "
                "Sign inference will remain disabled.",
                model_path,
                exc,
            )
            self._loader = None
            return

        logger.info("Loaded model %s with %d classes", model_path.name, len(self._labels))

    @property
    def ready(self) -> bool:
        return self._loader is not None

    def predict(self, model_input: np.ndarray) -> dict:
        """
        Args:
            model_input: (1, 30, 63) float32

        Returns:
            {"label": str, "confidence": float, "top5": [{"label", "confidence"}, ...]}
        """
        if not self.ready:
            raise RuntimeError("Model not loaded — place model.onnx + labels.json in models/")

        probs = self._loader.predict(model_input)[0]  # (num_classes,)
        top5_idx = np.argsort(probs)[::-1][:5]

        return {
            "label": self._labels.get(int(top5_idx[0]), "unknown"),
            "confidence": float(probs[top5_idx[0]]),
            "top5": [
                {"label": self._labels.get(int(i), "unknown"), "confidence": float(probs[i])}
                for i in top5_idx
            ],
        }


inference_service = InferenceService()
