"""Unit and integration tests for BioCluster Polars/DuckDB/K-Means pipeline and FastAPI routes."""

from __future__ import annotations

import asyncio
from pathlib import Path

import httpx
import polars as pl
import pytest
from backend.app.core.config import get_settings
from backend.app.main import app
from execution.clustering_engine import DEFAULT_FEATURES, run_final_clustering, stream_k_sweep
from execution.ingest_pipeline import ingest_dataset


def _sample_wildlife_csv(path: Path, n: int = 80, include_invalid: bool = True) -> Path:
    """Write realistic wildlife records (plus optional malformed rows) for deterministic tests."""
    rows: list[dict[str, object]] = []
    species_pool = [
        ("Bengal Tiger", "Panthera tigris", "Mammalia", "EN", "Tropical Moist Forest", "Poaching", "Nomadic", "South Asia", "India", 11.68, 76.13),
        ("Strawberry Poison Dart Frog", "Oophaga pumilio", "Amphibia", "LC", "Tropical Rainforest", "Fragmentation", "Resident", "Costa Rica", "Costa Rica", 10.43, -84.01),
        ("Scarlet Macaw", "Ara macao", "Aves", "LC", "Tropical Rainforest", "Pet Trade", "Seasonal", "Amazonia", "Brazil", -3.46, -62.21),
        ("Black Rhinoceros", "Diceros bicornis", "Mammalia", "CR", "Savanna Shrubland", "Poaching", "Resident", "East Africa", "Kenya", -2.65, 37.26),
    ]
    for i in range(n):
        sp = species_pool[i % len(species_pool)]
        cluster_bias = i % 4
        rows.append(
            {
                "record_id": f"TEST-{i+1}",
                "species_name": sp[0],
                "scientific_name": sp[1],
                "taxonomic_class": sp[2],
                "iucn_status": sp[3],
                "population_estimate": 500.0 + cluster_bias * 9000.0 + (i % 7) * 150.0,
                "sighting_frequency": 2.0 + cluster_bias * 11.0 + (i % 5) * 0.8,
                "habitat_type": sp[4],
                "habitat_quality_score": min(98.0, 35.0 + cluster_bias * 16.0 + (i % 4)),
                "threat_level_score": min(9.8, 8.8 - cluster_bias * 1.9 + (i % 3) * 0.2),
                "primary_threat": sp[5],
                "migration_pattern": sp[6],
                "migration_distance_km": 15.0 + cluster_bias * 240.0 + (i % 6) * 12.0,
                "region": sp[7],
                "country": sp[8],
                "latitude": sp[9] + (i % 5) * 0.05,
                "longitude": sp[10] + (i % 5) * 0.05,
                "observed_date": f"2024-0{(i % 9) + 1}-15",
            }
        )
    if include_invalid:
        rows.append(
            {
                "record_id": "BAD-LAT",
                "species_name": "Invalid Record",
                "scientific_name": "Bad sp.",
                "taxonomic_class": "Mammalia",
                "iucn_status": "EN",
                "population_estimate": 100.0,
                "sighting_frequency": 2.0,
                "habitat_type": "Forest",
                "habitat_quality_score": 150.0,  # Invalid > 100
                "threat_level_score": 5.0,
                "primary_threat": "None",
                "migration_pattern": "Resident",
                "migration_distance_km": 10.0,
                "region": "Nowhere",
                "country": "XX",
                "latitude": 120.0,  # Invalid > 90
                "longitude": 10.0,
                "observed_date": "2024-01-01",
            }
        )
    pl.DataFrame(rows).write_csv(path)
    return path


def test_ingest_quarantine_and_clustering_pipeline(tmp_path: Path) -> None:
    csv_path = _sample_wildlife_csv(tmp_path / "sample.csv", n=80, include_invalid=True)
    lake_dir = tmp_path / "lake"
    duckdb_path = tmp_path / "warehouse" / "test.duckdb"
    quarantine_dir = tmp_path / "quarantine"
    models_dir = tmp_path / "models"

    meta = ingest_dataset(
        source_path=csv_path,
        dataset_name="Test Wildlife Dataset",
        source_type="test_csv",
        lake_dir=lake_dir,
        duckdb_path=duckdb_path,
        quarantine_dir=quarantine_dir,
    )
    assert meta["row_count"] == 80
    assert meta["quarantined_count"] == 1
    assert Path(meta["parquet_path"]).exists()
    assert Path(meta["quarantine_path"]).exists()

    sweep_events = list(
        stream_k_sweep(
            parquet_path=Path(meta["parquet_path"]),
            features=DEFAULT_FEATURES,
            scaler_name="robust",
            k_min=2,
            k_max=6,
        )
    )
    steps = [e for e in sweep_events if e["event"] == "step"]
    complete = [e for e in sweep_events if e["event"] == "complete"]
    assert len(steps) == 5
    assert len(complete) == 1
    assert 2 <= complete[0]["recommended_k"] <= 6

    run = run_final_clustering(
        dataset_id=meta["dataset_id"],
        duckdb_path=duckdb_path,
        models_dir=models_dir,
        lake_dir=lake_dir,
        features=DEFAULT_FEATURES,
        scaler_name="robust",
        k=4,
        projection="pca",
    )
    assert run["k"] == 4
    assert len(run["profiles"]) == 4
    assert (models_dir / f"{run['run_id']}.joblib").exists()


