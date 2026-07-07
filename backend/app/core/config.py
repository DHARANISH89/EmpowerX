"""
EmpowerX Backend — Application Configuration.

Loads settings from environment variables (or .env file) using Pydantic Settings.
All configuration is centralized here for type-safe access throughout the app.
"""

from __future__ import annotations

import json
from typing import List

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # -------------------------------------------------------------------------
    # Application
    # -------------------------------------------------------------------------
    APP_NAME: str = "EmpowerX"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = False

    @field_validator("DEBUG", mode="before")
    @classmethod
    def parse_debug(cls, v: bool | str) -> bool:
        """Accept common environment names as boolean debug values."""
        if isinstance(v, str):
            normalized = v.strip().lower()
            if normalized in {"release", "prod", "production", "false", "0", "no", "off"}:
                return False
            if normalized in {"debug", "dev", "development", "true", "1", "yes", "on"}:
                return True
        return v

    # -------------------------------------------------------------------------
    # Database (PostgreSQL via asyncpg)
    # -------------------------------------------------------------------------
    DATABASE_URL: str = (
        "postgresql+asyncpg://empowerx:empowerx_pass@localhost:5432/empowerx_db"
    )

    # -------------------------------------------------------------------------
    # Redis
    # -------------------------------------------------------------------------
    REDIS_URL: str = "redis://localhost:6379/0"

    # -------------------------------------------------------------------------
    # Security / JWT
    # -------------------------------------------------------------------------
    SECRET_KEY: str = "change-me-to-a-random-64-byte-string"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # -------------------------------------------------------------------------
    # CORS
    # -------------------------------------------------------------------------
    CORS_ORIGINS: List[str] = ["http://localhost:5173", "http://localhost:3000"]

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, v: str | List[str]) -> List[str]:
        """Accept both JSON string and list for CORS origins."""
        if isinstance(v, str):
            try:
                parsed = json.loads(v)
                if isinstance(parsed, list):
                    return parsed
            except (json.JSONDecodeError, TypeError):
                # Treat as comma-separated string
                return [origin.strip() for origin in v.split(",") if origin.strip()]
        return v

    # -------------------------------------------------------------------------
    # ML Model Paths
    # -------------------------------------------------------------------------
    TFLITE_MODEL_PATH: str = "../models/sign_model.tflite"
    TFLITE_LABELS_PATH: str = "../models/labels.json"
    WHISPER_MODEL_SIZE: str = "base"
    WHISPER_DEVICE: str = "cpu"
    WHISPER_COMPUTE_TYPE: str = "int8"
    WHISPER_MAX_AUDIO_SECONDS: int = 15
    WHISPER_MAX_AUDIO_BYTES: int = 5 * 1024 * 1024
    YOLO_MODEL_PATH: str = "../models/yolov8n.pt"
    YOLO_CONFIDENCE_THRESHOLD: float = 0.5

    # -------------------------------------------------------------------------
    # Blockchain (Flare Coston2 Testnet)
    # -------------------------------------------------------------------------
    FLARE_RPC_URL: str = "https://coston2-api.flare.network/ext/C/rpc"
    SUBSCRIPTION_CONTRACT_ADDRESS: str = (
        "0x0000000000000000000000000000000000000000"
    )
    CONTRACT_ABI_PATH: str = "../blockchain/deployments/EmpowerXSubscription.json"


# Singleton instance — import this throughout the app
settings = Settings()
