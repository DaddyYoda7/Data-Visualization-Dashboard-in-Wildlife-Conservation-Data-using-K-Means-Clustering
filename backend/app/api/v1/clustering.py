"""K-Means k-sweep SSE streaming, model persistence, cross-filtering, and export endpoints."""

from __future__ import annotations

import json
from pathlib import Path

import httpx
from backend.app.core.config import get_settings
from backend.app.schemas.api import (
    BriefRequest,
    CreateRunRequest,
    DashboardQueryRequest,
    SweepRequest,
)
from backend.app.services.duckdb_svc import (
    export_run_to_bytes,
    get_run_summary,
    list_runs,
    query_run_dashboard,
)
from backend.app.services.groq_svc import generate_cluster_brief
from execution.schema import ensure_duckdb_catalog
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import Response, StreamingResponse

router = APIRouter(prefix="/clustering", tags=["clustering"])


@router.post("/sweep")
def sweep_k_values(payload: SweepRequest) -> StreamingResponse:
    """Stream real-time WCSS, Silhouette, Calinski-Harabasz, and Davies-Bouldin across k."""
    settings = get_settings()
    conn = ensure_duckdb_catalog(settings.warehouse_path)
    try:
        row = conn.execute(
            "SELECT parquet_path FROM datasets WHERE dataset_id = ?", [payload.dataset_id]
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail=f"Dataset '{payload.dataset_id}' not found.")
        parquet_path = Path(row[0])
    finally:
        conn.close()

    def event_generator():
        from execution.clustering_engine import stream_k_sweep

        for msg in stream_k_sweep(
            parquet_path=parquet_path,
            features=payload.features,
            scaler_name=payload.scaler,
            k_min=payload.k_min,
            k_max=payload.k_max,
            clip_outliers=payload.clip_outliers,
            algorithm=payload.algorithm,
        ):
            yield f"event: {msg['event']}\ndata: {json.dumps(msg)}\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@router.get("/runs")
def get_runs(dataset_id: str | None = None) -> dict[str, object]:
    """List persisted K-Means clustering runs."""
    settings = get_settings()
    return {"runs": list_runs(settings.warehouse_path, dataset_id=dataset_id)}


@router.post("/runs")
def create_run(payload: CreateRunRequest) -> dict[str, object]:
    """Train final K-Means model, compute UMAP/PCA embeddings, flag p95 anomalies, and persist."""
    from execution.clustering_engine import run_final_clustering

    settings = get_settings()
    try:
        return run_final_clustering(
            dataset_id=payload.dataset_id,
            duckdb_path=settings.warehouse_path,
            models_dir=settings.models_path,
            lake_dir=settings.lake_path,
            features=payload.features,
            scaler_name=payload.scaler,
            k=payload.k,
            clip_outliers=payload.clip_outliers,
            projection=payload.projection,
            algorithm=payload.algorithm,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/runs/{run_id}/summary")
def run_summary(run_id: str) -> dict[str, object]:
    """Fetch cluster profiles, semantic tags, metrics, and filter dimensions."""
    settings = get_settings()
    try:
        return get_run_summary(settings.warehouse_path, run_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/runs/{run_id}/query")
def query_dashboard(run_id: str, payload: DashboardQueryRequest) -> dict[str, object]:
    """Execute interactive cross-filtered DuckDB queries for map, UMAP, radar, and anomaly table."""
    settings = get_settings()
    try:
        return query_run_dashboard(
            duckdb_path=settings.warehouse_path,
            run_id=run_id,
            regions=payload.regions,
            classes=payload.classes,
            iucn=payload.iucn,
            habitats=payload.habitats,
            clusters=payload.clusters,
            species_search=payload.species_search,
            year_min=payload.year_min,
            year_max=payload.year_max,
            anomalies_only=payload.anomalies_only,
            fuzz_coords=payload.fuzz_coords,
            limit=payload.limit,
            offset=payload.offset,
            map_sample_limit=payload.map_sample_limit,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/runs/{run_id}/export")
def export_run(
    run_id: str,
    fmt: str = Query(default="csv", pattern="^(csv|parquet|json)$"),
    fuzz_coords: bool = Query(default=False),
) -> Response:
    """Download clustered conservation results with optional 0.05-deg coordinate fuzzing."""
    settings = get_settings()
    try:
        data, media_type, filename = export_run_to_bytes(
            settings.warehouse_path, run_id=run_id, fmt=fmt, fuzz_coords=fuzz_coords
        )
        return Response(
            content=data,
            media_type=media_type,
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/runs/{run_id}/brief")
def cluster_brief(run_id: str, payload: BriefRequest) -> dict[str, object]:
    """Generate a Groq ecological conservation brief grounded in K-Means cluster telemetry."""
    settings = get_settings()
    try:
        summary = get_run_summary(settings.warehouse_path, run_id)
        return generate_cluster_brief(
            api_key=settings.groq_api_key,
            model=settings.groq_model,
            run_summary=summary,
            cluster_id=payload.cluster_id,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"Groq upstream error: {exc}") from exc
