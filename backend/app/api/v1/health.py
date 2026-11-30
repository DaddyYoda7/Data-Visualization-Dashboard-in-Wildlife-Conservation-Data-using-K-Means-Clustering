"""Health & telemetry liveness endpoint."""

from __future__ import annotations

from backend.app.core.config import get_settings
from backend.app.services.dataset_svc import list_datasets
from backend.app.services.duckdb_svc import list_runs
from fastapi import APIRouter

router = APIRouter(tags=["health"])


@router.get("/health")
def health_check() -> dict[str, object]:
    """Verify DuckDB connectivity, active dataset count, and clustering run count."""
    settings = get_settings()
    datasets = list_datasets(settings.warehouse_path)
    runs = list_runs(settings.warehouse_path)
    return {
        "status": "ok",
        "engine": "duckdb+polars+scikit-learn",
        "dataset_count": len(datasets),
        "run_count": len(runs),
        "gbif_api": settings.gbif_api_base_url,
        "optional_tokens": {
            "iucn_api_configured": bool(
                settings.iucn_api_token and "your_" not in settings.iucn_api_token
            ),
            "maptiler_configured": bool(
                settings.maptiler_api_key and "your_" not in settings.maptiler_api_key
            ),
            "groq_configured": bool(settings.groq_api_key),
        },
    }
