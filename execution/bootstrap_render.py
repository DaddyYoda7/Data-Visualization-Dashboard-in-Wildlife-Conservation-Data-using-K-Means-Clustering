"""Idempotent bootstrap script for Render builds: ensures GBIF dataset & k=5 run exist."""

from __future__ import annotations

from pathlib import Path

from execution.clustering_engine import DEFAULT_FEATURES, run_final_clustering
from execution.fetch_gbif_wildlife import enrich_gbif_records, fetch_gbif_records
from execution.ingest_pipeline import ingest_dataset
from execution.schema import ensure_duckdb_catalog


def main() -> None:
    """Populate DuckDB with real GBIF wildlife data and k=5 run if empty."""
    root = Path(__file__).resolve().parent.parent
    duckdb_path = root / "data" / "warehouse" / "wildlife.duckdb"
    lake_dir = root / "data" / "lake"
    models_dir = root / "data" / "models"

    conn = ensure_duckdb_catalog(duckdb_path)
    try:
        ds_count = int((conn.execute("SELECT COUNT(*) FROM datasets").fetchone() or (0,))[0])
        run_count = int(
            (conn.execute("SELECT COUNT(*) FROM clustering_runs").fetchone() or (0,))[0]
        )
    finally:
        conn.close()

    if ds_count == 0:
        raw_records = fetch_gbif_records(
            cache_dir=root / ".tmp" / "gbif_raw",
            records_per_species=120,
            refresh=False,
        )
        df = enrich_gbif_records(raw_records)
        csv_out = root / ".tmp" / "gbif_wildlife_observations.csv"
        csv_out.parent.mkdir(parents=True, exist_ok=True)
        df.write_csv(csv_out)
        ingest_dataset(
            source_path=csv_out,
            dataset_name="GBIF Global Wildlife Conservation Observations",
            source_type="gbif_open_api",
            lake_dir=lake_dir,
            duckdb_path=duckdb_path,
            quarantine_dir=root / ".tmp" / "quarantine",
            dataset_id="gbif-wildlife-global",
        )

    if run_count == 0:
        run_final_clustering(
            dataset_id="gbif-wildlife-global",
            duckdb_path=duckdb_path,
            models_dir=models_dir,
            lake_dir=lake_dir,
            features=DEFAULT_FEATURES,
            scaler_name="robust",
            k=5,
            clip_outliers=True,
            projection="pca",
        )


if __name__ == "__main__":
    main()
