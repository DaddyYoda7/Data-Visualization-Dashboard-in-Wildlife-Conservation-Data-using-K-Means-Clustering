"""Dataset listing, file upload ingestion, GBIF open-API fetch, and profiling endpoints."""

from __future__ import annotations

import json
import uuid
from pathlib import Path
from typing import Annotated

from backend.app.core.config import get_settings
from backend.app.schemas.api import GbifFetchRequest
from backend.app.services.dataset_svc import get_dataset_profile, list_datasets
from execution.fetch_gbif_wildlife import enrich_gbif_records, fetch_gbif_records
from execution.ingest_pipeline import ingest_dataset
from fastapi import APIRouter, File, Form, HTTPException, UploadFile

router = APIRouter(prefix="/datasets", tags=["datasets"])

ALLOWED_EXTENSIONS = {".csv", ".parquet", ".jsonl", ".ndjson"}


@router.get("")
def get_datasets() -> dict[str, object]:
    """List all registered datasets in DuckDB."""
    settings = get_settings()
    return {"datasets": list_datasets(settings.warehouse_path)}


@router.get("/{dataset_id}/profile")
def dataset_profile(dataset_id: str) -> dict[str, object]:
    """Return column distributions, null counts, and categorical filter options."""
    settings = get_settings()
    try:
        return get_dataset_profile(settings.warehouse_path, dataset_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/upload")
async def upload_dataset(
    file: Annotated[UploadFile, File(...)],
    dataset_name: Annotated[str | None, Form()] = None,
    column_mapping: Annotated[str | None, Form()] = None,
) -> dict[str, object]:
    """Upload and validate CSV/Parquet/JSONL wildlife observations into ZSTD Parquet + DuckDB."""
    settings = get_settings()
    filename = Path(file.filename or "upload.csv").name
    suffix = Path(filename).suffix.lower()
    if suffix not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{suffix}'. Allowed: {sorted(ALLOWED_EXTENSIONS)}",
        )

    raw_bytes = await file.read()
    max_bytes = settings.max_upload_mb * 1024 * 1024
    if len(raw_bytes) > max_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds MAX_UPLOAD_MB ({settings.max_upload_mb} MB).",
        )

    parsed_mapping: dict[str, str] | None = None
    if column_mapping:
        try:
            parsed_mapping = json.loads(column_mapping)
        except json.JSONDecodeError as exc:
            raise HTTPException(status_code=400, detail="Invalid column_mapping JSON.") from exc

    upload_dir = settings.tmp_path / "uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)
    tmp_file = upload_dir / f"{uuid.uuid4()}_{filename}"
    tmp_file.write_bytes(raw_bytes)

    try:
        return ingest_dataset(
            source_path=tmp_file,
            dataset_name=dataset_name or Path(filename).stem,
            source_type="user_upload",
            lake_dir=settings.lake_path,
            duckdb_path=settings.warehouse_path,
            quarantine_dir=settings.tmp_path / "quarantine",
            column_mapping=parsed_mapping,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/fetch-gbif")
def fetch_gbif_dataset(payload: GbifFetchRequest) -> dict[str, object]:
    """Fetch real georeferenced wildlife observations from the open GBIF API."""
    settings = get_settings()
    raw_records = fetch_gbif_records(
        cache_dir=settings.tmp_path / "gbif_raw",
        records_per_species=payload.per_species,
        refresh=payload.refresh,
    )
    df = enrich_gbif_records(raw_records)
    csv_out = settings.tmp_path / "gbif_wildlife_observations.csv"
    csv_out.parent.mkdir(parents=True, exist_ok=True)
    df.write_csv(csv_out)
    return ingest_dataset(
        source_path=csv_out,
        dataset_name=payload.dataset_name,
        source_type="gbif_open_api",
        lake_dir=settings.lake_path,
        duckdb_path=settings.warehouse_path,
        quarantine_dir=settings.tmp_path / "quarantine",
        dataset_id="gbif-wildlife-global",
    )
