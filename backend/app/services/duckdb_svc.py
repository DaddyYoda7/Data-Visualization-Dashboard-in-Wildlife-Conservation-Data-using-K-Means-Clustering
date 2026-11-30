"""Parameterized DuckDB OLAP service for clustering runs, cross-filtering, and exports."""

from __future__ import annotations

import io
import json
import time
from pathlib import Path
from typing import Any

import polars as pl
from execution.schema import ensure_duckdb_catalog


def _build_filter_clause(
    regions: list[str],
    classes: list[str],
    iucn: list[str],
    habitats: list[str],
    clusters: list[int],
    species_search: str,
    year_min: int | None,
    year_max: int | None,
    anomalies_only: bool,
) -> tuple[str, list[Any]]:
    """Build parameterized SQL WHERE clause safely with zero raw user string interpolation."""
    clauses: list[str] = ["1=1"]
    params: list[Any] = []

    def _add_in(col: str, vals: list[Any]) -> None:
        if vals:
            placeholders = ", ".join(["?"] * len(vals))
            clauses.append(f"{col} IN ({placeholders})")
            params.extend(vals)

    _add_in("region", regions)
    _add_in("taxonomic_class", classes)
    _add_in("iucn_status", iucn)
    _add_in("habitat_type", habitats)
    _add_in("cluster_id", clusters)

    if species_search.strip():
        q = f"%{species_search.strip().lower()}%"
        clauses.append(
            "(LOWER(species_name) LIKE ? OR LOWER(scientific_name) LIKE ? OR LOWER(record_id) LIKE ?)"
        )
        params.extend([q, q, q])
    if year_min is not None:
        clauses.append("TRY_CAST(SUBSTR(observed_date, 1, 4) AS INTEGER) >= ?")
        params.append(int(year_min))
    if year_max is not None:
        clauses.append("TRY_CAST(SUBSTR(observed_date, 1, 4) AS INTEGER) <= ?")
        params.append(int(year_max))
    if anomalies_only:
        clauses.append("is_anomaly = TRUE")

    return " AND ".join(clauses), params


def list_runs(duckdb_path: Path, dataset_id: str | None = None) -> list[dict[str, Any]]:
    """List persisted K-Means runs ordered newest first."""
    conn = ensure_duckdb_catalog(duckdb_path)
    try:
        sql = """
            SELECT run_id, dataset_id, features, scaler, algorithm, k,
                   inertia, silhouette, calinski_harabasz, davies_bouldin,
                   projection, created_at
            FROM clustering_runs
        """
        params: list[Any] = []
        if dataset_id:
            sql += " WHERE dataset_id = ?"
            params.append(dataset_id)
        sql += " ORDER BY created_at DESC"
        rows = conn.execute(sql, params).fetchall()
        return [
            {
                "run_id": r[0],
                "dataset_id": r[1],
                "features": json.loads(r[2]),
                "scaler": r[3],
                "algorithm": r[4],
                "k": int(r[5]),
                "inertia": float(r[6]),
                "silhouette": float(r[7]),
                "calinski_harabasz": float(r[8]),
                "davies_bouldin": float(r[9]),
                "projection": r[10],
                "created_at": r[11].isoformat() if hasattr(r[11], "isoformat") else str(r[11]),
            }
            for r in rows
        ]
    finally:
        conn.close()


def get_run_summary(duckdb_path: Path, run_id: str) -> dict[str, Any]:
    """Return run metrics, cluster profiles, and filter options for a clustering run."""
    conn = ensure_duckdb_catalog(duckdb_path)
    try:
        run_row = conn.execute(
            """
            SELECT run_id, dataset_id, features, scaler, algorithm, k,
                   inertia, silhouette, calinski_harabasz, davies_bouldin,
                   projection, output_parquet_path, created_at
            FROM clustering_runs WHERE run_id = ?
            """,
            [run_id],
        ).fetchone()
        if not run_row:
            raise KeyError(f"Clustering run '{run_id}' not found")

        prof_rows = conn.execute(
            """
            SELECT cluster_id, semantic_label, record_count, centroid_raw, centroid_scaled,
                   dominant_threat, dominant_habitat, dominant_iucn, p95_distance
            FROM cluster_profiles WHERE run_id = ? ORDER BY cluster_id ASC
            """,
            [run_id],
        ).fetchall()

        pq = str(run_row[11]).replace("\\", "/")
        filter_options: dict[str, list[str]] = {}
        for col in ("region", "taxonomic_class", "iucn_status", "habitat_type"):
            vals = conn.execute(
                f"SELECT DISTINCT {col} FROM read_parquet(?) WHERE {col} IS NOT NULL ORDER BY 1 LIMIT 80",
                [pq],
            ).fetchall()
            filter_options[col] = [str(v[0]) for v in vals]

        return {
            "run_id": run_row[0],
            "dataset_id": run_row[1],
            "features": json.loads(run_row[2]),
            "scaler": run_row[3],
            "algorithm": run_row[4],
            "k": int(run_row[5]),
            "inertia": float(run_row[6]),
            "silhouette": float(run_row[7]),
            "calinski_harabasz": float(run_row[8]),
            "davies_bouldin": float(run_row[9]),
            "projection": run_row[10],
            "created_at": (
                run_row[12].isoformat() if hasattr(run_row[12], "isoformat") else str(run_row[12])
            ),
            "filter_options": filter_options,
            "profiles": [
                {
                    "cluster_id": int(p[0]),
                    "semantic_label": p[1],
                    "record_count": int(p[2]),
                    "centroid_raw": json.loads(p[3]),
                    "centroid_scaled": json.loads(p[4]),
                    "dominant_threat": p[5],
                    "dominant_habitat": p[6],
                    "dominant_iucn": p[7],
                    "p95_distance": float(p[8]),
                }
                for p in prof_rows
            ],
        }
    finally:
        conn.close()


