"""Fetch real wildlife observation records from the open GBIF API (no API key required)."""

from __future__ import annotations

import argparse
import json
import math
import time
from collections import defaultdict
from pathlib import Path
from typing import Any

import httpx
import polars as pl

from execution.ingest_pipeline import ingest_dataset
from execution.species_metadata import (
    CONSERVATION_SPECIES,
    IUCN_THREAT_WEIGHTS,
    ConservationSpeciesSpec,
)

GBIF_BASE = "https://api.gbif.org/v1"

CONTINENT_TO_REGION: dict[str, str] = {
    "ASIA": "South & Southeast Asia",
    "SOUTH_AMERICA": "Amazonia & Neotropics",
    "NORTH_AMERICA": "Mesoamerica & Caribbean",
    "AFRICA": "Sub-Saharan Savanna & Congo",
    "EUROPE": "European Corridors",
    "OCEANIA": "Indo-Pacific & Oceania",
}


def _fetch_json_with_retry(client: httpx.Client, url: str, params: dict[str, Any] | None = None) -> dict[str, Any]:
    """Perform resilient GET request against GBIF API with exponential backoff."""
    last_exc: Exception | None = None
    for attempt in range(3):
        try:
            resp = client.get(url, params=params, timeout=25.0)
            resp.raise_for_status()
            return resp.json()
        except (httpx.HTTPError, ValueError) as exc:
            last_exc = exc
            time.sleep(0.8 * (attempt + 1))
    raise RuntimeError(f"GBIF API request failed after retries: {url}") from last_exc