def test_fastapi_end_to_end_lifecycle(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("PARQUET_LAKE_DIR", str(tmp_path / "lake"))
    monkeypatch.setenv("DUCKDB_PATH", str(tmp_path / "warehouse" / "api.duckdb"))
    monkeypatch.setenv("MODEL_ARTIFACTS_DIR", str(tmp_path / "models"))
    get_settings.cache_clear()

    csv_path = _sample_wildlife_csv(tmp_path / "upload.csv", n=60, include_invalid=False)

    async def _run_api_checks() -> None:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            health = await client.get("/api/v1/health")
            assert health.status_code == 200
            assert health.json()["status"] == "ok"

            csv_bytes = csv_path.read_bytes()
            up = await client.post(
                "/api/v1/datasets/upload",
                files={"file": ("upload.csv", csv_bytes, "text/csv")},
                data={"dataset_name": "API Test Wildlife"},
            )
            assert up.status_code == 200
            ds_id = up.json()["dataset_id"]

            prof = await client.get(f"/api/v1/datasets/{ds_id}/profile")
            assert prof.status_code == 200
            assert prof.json()["row_count"] == 60

            sweep = await client.post(
                "/api/v1/clustering/sweep",
                json={
                    "dataset_id": ds_id,
                    "features": DEFAULT_FEATURES,
                    "scaler": "robust",
                    "k_min": 2,
                    "k_max": 5,
                },
            )
            assert sweep.status_code == 200
            assert '"event": "complete"' in sweep.text or "recommended_k" in sweep.text

            run_resp = await client.post(
                "/api/v1/clustering/runs",
                json={
                    "dataset_id": ds_id,
                    "features": DEFAULT_FEATURES,
                    "scaler": "robust",
                    "k": 4,
                    "projection": "pca",
                },
            )
            assert run_resp.status_code == 200
            run_id = run_resp.json()["run_id"]

            q_resp = await client.post(
                f"/api/v1/clustering/runs/{run_id}/query",
                json={"clusters": [0, 1], "fuzz_coords": True, "limit": 20},
            )
            assert q_resp.status_code == 200
            q_data = q_resp.json()
            assert q_data["kpis"]["total_observations"] > 0
            assert len(q_data["geo_points"]) > 0

            exp = await client.get(f"/api/v1/clustering/runs/{run_id}/export?fmt=csv&fuzz_coords=true")
            assert exp.status_code == 200
            assert "species_name" in exp.text

            exp_pq = await client.get(f"/api/v1/clustering/runs/{run_id}/export?fmt=parquet")
            assert exp_pq.status_code == 200
            assert exp_pq.content[:4] == b"PAR1"

            exp_json = await client.get(f"/api/v1/clustering/runs/{run_id}/export?fmt=json")
            assert exp_json.status_code == 200
            assert len(exp_json.json()) == 60

            missing = await client.get("/api/v1/clustering/runs/missing-id/summary")
            assert missing.status_code == 404

            class _FakeGroqResp:
                def raise_for_status(self) -> None:
                    return None

                def json(self) -> dict[str, object]:
                    return {
                        "model": "openai/gpt-oss-120b",
                        "choices": [{"message": {"content": "Cluster 0 brief"}}],
                    }

            monkeypatch.setenv("GROQ_API_KEY", "test-key")
            get_settings.cache_clear()
            monkeypatch.setattr("backend.app.services.groq_svc.httpx.post", lambda *_a, **_kw: _FakeGroqResp())
            brief_resp = await client.post(
                f"/api/v1/clustering/runs/{run_id}/brief",
                json={"cluster_id": 0},
            )
            assert brief_resp.status_code == 200
            assert brief_resp.json()["brief"] == "Cluster 0 brief"

    asyncio.run(_run_api_checks())
    get_settings.cache_clear()