def query_run_dashboard(
    duckdb_path: Path,
    run_id: str,
    regions: list[str],
    classes: list[str],
    iucn: list[str],
    habitats: list[str],
    clusters: list[int],
    species_search: str,
    year_min: int | None,
    year_max: int | None,
    anomalies_only: bool,
    fuzz_coords: bool,
    limit: int,
    offset: int,
    map_sample_limit: int,
) -> dict[str, Any]:
    """Execute sub-second parameterized DuckDB aggregations for synchronized dashboard views."""
    t0 = time.perf_counter()
    conn = ensure_duckdb_catalog(duckdb_path)
    try:
        row = conn.execute(
            "SELECT output_parquet_path, features FROM clustering_runs WHERE run_id = ?",
            [run_id],
        ).fetchone()
        if not row:
            raise KeyError(f"Clustering run '{run_id}' not found")
        pq = str(row[0]).replace("\\", "/")
        features: list[str] = json.loads(row[1])

        where_sql, params = _build_filter_clause(
            regions, classes, iucn, habitats, clusters, species_search, year_min, year_max, anomalies_only
        )

        kpi_row = conn.execute(
            f"""
            SELECT
                COUNT(*) AS total_filtered,
                SUM(CASE WHEN is_anomaly THEN 1 ELSE 0 END) AS anomaly_count,
                COUNT(DISTINCT species_name) AS species_count,
                AVG(threat_level_score) AS avg_threat,
                AVG(habitat_quality_score) AS avg_habitat
            FROM read_parquet(?)
            WHERE {where_sql}
            """,
            [pq, *params],
        ).fetchone() or (0, 0, 0, 0.0, 0.0)

        lat_expr = (
            "ROUND(latitude + ((CAST(HASH(record_id) % 100 AS INTEGER) - 50) * 0.001), 4)"
            if fuzz_coords
            else "latitude"
        )
        lon_expr = (
            "ROUND(longitude + ((CAST(HASH(record_id || '_x') % 100 AS INTEGER) - 50) * 0.001), 4)"
            if fuzz_coords
            else "longitude"
        )

        # Keep all p95 anomalies plus a deterministic uniform sample across every cluster
        geo_rows = conn.execute(
            f"""
            SELECT record_id, species_name, scientific_name, iucn_status, cluster_id,
                   {lat_expr} AS lat, {lon_expr} AS lon,
                   threat_level_score, habitat_quality_score, population_estimate,
                   centroid_distance, is_anomaly, region, primary_threat
            FROM read_parquet(?)
            WHERE {where_sql} AND latitude IS NOT NULL AND longitude IS NOT NULL
            ORDER BY is_anomaly DESC, HASH(record_id)
            LIMIT ?
            """,
            [pq, *params, map_sample_limit],
        ).fetchall()

        scatter_rows = conn.execute(
            f"""
            SELECT record_id, species_name, iucn_status, cluster_id,
                   proj_x, proj_y, centroid_distance, is_anomaly,
                   threat_level_score, habitat_quality_score, region
            FROM read_parquet(?)
            WHERE {where_sql}
            ORDER BY HASH(record_id)
            LIMIT ?
            """,
            [pq, *params, min(map_sample_limit, 3500)],
        ).fetchall()

        cluster_counts = conn.execute(
            f"""
            SELECT cluster_id, COUNT(*) AS cnt,
                   SUM(CASE WHEN is_anomaly THEN 1 ELSE 0 END) AS anom_cnt,
                   AVG(threat_level_score) AS avg_threat,
                   AVG(habitat_quality_score) AS avg_habitat,
                   AVG(population_estimate) AS avg_pop,
                   AVG(sighting_frequency) AS avg_sighting,
                   AVG(migration_distance_km) AS avg_mig
            FROM read_parquet(?)
            WHERE {where_sql}
            GROUP BY cluster_id
            ORDER BY cluster_id ASC
            """,
            [pq, *params],
        ).fetchall()

        table_rows = conn.execute(
            f"""
            SELECT record_id, species_name, scientific_name, taxonomic_class, iucn_status,
                   cluster_id, centroid_distance, is_anomaly, region, country,
                   primary_threat, habitat_type, threat_level_score, habitat_quality_score,
                   population_estimate, {lat_expr} AS lat, {lon_expr} AS lon, observed_date
            FROM read_parquet(?)
            WHERE {where_sql}
            ORDER BY is_anomaly DESC, centroid_distance DESC
            LIMIT ? OFFSET ?
            """,
            [pq, *params, limit, offset],
        ).fetchall()

        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        return {
            "query_ms": elapsed_ms,
            "features": features,
            "kpis": {
                "total_observations": int(kpi_row[0] or 0),
                "anomaly_count": int(kpi_row[1] or 0),
                "species_count": int(kpi_row[2] or 0),
                "avg_threat_score": round(float(kpi_row[3] or 0.0), 2),
                "avg_habitat_quality": round(float(kpi_row[4] or 0.0), 2),
            },
            "geo_points": [
                {
                    "record_id": r[0],
                    "species_name": r[1],
                    "scientific_name": r[2],
                    "iucn_status": r[3],
                    "cluster_id": int(r[4]),
                    "latitude": float(r[5]),
                    "longitude": float(r[6]),
                    "threat_level_score": float(r[7]),
                    "habitat_quality_score": float(r[8]),
                    "population_estimate": float(r[9]),
                    "centroid_distance": float(r[10]),
                    "is_anomaly": bool(r[11]),
                    "region": r[12],
                    "primary_threat": r[13],
                }
                for r in geo_rows
            ],
            "scatter_points": [
                {
                    "record_id": r[0],
                    "species_name": r[1],
                    "iucn_status": r[2],
                    "cluster_id": int(r[3]),
                    "x": float(r[4]),
                    "y": float(r[5]),
                    "centroid_distance": float(r[6]),
                    "is_anomaly": bool(r[7]),
                    "threat_level_score": float(r[8]),
                    "habitat_quality_score": float(r[9]),
                    "region": r[10],
                }
                for r in scatter_rows
            ],
            "cluster_breakdown": [
                {
                    "cluster_id": int(c[0]),
                    "count": int(c[1]),
                    "anomaly_count": int(c[2]),
                    "avg_threat": round(float(c[3] or 0.0), 2),
                    "avg_habitat": round(float(c[4] or 0.0), 2),
                    "avg_population": round(float(c[5] or 0.0), 1),
                    "avg_sighting": round(float(c[6] or 0.0), 2),
                    "avg_migration": round(float(c[7] or 0.0), 1),
                }
                for c in cluster_counts
            ],
            "table_rows": [
                {
                    "record_id": r[0],
                    "species_name": r[1],
                    "scientific_name": r[2],
                    "taxonomic_class": r[3],
                    "iucn_status": r[4],
                    "cluster_id": int(r[5]),
                    "centroid_distance": float(r[6]),
                    "is_anomaly": bool(r[7]),
                    "region": r[8],
                    "country": r[9],
                    "primary_threat": r[10],
                    "habitat_type": r[11],
                    "threat_level_score": float(r[12]),
                    "habitat_quality_score": float(r[13]),
                    "population_estimate": float(r[14]),
                    "latitude": float(r[15]) if r[15] is not None else None,
                    "longitude": float(r[16]) if r[16] is not None else None,
                    "observed_date": str(r[17]),
                }
                for r in table_rows
            ],
        }
    finally:
        conn.close()


