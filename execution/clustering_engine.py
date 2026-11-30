"""Vectorized K-Means / MiniBatchKMeans engine, k-sweep evaluation, UMAP/PCA, and anomaly flagging."""

from __future__ import annotations

import uuid
from collections.abc import Iterator
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import polars as pl
from kneed import KneeLocator
from sklearn.cluster import KMeans, MiniBatchKMeans
from sklearn.decomposition import PCA
from sklearn.metrics import (
    calinski_harabasz_score,
    davies_bouldin_score,
    silhouette_score,
)
from sklearn.preprocessing import (
    MinMaxScaler,
    QuantileTransformer,
    RobustScaler,
    StandardScaler,
)

from execution.schema import ensure_duckdb_catalog, serialize_json

SCALERS: dict[str, Any] = {
    "robust": RobustScaler,
    "standard": StandardScaler,
    "minmax": MinMaxScaler,
    "quantile": lambda: QuantileTransformer(output_distribution="normal", random_state=42),
}

DEFAULT_FEATURES: list[str] = [
    "population_estimate",
    "sighting_frequency",
    "habitat_quality_score",
    "threat_level_score",
    "migration_distance_km",
]


def build_feature_matrix(
    df: pl.DataFrame,
    features: list[str],
    clip_outliers: bool = True,
) -> tuple[np.ndarray, list[str]]:
    """Impute nulls with column median and optionally winsorize at [Q1-1.5*IQR, Q3+1.5*IQR]."""
    selected = [f for f in features if f in df.columns]
    if len(selected) < 2:
        raise ValueError("At least 2 valid numeric features are required for K-Means clustering.")

    exprs: list[pl.Expr] = []
    for col in selected:
        expr = pl.col(col).cast(pl.Float64).fill_null(pl.col(col).cast(pl.Float64).median())
        exprs.append(expr.fill_null(0.0).alias(col))
    mat = df.select(exprs).to_numpy().astype(np.float64)

    if clip_outliers and mat.shape[0] >= 10:
        q1 = np.percentile(mat, 25, axis=0)
        q3 = np.percentile(mat, 75, axis=0)
        iqr = np.maximum(q3 - q1, 1e-9)
        low = q1 - 1.5 * iqr
        high = q3 + 1.5 * iqr
        mat = np.clip(mat, low, high)

    return mat, selected


def _make_estimator(k: int, n_rows: int, algorithm: str = "auto") -> tuple[Any, str]:
    """Instantiate exact KMeans or scalable MiniBatchKMeans depending on row count."""
    use_minibatch = algorithm == "minibatch_kmeans" or (algorithm == "auto" and n_rows > 150_000)
    if use_minibatch:
        return (
            MiniBatchKMeans(n_clusters=k, init="k-means++", batch_size=4096, n_init="auto", max_iter=300, random_state=42),
            "minibatch_kmeans",
        )
    return (
        KMeans(n_clusters=k, init="k-means++", n_init="auto", max_iter=300, random_state=42),
        "kmeans",
    )


def _safe_silhouette(x_scaled: np.ndarray, labels: np.ndarray) -> float:
    """Compute exact or stratified-sampled Silhouette score (N <= 20,000 cap)."""
    unique_labels = np.unique(labels)
    if len(unique_labels) < 2:
        return 0.0
    n = x_scaled.shape[0]
    if n > 20_000:
        rng = np.random.default_rng(42)
        idx = rng.choice(n, size=20_000, replace=False)
        return float(silhouette_score(x_scaled[idx], labels[idx]))
    return float(silhouette_score(x_scaled, labels))


def stream_k_sweep(
    parquet_path: Path,
    features: list[str],
    scaler_name: str = "robust",
    k_min: int = 2,
    k_max: int = 12,
    clip_outliers: bool = True,
    algorithm: str = "auto",
) -> Iterator[dict[str, Any]]:
    """Yield per-k clustering metrics across [k_min, k_max] and finish with KneeLocator advice."""
    df = pl.read_parquet(parquet_path)
    x_raw, used_features = build_feature_matrix(df, features, clip_outliers=clip_outliers)
    scaler_cls = SCALERS.get(scaler_name, RobustScaler)
    scaler = scaler_cls()
    x_scaled = scaler.fit_transform(x_raw)

    k_values: list[int] = []
    inertias: list[float] = []
    silhouettes: list[float] = []

    for k in range(max(2, k_min), min(k_max, max(2, x_scaled.shape[0] - 1)) + 1):
        model, algo_used = _make_estimator(k, x_scaled.shape[0], algorithm)
        labels = model.fit_predict(x_scaled)
        inertia = float(model.inertia_)
        sil = _safe_silhouette(x_scaled, labels)
        ch = float(calinski_harabasz_score(x_scaled, labels)) if len(np.unique(labels)) > 1 else 0.0
        db = float(davies_bouldin_score(x_scaled, labels)) if len(np.unique(labels)) > 1 else 0.0

        k_values.append(k)
        inertias.append(inertia)
        silhouettes.append(sil)
        yield {
            "event": "step",
            "k": k,
            "algorithm": algo_used,
            "inertia": round(inertia, 2),
            "silhouette": round(sil, 4),
            "calinski_harabasz": round(ch, 2),
            "davies_bouldin": round(db, 4),
            "features": used_features,
        }

    recommended_k = k_values[int(np.argmax(silhouettes))] if silhouettes else k_min
    knee_k = recommended_k
    if len(k_values) >= 3:
        try:
            kl = KneeLocator(k_values, inertias, curve="convex", direction="decreasing")
            if kl.knee is not None:
                knee_k = int(kl.knee)
        except (ValueError, IndexError, ZeroDivisionError):
            knee_k = recommended_k

    # Blend knee detection with peak Silhouette when they are within 1 cluster
    best_sil_k = k_values[int(np.argmax(silhouettes))]
    final_rec = knee_k if abs(knee_k - best_sil_k) <= 1 else best_sil_k
    yield {
        "event": "complete",
        "recommended_k": final_rec,
        "elbow_knee_k": knee_k,
        "peak_silhouette_k": best_sil_k,
        "peak_silhouette": round(max(silhouettes), 4) if silhouettes else 0.0,
    }


