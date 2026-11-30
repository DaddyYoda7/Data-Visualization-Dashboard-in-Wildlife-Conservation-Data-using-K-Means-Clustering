"""DuckDB dataset catalog and column profiling queries."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from execution.schema import ensure_duckdb_catalog


def list_datasets(duckdb_path: Path) -> list[dict[str, Any]]:
    """Return all registered wildlife datasets ordered newest first."""
    conn = ensure_duckdb_catalog(duckdb_path)
    try:
        rows = conn.execute(
            """
            SELECT dataset_id, name, source_type, row_count, quarantined_count,
                   feature_columns, parquet_path, quarantine_path, created_at
            FROM datasets
            ORDER BY created_at DESC
            """
        ).fetchall()
        return [
            {
                "dataset_id": r[0],
                "name": r[1],
                "source_type": r[2],
                "row_count": int(r[3]),
                "quarantined_count": int(r[4]),
                "feature_columns": json.loads(r[5]),
                "parquet_path": r[6],
                "quarantine_path": r[7],
                "created_at": r[8].isoformat() if hasattr(r[8], "isoformat") else str(r[8]),
            }
            for r in rows
        ]
    finally:
        conn.close()


def get_dataset_profile(duckdb_path: Path, dataset_id: str) -> dict[str, Any]:
    """Return column statistics, distributions, and distinct filter values for a dataset."""
    conn = ensure_duckdb_catalog(duckdb_path)
    try:
        row = conn.execute(
            "SELECT name, row_count, quarantined_count, feature_columns, parquet_path "
            "FROM datasets WHERE dataset_id = ?",
            [dataset_id],
        ).fetchone()
        if not row:
            raise KeyError(f"Dataset '{dataset_id}' not found")
        name, row_count, q_count, feat_json, pq_path = row
        features: list[str] = json.loads(feat_json)

        pq = str(pq_path).replace("\\", "/")
        filter_options: dict[str, list[str]] = {}
        for col in ("region", "taxonomic_class", "iucn_status", "habitat_type"):
            vals = conn.execute(
                f"SELECT DISTINCT {col} FROM read_parquet(?) WHERE {col} IS NOT NULL ORDER BY 1 LIMIT 60",
                [pq],
            ).fetchall()
            filter_options[col] = [str(v[0]) for v in vals]

        stats: list[dict[str, Any]] = []
        for feat in features:
            if not feat.replace("_", "").isalnum():
                continue
            s_row = conn.execute(
                f"""
                SELECT
                    COUNT(*) - COUNT({feat}) AS null_count,
                    MIN(CAST({feat} AS DOUBLE)),
                    AVG(CAST({feat} AS DOUBLE)),
                    MEDIAN(CAST({feat} AS DOUBLE)),
                    MAX(CAST({feat} AS DOUBLE))
                FROM read_parquet(?)
                """,
                [pq],
            ).fetchone() or (0, 0.0, 0.0, 0.0, 0.0)
            stats.append(
                {
                    "feature": feat,
                    "null_count": int(s_row[0] or 0),
                    "min": round(float(s_row[1] or 0.0), 3),
                    "mean": round(float(s_row[2] or 0.0), 3),
                    "median": round(float(s_row[3] or 0.0), 3),
                    "max": round(float(s_row[4] or 0.0), 3),
                }
            )
        return {
            "dataset_id": dataset_id,
            "name": name,
            "row_count": int(row_count),
            "quarantined_count": int(q_count),
            "features": features,
            "feature_stats": stats,
            "filter_options": filter_options,
        }
    finally:
        conn.close()
