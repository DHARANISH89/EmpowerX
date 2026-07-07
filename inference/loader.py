"""
inference/loader.py

Auto-detecting model loader for TFLite, ONNX, and PyTorch formats.
"""

import logging
from pathlib import Path
from typing import Union, Optional, Callable
import numpy as np

logger = logging.getLogger(__name__)


class ModelLoader:
    """
    Abstract base for model inference.
    Subclasses handle TFLite, ONNX, and PyTorch.
    """

    def predict(self, input_data: np.ndarray) -> np.ndarray:
        """
        Args:
            input_data: (1, 30, 63) float32 array

        Returns:
            (1, num_classes) float32 predictions
        """
        raise NotImplementedError


class TFLiteLoader(ModelLoader):
    """TensorFlow Lite runtime inference."""

    def __init__(self, model_path: Union[str, Path]):
        try:
            import tflite_runtime.interpreter as tflite
        except ImportError:
            try:
                import tensorflow as tf
                tflite = tf.lite
            except ImportError:
                raise ImportError(
                    "Neither tflite-runtime nor tensorflow is installed. "
                    "Install one: pip install tflite-runtime  OR  pip install tensorflow"
                )

        self.interpreter = tflite.Interpreter(model_path=str(model_path))
        self.interpreter.allocate_tensors()
        self.input_idx = self.interpreter.get_input_details()[0]["index"]
        self.output_idx = self.interpreter.get_output_details()[0]["index"]

    def predict(self, input_data: np.ndarray) -> np.ndarray:
        self.interpreter.set_tensor(self.input_idx, input_data)
        self.interpreter.invoke()
        return self.interpreter.get_tensor(self.output_idx)


class ONNXLoader(ModelLoader):
    """ONNX Runtime inference."""

    def __init__(self, model_path: Union[str, Path]):
        try:
            import onnxruntime as ort
        except ImportError:
            raise ImportError(
                "onnxruntime is not installed. "
                "Install: pip install onnxruntime  OR  pip install onnxruntime-gpu"
            )

        self.session = ort.InferenceSession(str(model_path))
        self.input_name = self.session.get_inputs()[0].name
        self.output_name = self.session.get_outputs()[0].name

    def predict(self, input_data: np.ndarray) -> np.ndarray:
        return self.session.run(
            [self.output_name],
            {self.input_name: input_data}
        )[0]


class PyTorchLoader(ModelLoader):
    """PyTorch model inference."""

    def __init__(self, model_path: Union[str, Path], model_class: Optional[Callable] = None):
        try:
            import torch
        except ImportError:
            raise ImportError(
                "torch is not installed. "
                "Install: pip install torch --index-url https://download.pytorch.org/whl/cpu"
            )

        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        
        if model_class is None:
            raise ValueError(
                "PyTorch loader requires model_class parameter. "
                "Pass your model constructor to load the .pth file."
            )

        self.model = model_class().to(self.device)
        self.model.load_state_dict(torch.load(model_path, map_location=self.device))
        self.model.eval()
        self.torch = torch

    def predict(self, input_data: np.ndarray) -> np.ndarray:
        with self.torch.no_grad():
            tensor = self.torch.from_numpy(input_data).to(self.device)
            output = self.model(tensor)
            return output.cpu().numpy()


def load_model(
    model_path: Union[str, Path],
    model_class: Optional[Callable] = None
) -> ModelLoader:
    """
    Auto-detect model format and return appropriate loader.

    Args:
        model_path: Path to .tflite, .onnx, or .pth file
        model_class: Required if model_path is .pth (PyTorch model class)

    Returns:
        ModelLoader instance ready for inference
    """
    model_path = Path(model_path)

    if not model_path.exists():
        raise FileNotFoundError(f"Model not found: {model_path}")

    suffix = model_path.suffix.lower()

    if suffix == ".tflite":
        logger.info(f"Loading TFLite model: {model_path}")
        return TFLiteLoader(model_path)
    elif suffix == ".onnx":
        logger.info(f"Loading ONNX model: {model_path}")
        return ONNXLoader(model_path)
    elif suffix == ".pth":
        logger.info(f"Loading PyTorch model: {model_path}")
        return PyTorchLoader(model_path, model_class)
    else:
        raise ValueError(
            f"Unknown model format: {suffix}. "
            f"Supported: .tflite, .onnx, .pth"
        )


if __name__ == "__main__":
    # Example usage:
    # loader = load_model("models/model.tflite")
    # dummy_input = np.random.randn(1, 30, 63).astype(np.float32)
    # prediction = loader.predict(dummy_input)
    # print(prediction.shape)  # (1, num_classes)
    pass