def _assign_semantic_label(centroid_z: dict[str, float], cluster_id: int) -> str:
    """Assign an ecological conservation label from normalized centroid z-scores."""
    threat = centroid_z.get("threat_level_score", 0.0)
    habitat = centroid_z.get("habitat_quality_score", 0.0)
    pop = centroid_z.get("population_estimate", 0.0)
    mig = centroid_z.get("migration_distance_km", 0.0)

    if threat >= 0.65 and habitat <= -0.2:
        return "Critical Risk: High Threat & Degraded Habitat"
    if threat >= 0.5:
        return "Elevated Pressure: Active Threat Hotspot"
    if habitat >= 0.45 and pop >= 0.15:
        return "Canopy Stronghold: Intact Habitat & Stable Pop"
    if mig >= 0.6:
        return "Migratory Corridor: Wide-Range Transit"
    if pop <= -0.4:
        return "Sparse Vulnerable Niche: Low Density"
    return f"Balanced Ecological Stratum C{cluster_id}"


def _compute_projection(x_scaled: np.ndarray, method: str = "umap") -> np.ndarray:
    """Compute 2D projection coordinates using UMAP (or fast randomized PCA fallback)."""
    pca = PCA(n_components=min(2, x_scaled.shape[1]), svd_solver="randomized", random_state=42)
    pca_coords = pca.fit_transform(x_scaled)
    if method != "umap" or x_scaled.shape[0] < 30:
        return pca_coords
    try:
        from umap import UMAP

        n_pts = x_scaled.shape[0]
        if n_pts > 15_000:
            # Fit UMAP on deterministic sample then transform full array for speed
            rng = np.random.default_rng(42)
            idx = rng.choice(n_pts, size=15_000, replace=False)
            reducer = UMAP(n_components=2, n_neighbors=15, min_dist=0.12, random_state=42)
            reducer.fit(x_scaled[idx])
            return reducer.transform(x_scaled)
        reducer = UMAP(n_components=2, n_neighbors=15, min_dist=0.12, random_state=42)
        return reducer.fit_transform(x_scaled)
    except (ImportError, ValueError, RuntimeError):
        return pca_coords