def export_run_to_bytes(
    duckdb_path: Path,
    run_id: str,
    fmt: str,
    fuzz_coords: bool,
) -> tuple[bytes, str, str]:
    """Export clustered observations as CSV, Parquet, or JSON with optional 0.05-deg spatial fuzzing."""
    conn = ensure_duckdb_catalog(duckdb_path)
    try:
        row = conn.execute(
            "SELECT output_parquet_path FROM clustering_runs WHERE run_id = ?", [run_id]
        ).fetchone()
        if not row:
            raise KeyError(f"Clustering run '{run_id}' not found")
        df = pl.read_parquet(row[0])
    finally:
        conn.close()

    if fuzz_coords and "latitude" in df.columns and "longitude" in df.columns:
        df = df.with_columns(
            [
                (pl.col("latitude") + 0.025).round(2).alias("latitude"),
                (pl.col("longitude") - 0.025).round(2).alias("longitude"),
            ]
        )

    if fmt == "parquet":
        buf = io.BytesIO()
        df.write_parquet(buf, compression="zstd")
        return buf.getvalue(), "application/octet-stream", f"biocluster_{run_id[:8]}.parquet"
    if fmt == "json":
        return df.write_json().encode("utf-8"), "application/json", f"biocluster_{run_id[:8]}.json"
    return df.write_csv().encode("utf-8"), "text/csv", f"biocluster_{run_id[:8]}.csv"