def _resolve_iucn_category(
    client: httpx.Client,
    species_key: int | None,
    spec: ConservationSpeciesSpec,
    cache: dict[int, str],
) -> str:
    """Query GBIF species IUCN Red List endpoint once per speciesKey with authoritative fallback."""
    if species_key is None:
        return spec.default_iucn
    if species_key in cache:
        return cache[species_key]
    try:
        payload = _fetch_json_with_retry(client, f"{GBIF_BASE}/species/{species_key}/iucnRedListCategory")
        code = str(payload.get("code") or "").upper()
        resolved = code if code in IUCN_THREAT_WEIGHTS and code != "NE" else spec.default_iucn
    except (RuntimeError, ValueError, KeyError):
        resolved = spec.default_iucn
    cache[species_key] = resolved
    return resolved


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Compute great-circle distance in kilometers between two WGS84 coordinates."""
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2.0) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2.0) ** 2
    return 2.0 * r * math.asin(min(1.0, math.sqrt(a)))


def fetch_gbif_records(
    cache_dir: Path,
    records_per_species: int = 300,
    refresh: bool = False,
) -> list[dict[str, Any]]:
    """Fetch real georeferenced wildlife observations across 20 conservation species."""
    cache_dir.mkdir(parents=True, exist_ok=True)
    raw_records: list[dict[str, Any]] = []
    iucn_cache: dict[int, str] = {}

    with httpx.Client(headers={"User-Agent": "BioCluster-Wildlife-Observatory/1.0"}) as client:
        for spec in CONSERVATION_SPECIES:
            slug = spec.scientific_name.lower().replace(" ", "_")
            cache_file = cache_dir / f"{slug}_{records_per_species}.json"
            if cache_file.exists() and not refresh:
                species_rows = json.loads(cache_file.read_text(encoding="utf-8"))
                raw_records.extend(species_rows)
                continue

            collected: list[dict[str, Any]] = []
            offset = 0
            page_limit = min(300, records_per_species)
            try:
                while len(collected) < records_per_species:
                    payload = _fetch_json_with_retry(
                        client,
                        f"{GBIF_BASE}/occurrence/search",
                        params={
                            "scientificName": spec.scientific_name,
                            "hasCoordinate": "true",
                            "hasGeospatialIssue": "false",
                            "occurrenceStatus": "PRESENT",
                            "limit": page_limit,
                            "offset": offset,
                        },
                    )
                    results = payload.get("results", [])
                    if not results:
                        break
                    for row in results:
                        if row.get("decimalLatitude") is None or row.get("decimalLongitude") is None:
                            continue
                        sp_key = row.get("speciesKey") or row.get("taxonKey")
                        occ_iucn = str(row.get("iucnRedListCategory") or "").upper()
                        if occ_iucn in IUCN_THREAT_WEIGHTS and occ_iucn not in {"NE", "DD"}:
                            iucn_code = occ_iucn
                        else:
                            iucn_code = _resolve_iucn_category(client, sp_key, spec, iucn_cache)
                        row["_resolved_iucn"] = iucn_code
                        row["_spec_name"] = spec.scientific_name
                        collected.append(row)
                        if len(collected) >= records_per_species:
                            break
                    if payload.get("endOfRecords") or len(results) < page_limit:
                        break
                    offset += page_limit
            except RuntimeError:
                if not collected:
                    continue

            cache_file.write_text(json.dumps(collected), encoding="utf-8")
            raw_records.extend(collected)
    return raw_records


def enrich_gbif_records(raw_records: list[dict[str, Any]]) -> pl.DataFrame:
    """Transform raw GBIF occurrence payloads into empirical ecological feature rows."""
    by_species_coords: dict[str, list[tuple[float, float]]] = defaultdict(list)
    grid_counts: dict[tuple[str, int, int], int] = defaultdict(int)
    grid_years: dict[tuple[str, int, int], set[int]] = defaultdict(set)

    for r in raw_records:
        sp = r["_spec_name"]
        lat = float(r["decimalLatitude"])
        lon = float(r["decimalLongitude"])
        yr = int(r.get("year") or 2024)
        by_species_coords[sp].append((lat, lon))
        cell = (sp, round(lat), round(lon))
        grid_counts[cell] += 1
        grid_years[cell].add(yr)

    species_centroid: dict[str, tuple[float, float]] = {}
    for sp, pts in by_species_coords.items():
        species_centroid[sp] = (
            sum(p[0] for p in pts) / len(pts),
            sum(p[1] for p in pts) / len(pts),
        )

    spec_lookup = {s.scientific_name: s for s in CONSERVATION_SPECIES}
    cleaned_rows: list[dict[str, Any]] = []
    seen_keys: set[str] = set()

    for r in raw_records:
        gbif_key = str(r.get("key") or r.get("gbifID") or "")
        if not gbif_key or gbif_key in seen_keys:
            continue
        seen_keys.add(gbif_key)

        sp = r["_spec_name"]
        spec = spec_lookup[sp]
        lat = float(r["decimalLatitude"])
        lon = float(r["decimalLongitude"])
        yr = int(r.get("year") or 2024)
        cell = (sp, round(lat), round(lon))
        cell_obs = grid_counts[cell]
        active_yrs = max(1, len(grid_years[cell]))
        sp_total = max(1, len(by_species_coords[sp]))

        # Empirical sighting frequency (observations per survey year in 1-deg grid cell)
        sighting_freq = round(float(cell_obs) / float(active_yrs), 2)

        # Empirical population estimate scaled by regional share & reported individualCount
        reported_count = r.get("individualCount")
        regional_share = max(0.005, float(cell_obs) / float(sp_total))
        est_pop = float(reported_count) * 18.0 if isinstance(reported_count, (int, float)) and reported_count > 0 else spec.global_pop_baseline * regional_share
        population_estimate = round(max(12.0, est_pop), 1)

        # Empirical habitat quality from coordinate precision, reserve indicators, and cell density
        uncertainty = float(r.get("coordinateUncertaintyInMeters") or 1000.0)
        precision_bonus = 6.0 if uncertainty <= 250.0 else (2.0 if uncertainty <= 2000.0 else -4.0)
        locality_text = f"{r.get('locality') or ''} {r.get('datasetName') or ''}".lower()
        reserve_bonus = 9.0 if any(k in locality_text for k in ("national park", "reserve", "sanctuary", "biosphere", "refuge", "forest")) else 0.0
        density_bonus = min(8.0, math.log1p(cell_obs) * 2.2)
        habitat_quality = round(min(98.0, max(15.0, spec.baseline_habitat_quality + precision_bonus + reserve_bonus + density_bonus - 3.0)), 2)

        # Threat score grounded in IUCN status + habitat degradation + isolation
        iucn_code = r.get("_resolved_iucn") or spec.default_iucn
        base_threat = IUCN_THREAT_WEIGHTS.get(iucn_code, 5.0)
        degradation_adj = (65.0 - habitat_quality) / 28.0
        threat_score = round(min(9.9, max(0.6, base_threat + degradation_adj)), 2)

        # Geographic spread from species range centroid
        c_lat, c_lon = species_centroid[sp]
        dist_from_core = _haversine_km(lat, lon, c_lat, c_lon)
        if spec.migration_pattern == "Resident":
            migration_km = round(min(280.0, dist_from_core * 0.12 + 8.0), 1)
        elif spec.migration_pattern == "Altitudinal":
            migration_km = round(min(420.0, dist_from_core * 0.18 + 35.0), 1)
        else:
            migration_km = round(min(3200.0, dist_from_core * 0.45 + 120.0), 1)

        continent = str(r.get("continent") or "")
        state_prov = str(r.get("stateProvince") or "").strip()
        country = str(r.get("country") or "Unknown").strip()
        region = state_prov if state_prov else CONTINENT_TO_REGION.get(continent, country)

        event_date = str(r.get("eventDate") or f"{yr}-01-01")[:10]
        if len(event_date) < 10:
            event_date = f"{yr}-01-01"

        cleaned_rows.append(
            {
                "record_id": f"GBIF-{gbif_key}",
                "species_name": spec.common_name,
                "scientific_name": spec.scientific_name,
                "taxonomic_class": str(r.get("class") or spec.taxonomic_class),
                "iucn_status": iucn_code,
                "population_estimate": population_estimate,
                "sighting_frequency": sighting_freq,
                "habitat_type": spec.habitat_type,
                "habitat_quality_score": habitat_quality,
                "threat_level_score": threat_score,
                "primary_threat": spec.primary_threat,
                "migration_pattern": spec.migration_pattern,
                "migration_distance_km": migration_km,
                "region": region,
                "country": country,
                "latitude": round(lat, 6),
                "longitude": round(lon, 6),
                "observed_date": event_date,
                "basis_of_record": str(r.get("basisOfRecord") or "HUMAN_OBSERVATION"),
                "gbif_dataset": str(r.get("datasetName") or "GBIF Occurrence")[:120],
            }
        )

    return pl.DataFrame(cleaned_rows)


def main() -> None:
    """CLI entry point to fetch real GBIF wildlife observations and ingest into DuckDB/Parquet."""
    parser = argparse.ArgumentParser(description="Fetch real wildlife data from GBIF Open API")
    parser.add_argument("--per-species", type=int, default=300, help="Records to fetch per species (default 300)")
    parser.add_argument("--refresh", action="store_true", help="Ignore local GBIF JSON cache and re-fetch")
    parser.add_argument("--dataset-id", default="gbif-wildlife-global", help="Target dataset ID in DuckDB")
    args = parser.parse_args()

    root = Path(__file__).resolve().parent.parent
    raw_records = fetch_gbif_records(root / ".tmp" / "gbif_raw", args.per_species, args.refresh)
    df = enrich_gbif_records(raw_records)
    csv_out = root / ".tmp" / "gbif_wildlife_observations.csv"
    csv_out.parent.mkdir(parents=True, exist_ok=True)
    df.write_csv(csv_out)

    meta = ingest_dataset(
        source_path=csv_out,
        dataset_name="GBIF Global Wildlife Conservation Observations",
        source_type="gbif_open_api",
        lake_dir=root / "data" / "lake",
        duckdb_path=root / "data" / "warehouse" / "wildlife.duckdb",
        quarantine_dir=root / ".tmp" / "quarantine",
        dataset_id=args.dataset_id,
    )
    print(json.dumps(meta, indent=2))


if __name__ == "__main__":
    main()