def run_final_clustering(
    dataset_id: str,
    duckdb_path: Path,
    models_dir: Path,
    lake_dir: Path,
    features: list[str] | None = None,
    scaler_name: str = "robust",
    k: int = 5,
    clip_outliers: bool = True,
    projection: str = "umap",
    algorithm: str = "auto",
) -> dict[str, Any]:
    """Fit K-Means model, compute UMAP/PCA embeddings, flag p95 anomalies, and persist artifacts."""
    conn = ensure_duckdb_catalog(duckdb_path)
    try:
        row = conn.execute("SELECT parquet_path FROM datasets WHERE dataset_id = ?", [dataset_id]).fetchone()
        if not row:
            raise ValueError(f"Dataset '{dataset_id}' not found in DuckDB catalog.")
        parquet_path = Path(row[0])
    finally:
        conn.close()

    df = pl.read_parquet(parquet_path)
    feat_list = features or DEFAULT_FEATURES
    x_raw, used_features = build_feature_matrix(df, feat_list, clip_outliers=clip_outliers)
    scaler = SCALERS.get(scaler_name, RobustScaler)()
    x_scaled = scaler.fit_transform(x_raw)

    model, algo_used = _make_estimator(k, x_scaled.shape[0], algorithm)
    labels = model.fit_predict(x_scaled)
    centers = model.cluster_centers_
    distances = np.linalg.norm(x_scaled - centers[labels], axis=1)

    # Flag observations >= 95th percentile distance within each cluster
    is_anomaly = np.zeros(len(labels), dtype=bool)
    p95_by_cluster: dict[int, float] = {}
    for cid in range(k):
        mask = labels == cid
        if np.any(mask):
            thresh = float(np.percentile(distances[mask], 95))
            p95_by_cluster[cid] = thresh
            is_anomaly[mask] = distances[mask] >= thresh
        else:
            p95_by_cluster[cid] = 0.0

    proj_2d = _compute_projection(x_scaled, method=projection)
    sil = _safe_silhouette(x_scaled, labels)
    ch = float(calinski_harabasz_score(x_scaled, labels))
    db = float(davies_bouldin_score(x_scaled, labels))

    run_id = str(uuid.uuid4())
    run_lake_dir = lake_dir / dataset_id / "runs"
    run_lake_dir.mkdir(parents=True, exist_ok=True)
    out_parquet = run_lake_dir / f"{run_id}.parquet"

    enriched_df = df.with_columns(
        [
            pl.Series("cluster_id", labels.astype(np.int32)),
            pl.Series("centroid_distance", np.round(distances, 4)),
            pl.Series("is_anomaly", is_anomaly),
            pl.Series("proj_x", np.round(proj_2d[:, 0], 4)),
            pl.Series("proj_y", np.round(proj_2d[:, 1], 4)),
        ]
    )
    enriched_df.write_parquet(out_parquet, compression="zstd")

    models_dir.mkdir(parents=True, exist_ok=True)
    artifact_path = models_dir / f"{run_id}.joblib"
    joblib.dump({"scaler": scaler, "model": model, "features": used_features, "k": k}, artifact_path)

    # Compute cluster profiles & semantic labels
    global_mean = np.mean(x_scaled, axis=0)
    global_std = np.maximum(np.std(x_scaled, axis=0), 1e-9)
    profiles: list[dict[str, Any]] = []
    for cid in range(k):
        c_df = enriched_df.filter(pl.col("cluster_id") == cid)
        if c_df.height == 0:
            continue
        raw_means: dict[str, float] = {}
        for f in used_features:
            m = c_df[f].cast(pl.Float64).mean()
            raw_means[f] = round(float(m) if isinstance(m, (int, float)) else 0.0, 2)
        z_vec = (centers[cid] - global_mean) / global_std
        z_dict = {f: round(float(z_vec[idx]), 3) for idx, f in enumerate(used_features)}
        label = _assign_semantic_label(z_dict, cid)
        dom_threat = str(c_df.group_by("primary_threat").len().sort("len", descending=True)[0, "primary_threat"])
        dom_habitat = str(c_df.group_by("habitat_type").len().sort("len", descending=True)[0, "habitat_type"])
        dom_iucn = str(c_df.group_by("iucn_status").len().sort("len", descending=True)[0, "iucn_status"])
        profiles.append(
            {
                "cluster_id": cid,
                "semantic_label": label,
                "record_count": int(c_df.height),
                "centroid_raw": raw_means,
                "centroid_scaled": z_dict,
                "dominant_threat": dom_threat,
                "dominant_habitat": dom_habitat,
                "dominant_iucn": dom_iucn,
                "p95_distance": round(p95_by_cluster[cid], 4),
            }
        )

    now = datetime.now(UTC).replace(tzinfo=None)
    conn = ensure_duckdb_catalog(duckdb_path)
    try:
        conn.execute(
            """
            INSERT INTO clustering_runs
            (run_id, dataset_id, features, scaler, algorithm, k, inertia, silhouette,
             calinski_harabasz, davies_bouldin, projection, artifact_path, output_parquet_path, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                run_id,
                dataset_id,
                serialize_json(used_features),
                scaler_name,
                algo_used,
                int(k),
                float(model.inertia_),
                round(sil, 4),
                round(ch, 2),
                round(db, 4),
                projection,
                str(artifact_path),
                str(out_parquet),
                now,
            ],
        )
        for p in profiles:
            conn.execute(
                """
                INSERT INTO cluster_profiles
                (run_id, cluster_id, semantic_label, record_count, centroid_raw, centroid_scaled,
                 dominant_threat, dominant_habitat, dominant_iucn, p95_distance)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    run_id,
                    p["cluster_id"],
                    p["semantic_label"],
                    p["record_count"],
                    serialize_json(p["centroid_raw"]),
                    serialize_json(p["centroid_scaled"]),
                    p["dominant_threat"],
                    p["dominant_habitat"],
                    p["dominant_iucn"],
                    p["p95_distance"],
                ],
            )
    finally:
        conn.close()

    return {
        "run_id": run_id,
        "dataset_id": dataset_id,
        "k": k,
        "algorithm": algo_used,
        "scaler": scaler_name,
        "projection": projection,
        "inertia": round(float(model.inertia_), 2),
        "silhouette": round(sil, 4),
        "calinski_harabasz": round(ch, 2),
        "davies_bouldin": round(db, 4),
        "features": used_features,
        "profiles": profiles,
    }
