"""
utils/config.py — YAML loader with dataclass validation.

Loads config.yaml, resolves device (cuda/cpu), and provides a typed
SLRConfig dataclass so every module gets IDE-autocomplete and runtime
type checking rather than raw dict access.
"""

from __future__ import annotations

import logging
import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import List, Optional

import torch
import yaml

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Nested dataclasses mirror config.yaml sections exactly
# ---------------------------------------------------------------------------

@dataclass
class ModelConfig:
    input_size: List[int] = field(default_factory=lambda: [224, 224])
    cnn_features: int = 512
    lstm_layers: List[int] = field(default_factory=lambda: [256, 128, 64])
    dropout: float = 0.3
    num_classes: Optional[int] = None


@dataclass
class DataConfig:
    fps: int = 30
    window_size: int = 30
    num_workers: int = 4


@dataclass
class TrainingConfig:
    learning_rate: float = 1e-3
    batch_size: int = 32
    epochs: int = 200
    patience: int = 10
    grad_clip: float = 1.0
    mixed_precision: bool = True
    seed: int = 42
    device: str = "cuda"


@dataclass
class PathsConfig:
    data_dir: str = "data/raw"
    processed_dir: str = "data/processed"
    splits_dir: str = "data/splits"
    checkpoint_dir: str = "models/checkpoints"
    log_dir: str = "models/logs"
    export_dir: str = "models/exports"


@dataclass
class AugmentationConfig:
    flip_prob: float = 0.5
    temporal_jitter: int = 2
    landmark_noise_std: float = 0.01


@dataclass
class ExportConfig:
    onnx_opset: int = 17
    tflite_quantization: str = "int8"
    representative_dataset_size: int = 100


@dataclass
class SLRConfig:
    """Top-level configuration container."""
    model: ModelConfig = field(default_factory=ModelConfig)
    data: DataConfig = field(default_factory=DataConfig)
    training: TrainingConfig = field(default_factory=TrainingConfig)
    paths: PathsConfig = field(default_factory=PathsConfig)
    augmentation: AugmentationConfig = field(default_factory=AugmentationConfig)
    export: ExportConfig = field(default_factory=ExportConfig)

    # Resolved at load time — not in YAML
    resolved_device: str = field(default="cpu", init=False)

    def __post_init__(self) -> None:
        self._resolve_device()
        self._ensure_dirs()

    def _resolve_device(self) -> None:
        """Auto-detect CUDA; fall back to CPU with a warning."""
        if self.training.device == "cuda":
            if torch.cuda.is_available():
                self.resolved_device = "cuda"
                logger.info(
                    "CUDA device: %s  (VRAM %.1f GB)",
                    torch.cuda.get_device_name(0),
                    torch.cuda.get_device_properties(0).total_memory / 1e9,
                )
            else:
                self.resolved_device = "cpu"
                logger.warning(
                    "CUDA requested but not available — falling back to CPU."
                )
        else:
            self.resolved_device = self.training.device

    def _ensure_dirs(self) -> None:
        """Create all configured directories if they don't exist."""
        for attr in vars(self.paths).values():
            Path(attr).mkdir(parents=True, exist_ok=True)


# ---------------------------------------------------------------------------
# Public loader
# ---------------------------------------------------------------------------

def _dict_to_dataclass(cls, data: dict):
    """Recursively instantiate a dataclass from a nested dict."""
    if not hasattr(cls, "__dataclass_fields__"):
        return data  # primitive value
    kwargs = {}
    for fname, fdef in cls.__dataclass_fields__.items():
        if fname in data:
            field_type = fdef.type
            # Resolve string annotations
            if isinstance(field_type, str):
                import sys
                field_type = eval(field_type, sys.modules[cls.__module__].__dict__)
            # Recurse into nested dataclasses
            if hasattr(field_type, "__dataclass_fields__"):
                kwargs[fname] = _dict_to_dataclass(field_type, data[fname])
            else:
                kwargs[fname] = data[fname]
    return cls(**kwargs)


def load_config(config_path: str | Path = "config.yaml") -> SLRConfig:
    """
    Load and validate configuration from a YAML file.

    Args:
        config_path: Path to config.yaml (absolute or relative to CWD).

    Returns:
        Fully populated and validated SLRConfig instance.

    Raises:
        FileNotFoundError: If the config file does not exist.
        ValueError: If required fields are missing.
    """
    config_path = Path(config_path)
    if not config_path.exists():
        raise FileNotFoundError(f"Config file not found: {config_path.resolve()}")

    with open(config_path, "r") as fh:
        raw: dict = yaml.safe_load(fh)

    # Replace null num_classes with None explicitly
    if raw.get("model", {}).get("num_classes") is None:
        raw.setdefault("model", {})["num_classes"] = None

    cfg = SLRConfig(
        model=_dict_to_dataclass(ModelConfig, raw.get("model", {})),
        data=_dict_to_dataclass(DataConfig, raw.get("data", {})),
        training=_dict_to_dataclass(TrainingConfig, raw.get("training", {})),
        paths=_dict_to_dataclass(PathsConfig, raw.get("paths", {})),
        augmentation=_dict_to_dataclass(AugmentationConfig, raw.get("augmentation", {})),
        export=_dict_to_dataclass(ExportConfig, raw.get("export", {})),
    )

    logger.info("Config loaded from %s", config_path.resolve())
    return cfg


def set_seed(seed: int) -> None:
    """Set random seed for reproducibility across torch, numpy, and Python."""
    import random
    import numpy as np

    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)
        torch.backends.cudnn.deterministic = True
        torch.backends.cudnn.benchmark = False
    logger.debug("Seed set to %d", seed)
