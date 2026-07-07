from pathlib import Path
import sys

import numpy as np
import pytest

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

MODEL_PATH = BACKEND_DIR / "models" / "sign_model.tflite"
pytestmark = pytest.mark.skipif(
    not MODEL_PATH.exists(),
    reason="Run colab_train.ipynb and copy sign_model.tflite into backend/models first.",
)

from app.services.inference_service import inference_service


def test_inference_output_shape():
    frames = np.random.rand(30, 64, 64, 3).astype(np.float32)
    result = inference_service.predict(frames)

    assert "letter" in result
    assert "confidence" in result
    assert "top5" in result
    assert isinstance(result["letter"], str)
    assert 0.0 <= result["confidence"] <= 1.0
    assert len(result["top5"]) == 5
    assert result["letter"] in [entry["label"] for entry in result["top5"]]


def test_inference_wrong_shape_raises():
    with pytest.raises(AssertionError):
        inference_service.predict(np.zeros((10, 64, 64, 3), dtype=np.float32))
