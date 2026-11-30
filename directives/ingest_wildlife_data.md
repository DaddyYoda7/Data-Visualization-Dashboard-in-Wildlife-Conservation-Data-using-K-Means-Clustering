# Directive: Ingest Real Wildlife Conservation Data (`GBIF` + Custom CSV/Parquet)

## Goal
Acquire real, verifiable wildlife observation records from the open **GBIF Occurrence API** (`https://api.gbif.org/v1`) or user-uploaded CSV/Parquet files, validate schemas via **Pandera + Polars**, quarantine malformed rows, and persist ZSTD-compressed Apache Parquet files registered in **DuckDB** (`./data/warehouse/wildlife.duckdb`).

## Inputs
- **Primary Open Source (Zero API Key):** GBIF `/v1/occurrence/search` and `/v1/species/{taxonKey}/iucnRedListCategory` across 20 conservation-priority species and tropical/global biodiversity regions.
- **Custom Upload:** `.csv`, `.parquet`, or `.jsonl` up to `MAX_UPLOAD_MB` (default `500 MB`) with optional `column_mapping`.

## Execution Tools
1. `execution/fetch_gbif_wildlife.py` — Fetches paginated real occurrences from GBIF, caches raw JSON in `.tmp/gbif_raw/`, computes empirical spatial-ecological features (`sighting_frequency`, `population_estimate`, `habitat_quality_score`, `threat_level_score`, `migration_distance_km`) without synthetic placeholder text, and invokes `ingest_pipeline.py`.
2. `execution/ingest_pipeline.py` — Runs Polars lazy scan, Pandera schema validation, writes quarantine reports to `.tmp/`, writes ZSTD Parquet to `PARQUET_LAKE_DIR/<dataset_id>/observations.parquet`, and registers metadata in DuckDB `datasets`.

## Edge Cases & Self-Annealing Notes
- GBIF rate-limits or transient 503s: retry with exponential backoff (up to 3 attempts) and cache per-species pages in `.tmp/gbif_raw/` so interrupted runs resume cleanly.
- Missing `decimalLatitude` / `decimalLongitude` or out-of-bounds coordinates: quarantined with explicit reason codes rather than silently dropped.
- Missing `iucnRedListCategory` in occurrence payloads: query `/v1/species/{speciesKey}/iucnRedListCategory` once per unique `speciesKey` and cache in memory.
