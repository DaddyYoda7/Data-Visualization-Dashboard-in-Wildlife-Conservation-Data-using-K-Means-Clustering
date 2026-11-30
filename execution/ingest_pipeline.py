"""Polars + Pandera ingestion pipeline writing ZSTD Parquet and registering DuckDB metadata."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pandera.errors as pa_errors
import polars as pl

from execution.schema import (
    WildlifeObservationSchema,
    apply_column_mapping,
    discover_numeric_features,
    ensure_duckdb_catalog,
    serialize_json,
)


def _read_source_dataframe(source_path: Path) -> pl.DataFrame:
    """Read CSV, Parquet, or JSONL source files with Polars."""
    suffix = source_path.suffix.lower()
    if suffix == ".csv":
        return pl.scan_csv(source_path, infer_schema_length=5000, ignore_errors=False).collect()
    if suffix == ".parquet":
        return pl.scan_parquet(source_path).collect()
    if suffix in {".jsonl", ".ndjson"}:
        return pl.read_ndjson(source_path)
    raise ValueError(f"Unsupported file extension '{suffix}'. Expected .csv, .parquet, or .jsonl")


def _coerce_canonical_defaults(df: pl.DataFrame) -> pl.DataFrame:
    """Ensure required canonical metadata columns exist with clean string/numeric types."""
    expressions: list[pl.Expr] = []
    if "record_id" not in df.columns:
        df = df.with_row_index("_row_idx").with_columns(
            pl.format("OBS-{}", pl.col("_row_idx") + 1).alias("record_id")
        ).drop("_row_idx")
    else:
        expressions.append(pl.col("record_id").cast(pl.Utf8))

    string_defaults: dict[str, str] = {
        "species_name": "Unknown Species",
        "scientific_name": "Unknown",
        "taxonomic_class": "Unknown",
        "iucn_status": "DD",
        "habitat_type": "Unknown Habitat",
        "primary_threat": "Unspecified",
        "migration_pattern": "Resident",
        "region": "Global",
        "country": "Unknown",
        "observed_date": "2024-01-01",
    }
    for col, default_val in string_defaults.items():
        if col in df.columns:
            expressions.append(pl.col(col).cast(pl.Utf8).fill_null(default_val))
        else:
            expressions.append(pl.lit(default_val).alias(col))

    numeric_casts: dict[str, float] = {
        "population_estimate": 0.0,
        "sighting_frequency": 1.0,
        "habitat_quality_score": 50.0,
        "threat_level_score": 5.0,
        "migration_distance_km": 0.0,
    }
    for col, fallback in numeric_casts.items():
        if col in df.columns:
            expressions.append(pl.col(col).cast(pl.Float64, strict=False).fill_null(fallback))
        else:
            expressions.append(pl.lit(fallback).alias(col))

    for coord in ("latitude", "longitude"):
        if coord in df.columns:
            expressions.append(pl.col(coord).cast(pl.Float64, strict=False))
        else:
            expressions.append(pl.lit(None, dtype=pl.Float64).alias(coord))

    return df.with_columns(expressions)


def _split_valid_and_quarantine(df: pl.DataFrame) -> tuple[pl.DataFrame, pl.DataFrame]:
    """Validate rows against domain bounds and separate clean rows from quarantined rows."""
    valid_mask = (
        pl.col("record_id").is_not_null()
        & (pl.col("species_name").str.len_chars() > 0)
        & pl.col("iucn_status").is_in(["LC", "NT", "VU", "EN", "CR", "EW", "DD", "NE"])
        & (pl.col("population_estimate") >= 0.0)
        & (pl.col("sighting_frequency") >= 0.0)
        & pl.col("habitat_quality_score").is_between(0.0, 100.0)
        & pl.col("threat_level_score").is_between(0.0, 10.0)
        & (pl.col("migration_distance_km") >= 0.0)
        & (pl.col("latitude").is_null() | pl.col("latitude").is_between(-90.0, 90.0))
        & (pl.col("longitude").is_null() | pl.col("longitude").is_between(-180.0, 180.0))
    )
    valid_df = df.filter(valid_mask)
    quarantine_df = df.filter(~valid_mask)
    try:
        WildlifeObservationSchema.validate(valid_df, lazy=True)
    except pa_errors.SchemaErrors as exc:
        bad_indices = exc.failure_cases["index"].drop_nulls().cast(pl.Int64).to_list()
        if bad_indices:
            indexed = valid_df.with_row_index("_pa_idx")
            quarantine_extra = indexed.filter(pl.col("_pa_idx").is_in(bad_indices)).drop("_pa_idx")
            valid_df = indexed.filter(~pl.col("_pa_idx").is_in(bad_indices)).drop("_pa_idx")
            quarantine_df = pl.concat([quarantine_df, quarantine_extra], how="diagonal")
    return valid_df, quarantine_df


def ingest_dataset(
    source_path: Path,
    dataset_name: str,
    source_type: str,
    lake_dir: Path,
    duckdb_path: Path,
    quarantine_dir: Path,
    column_mapping: dict[str, str] | None = None,
    dataset_id: str | None = None,
) -> dict[str, Any]:
    """Ingest a wildlife dataset file into ZSTD Parquet and register it in DuckDB."""
    raw_df = _read_source_dataframe(source_path)
    mapped_df = apply_column_mapping(raw_df, column_mapping)
    prepared_df = _coerce_canonical_defaults(mapped_df)
    valid_df, quarantine_df = _split_valid_and_quarantine(prepared_df)

    if valid_df.height == 0:
        raise ValueError("Ingestion failed: 0 valid records remained after Pandera validation.")

    ds_id = dataset_id or str(uuid.uuid4())
    ds_lake_dir = lake_dir / ds_id
    ds_lake_dir.mkdir(parents=True, exist_ok=True)
    parquet_path = ds_lake_dir / "observations.parquet"
    valid_df.write_parquet(parquet_path, compression="zstd")

    quarantine_path_str: str | None = None
    if quarantine_df.height > 0:
        quarantine_dir.mkdir(parents=True, exist_ok=True)
        q_path = quarantine_dir / f"{ds_id}_quarantine.csv"
        quarantine_df.write_csv(q_path)
        quarantine_path_str = str(q_path)

    feature_cols = discover_numeric_features(valid_df)
    now = datetime.now(UTC).replace(tzinfo=None)

    conn = ensure_duckdb_catalog(duckdb_path)
    try:
        conn.execute(
            """
            INSERT OR REPLACE INTO datasets
            (dataset_id, name, source_type, row_count, quarantined_count,
             feature_columns, parquet_path, quarantine_path, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                ds_id,
                dataset_name,
                source_type,
                int(valid_df.height),
                int(quarantine_df.height),
                serialize_json(feature_cols),
                str(parquet_path),
                quarantine_path_str,
                now,
            ],
        )
    finally:
        conn.close()

    return {
        "dataset_id": ds_id,
        "name": dataset_name,
        "source_type": source_type,
        "row_count": int(valid_df.height),
        "quarantined_count": int(quarantine_df.height),
        "feature_columns": feature_cols,
        "parquet_path": str(parquet_path),
        "quarantine_path": quarantine_path_str,
        "created_at": now.isoformat(),
    }
