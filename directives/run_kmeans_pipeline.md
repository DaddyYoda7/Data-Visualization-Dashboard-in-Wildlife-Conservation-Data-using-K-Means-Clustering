# Directive: K-Means Ecological Clustering & Anomaly Pipeline

## Goal
Segment validated wildlife conservation observations into actionable ecological clusters using **Scikit-learn** (`KMeans` / `MiniBatchKMeans`), evaluate optimal $k$ via Elbow Method (`kneed.KneeLocator`), Silhouette Score, Calinski-Harabasz, and Davies-Bouldin indices, compute 2D/3D manifold projections (`PCA` + `UMAP`), assign semantic conservation labels, and flag p95 centroid-distance anomalies.

## Inputs
- Validated Parquet dataset registered in DuckDB (`dataset_id`).
- User parameters: `features[]`, `scaler` (`robust` | `standard` | `minmax` | `quantile`), `clip_outliers` (`bool`), `k_min`, `k_max`, `k_override`, `projection` (`umap` | `pca`).

## Execution Tools
- `execution/clustering_engine.py`:
  1. Loads selected features + metadata via Polars/DuckDB.
  2. Applies median/mode imputation and optional IQR `1.5×` winsorization.
  3. Fits selected Scikit-learn scaler and runs $k$-sweep (`k_min..k_max`), yielding live metrics per $k$ (for SSE streaming).
  4. Switches automatically to `MiniBatchKMeans(batch_size=4096)` when $N > 150{,}000$; samples up to `20,000` stratified rows for Silhouette when $N > 20{,}000$.
  5. Fits final model at selected $k$, computes PCA (3D) + UMAP (2D), flags `centroid_distance >= p95(cluster)`, generates semantic labels from centroid z-scores, saves `.joblib` + clustered Parquet + DuckDB `clustering_runs` & `cluster_profiles`.
