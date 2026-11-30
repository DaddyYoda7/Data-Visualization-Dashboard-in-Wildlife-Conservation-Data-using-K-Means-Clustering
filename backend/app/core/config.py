"""Backend configuration powered by Pydantic BaseSettings and .env.local."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    """Application settings resolved safely from environment variables."""

    app_env: str = "development"
    api_host: str = "127.0.0.1"
    api_port: int = 8000
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    max_upload_mb: int = 500

    parquet_lake_dir: str = "./data/lake"
    duckdb_path: str = "./data/warehouse/wildlife.duckdb"
    model_artifacts_dir: str = "./data/models"

    gbif_api_base_url: str = "https://api.gbif.org/v1"
    iucn_api_token: str = ""
    maptiler_api_key: str = ""
    groq_api_key: str = ""
    groq_model: str = "openai/gpt-oss-120b"

    model_config = SettingsConfigDict(
        env_file=str(REPO_ROOT / ".env.local"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    def resolve_path(self, rel_or_abs: str) -> Path:
        p = Path(rel_or_abs)
        return p if p.is_absolute() else (REPO_ROOT / p).resolve()

    @property
    def lake_path(self) -> Path:
        return self.resolve_path(self.parquet_lake_dir)

    @property
    def warehouse_path(self) -> Path:
        return self.resolve_path(self.duckdb_path)

    @property
    def models_path(self) -> Path:
        return self.resolve_path(self.model_artifacts_dir)

    @property
    def tmp_path(self) -> Path:
        return (REPO_ROOT / ".tmp").resolve()


@lru_cache
def get_settings() -> Settings:
    """Return cached singleton Settings instance."""
    return Settings()
