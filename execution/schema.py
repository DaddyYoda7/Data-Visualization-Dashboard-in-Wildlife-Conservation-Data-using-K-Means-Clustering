"""Canonical wildlife observation schema, column mapping, and DuckDB catalog setup."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import duckdb
import pandera.polars as pa
import polars as pl

CANONICAL_COLUMNS: tuple[str, ...] = (
    "record_id",
    "species_name",
    "scientific_name",
    "taxonomic_class",
    "iucn_status",
    "population_estimate",
    "sighting_frequency",
    "habitat_type",
    "habitat_quality_score",
    "threat_level_score",
    "primary_threat",
    "migration_pattern",
    "migration_distance_km",
    "region",
    "country",
    "latitude",
    "longitude",
    "observed_date",
)

NUMERIC_FEATURE_DEFAULTS: tuple[str, ...] = (
    "population_estimate",
    "sighting_frequency",
    "habitat_quality_score",
    "threat_level_score",
    "migration_distance_km",
)

VALID_IUCN_CODES: tuple[str, ...] = ("LC", "NT", "VU", "EN", "CR", "EW", "DD", "NE")
VALID_MIGRATION_PATTERNS: tuple[str, ...] = ("Resident", "Seasonal", "Nomadic", "Altitudinal")


class WildlifeObservationSchema(pa.DataFrameModel):
    """Pandera validation contract for canonical wildlife conservation records."""

    record_id: str = pa.Field(nullable=False)
    species_name: str = pa.Field(nullable=False)
    scientific_name: str = pa.Field(nullable=True)
    taxonomic_class: str = pa.Field(nullable=False)
    iucn_status: str = pa.Field(isin=list(VALID_IUCN_CODES), nullable=False)
    population_estimate: float = pa.Field(ge=0.0, nullable=False)
    sighting_frequency: float = pa.Field(ge=0.0, nullable=False)
    habitat_type: str = pa.Field(nullable=False)
    habitat_quality_score: float = pa.Field(ge=0.0, le=100.0, nullable=False)
    threat_level_score: float = pa.Field(ge=0.0, le=10.0, nullable=False)
    primary_threat: str = pa.Field(nullable=True)
    migration_pattern: str = pa.Field(nullable=False)
    migration_distance_km: float = pa.Field(ge=0.0, nullable=False)
    region: str = pa.Field(nullable=False)
    country: str = pa.Field(nullable=True)
    latitude: float = pa.Field(ge=-90.0, le=90.0, nullable=True)
    longitude: float = pa.Field(ge=-180.0, le=180.0, nullable=True)
    observed_date: str = pa.Field(nullable=False)

    class Config:
        strict = False
        coerce = True


def ensure_duckdb_catalog(duckdb_path: Path) -> duckdb.DuckDBPyConnection:
    """Initialize DuckDB catalog tables if absent and return an open connection."""
    duckdb_path.parent.mkdir(parents=True, exist_ok=True)
    conn = duckdb.connect(str(duckdb_path))
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS datasets (
            dataset_id VARCHAR PRIMARY KEY,
            name VARCHAR NOT NULL,
            source_type VARCHAR NOT NULL,
            row_count BIGINT NOT NULL,
            quarantined_count BIGINT NOT NULL DEFAULT 0,
            feature_columns JSON NOT NULL,
            parquet_path VARCHAR NOT NULL,
            quarantine_path VARCHAR,
            created_at TIMESTAMP NOT NULL
        );
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS clustering_runs (
            run_id VARCHAR PRIMARY KEY,
            dataset_id VARCHAR NOT NULL,
            features JSON NOT NULL,
            scaler VARCHAR NOT NULL,
            algorithm VARCHAR NOT NULL,
            k INTEGER NOT NULL,
            inertia DOUBLE NOT NULL,
            silhouette DOUBLE NOT NULL,
            calinski_harabasz DOUBLE NOT NULL,
            davies_bouldin DOUBLE NOT NULL,
            projection VARCHAR NOT NULL,
            artifact_path VARCHAR NOT NULL,
            output_parquet_path VARCHAR NOT NULL,
            created_at TIMESTAMP NOT NULL
        );
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS cluster_profiles (
            run_id VARCHAR NOT NULL,
            cluster_id INTEGER NOT NULL,
            semantic_label VARCHAR NOT NULL,
            record_count BIGINT NOT NULL,
            centroid_raw JSON NOT NULL,
            centroid_scaled JSON NOT NULL,
            dominant_threat VARCHAR NOT NULL,
            dominant_habitat VARCHAR NOT NULL,
            dominant_iucn VARCHAR NOT NULL,
            p95_distance DOUBLE NOT NULL,
            PRIMARY KEY (run_id, cluster_id)
        );
        """
    )
    return conn


def apply_column_mapping(
    df: pl.DataFrame, column_mapping: dict[str, str] | None = None
) -> pl.DataFrame:
    """Rename mapped user columns to canonical schema names while preserving extra numeric columns."""
    if not column_mapping:
        return df
    rename_map: dict[str, str] = {
        src: dst
        for src, dst in column_mapping.items()
        if src in df.columns and dst and src != dst
    }
    return df.rename(rename_map) if rename_map else df


def discover_numeric_features(df: pl.DataFrame) -> list[str]:
    """Return ordered numeric feature columns eligible for K-Means clustering."""
    excluded = {"latitude", "longitude", "cluster_id", "centroid_distance", "umap_1", "umap_2", "pca_1", "pca_2", "pca_3"}
    numeric_dtypes = {
        pl.Int8, pl.Int16, pl.Int32, pl.Int64,
        pl.UInt8, pl.UInt16, pl.UInt32, pl.UInt64,
        pl.Float32, pl.Float64,
    }
    preferred = [c for c in NUMERIC_FEATURE_DEFAULTS if c in df.columns]
    extras = [
        col
        for col, dtype in df.schema.items()
        if dtype in numeric_dtypes and col not in excluded and col not in preferred
    ]
    return preferred + extras


def serialize_json(payload: Any) -> str:
    """Serialize Python objects to compact JSON for DuckDB JSON columns."""
    import json

    return json.dumps(payload, separators=(",", ":"))
