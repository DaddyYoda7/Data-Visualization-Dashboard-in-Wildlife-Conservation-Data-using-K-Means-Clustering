# Technical Requirements Document (TRD)

**Project:** Data Visualization Dashboard in Wildlife Conservation Data using K-Means Clustering  
**Course:** Big Data Tools and Techniques (`24BEAML502`) — Team No. 1  
**Companion Docs:** [PRD.md](file:///c:/Users/ASUS/Desktop/Wildlife%20coservation/.agent/prd/PRD.md) | [ARCHITECTURE.md](file:///c:/Users/ASUS/Desktop/Wildlife%20coservation/docs/ARCHITECTURE.md)  

---

## 1. Modern Technology Stack & Dependencies

### 1.1 Backend & Big Data ML Engine (`Python >= 3.13`, managed by `uv`)
| Component | Library / Tool | Version Target | Technical Role |
|---|---|---|---|
| **DataFrame & ETL** | `polars` + `pyarrow` | `>= 1.12` / `>= 18.0` | Multi-threaded Rust-backed lazy ETL, streaming CSV→Parquet conversion |
| **Analytical OLAP DB** | `duckdb` | `>= 1.1` | In-process columnar SQL aggregations, global cross-filtering, metadata catalog |
| **Schema Validation** | `pandera[polars]` + `pydantic` | `>= 0.22` / `>= 2.10` | Strict column type/domain contracts & quarantine reporting |
| **ML & Clustering** | `scikit-learn` + `numpy` + `scipy` | `>= 1.6` / `>= 2.1` | `KMeans`, `MiniBatchKMeans`, `ColumnTransformer`, scalers, PCA, cluster metrics |
| **Knee Detection** | `kneed` | `>= 0.8.5` | Automated Elbow point detection on Inertia/WCSS curve |
| **Manifold Projection** | `umap-learn` | `>= 0.5.7` | Non-linear 2D/3D cluster projection (with fast PCA fallback) |
| **Web API & Streaming** | `fastapi` + `uvicorn[standard]` + `sse-starlette` | `>= 0.115` | Async REST endpoints, OpenAPI 3.1 schema, SSE sweep progress |
| **Artifact Persistence** | `joblib` | `>= 1.4` | Serializing fitted scaler + K-Means pipeline artifacts |
| **Testing & Quality** | `pytest`, `httpx`, `ruff`, `mypy` | Latest | Unit/API tests, linting, strict type checking |

### 1.2 Frontend & WebGL Visualization (`Node >= 22`, managed by `pnpm`)
| Component | Library / Tool | Version Target | Technical Role |
|---|---|---|---|
| **App Framework** | `next` (App Router) + `react` + `typescript` | `15.x` / `19.x` / `5.7+` | SSR/CSR hybrid dashboard shell, strict typed client |
| **UI System** | `tailwindcss` + `shadcn/ui` + `lucide-react` | `4.x` | Accessible modern UI primitives, responsive grid layout |
| **Charts & Diagnostics** | `echarts` + `echarts-for-react` | `5.6+` | Interactive Elbow/Silhouette curves, 2D/3D scatter, radar, parallel coords |
| **Geospatial WebGL** | `deck.gl` + `@deck.gl/react` + `maplibre-gl` | `9.x` / `4.7+` | GPU-rendered scatter, hexbin aggregation, and hotspot heatmaps (100k+ pts at 60fps) |
| **Data Fetching & Grid** | `@tanstack/react-query` + `@tanstack/react-table` | `5.x` / `8.x` | Cached query invalidation on filter changes; virtualized anomaly & species tables |
| **Testing** | `vitest`, `@testing-library/react`, `@playwright/test` | Latest | Component unit tests & headless browser E2E verification |

---

## 2. Data Layer & Schema Specifications

### 2.1 Canonical Conservation Observation Schema (`wildlife_observations`)
Stored in Apache Parquet (`PARQUET_LAKE_DIR/<dataset_id>/observations.parquet`, ZSTD compressed) and queried via DuckDB views.

| Column | Arrow / DuckDB Type | Constraints / Range | Description |
|---|---|---|---|
| `record_id` | `VARCHAR` | Non-null, unique per dataset | Observation identifier |
| `species_name` | `VARCHAR` | Non-null | Common species name (e.g., *Bengal Tiger*) |
| `scientific_name` | `VARCHAR` | Nullable | Binomial nomenclature |
| `taxonomic_class` | `VARCHAR` | Enum/String (`Mammalia`, `Aves`, `Reptilia`, `Amphibia`, `Actinopterygii`, etc.) | Broad taxonomic grouping |
| `iucn_status` | `VARCHAR` | `LC`, `NT`, `VU`, `EN`, `CR`, `EW`, `DD` | IUCN Red List threat category |
| `population_estimate` | `DOUBLE` | `>= 0` | Estimated local/regional species population |
| `sighting_frequency` | `DOUBLE` | `>= 0` | Sightings per survey period / 100 trap-nights |
| `habitat_type` | `VARCHAR` | Non-null | e.g., `Tropical Forest`, `Wetland`, `Grassland`, `Marine`, `Alpine` |
| `habitat_quality_score` | `DOUBLE` | `[0.0, 100.0]` | Composite habitat integrity index |
| `threat_level_score` | `DOUBLE` | `[0.0, 10.0]` | Composite anthropogenic/environmental threat severity |
| `primary_threat` | `VARCHAR` | Nullable | e.g., `Poaching`, `Deforestation`, `Climate`, `Human-Wildlife Conflict` |
| `migration_pattern` | `VARCHAR` | `Resident`, `Seasonal`, `Nomadic`, `Altitudinal` | Movement classification |
| `migration_distance_km` | `DOUBLE` | `>= 0` | Estimated annual/seasonal migration range (km) |
| `region` | `VARCHAR` | Non-null | Ecological or administrative conservation region |
| `country` | `VARCHAR` | Nullable | ISO country name or code |
| `latitude` | `DOUBLE` | `[-90.0, 90.0]`, nullable | WGS84 latitude |
| `longitude` | `DOUBLE` | `[-180.0, 180.0]`, nullable | WGS84 longitude |
| `observed_date` | `DATE` | ISO-8601 | Observation / survey date |
| `cluster_id` | `INTEGER` | Populated post-clustering (`0..k-1`) | Assigned K-Means cluster |
| `centroid_distance` | `DOUBLE` | `>= 0`, populated post-clustering | Euclidean distance in scaled feature space |
| `is_anomaly` | `BOOLEAN` | Populated post-clustering | `true` if `centroid_distance >= p95(cluster)` |

> **Schema Mapping Support:** For user-uploaded custom CSV/Parquet files with non-matching column headers, the ingestion endpoint accepts an optional `column_mapping` dictionary (`source_col -> canonical_col`) and preserves unmapped numeric columns as extra candidate clustering features.

### 2.2 DuckDB Catalog Tables (`DUCKDB_PATH`)
1. `datasets (dataset_id UUID PRIMARY KEY, name VARCHAR, row_count BIGINT, feature_columns JSON, parquet_path VARCHAR, quarantine_path VARCHAR, created_at TIMESTAMP)`
2. `clustering_runs (run_id UUID PRIMARY KEY, dataset_id UUID, features JSON, scaler VARCHAR, algorithm VARCHAR, k INTEGER, inertia DOUBLE, silhouette DOUBLE, calinski_harabasz DOUBLE, davies_bouldin DOUBLE, artifact_path VARCHAR, output_parquet_path VARCHAR, created_at TIMESTAMP)`
3. `cluster_profiles (run_id UUID, cluster_id INTEGER, semantic_label VARCHAR, record_count BIGINT, centroid_raw JSON, centroid_scaled JSON, dominant_threat VARCHAR, dominant_habitat VARCHAR, p95_distance DOUBLE, PRIMARY KEY (run_id, cluster_id))`

---

## 3. Machine Learning & Algorithmic Specifications

### 3.1 Preprocessing Pipeline (`execution/ml_pipeline.py`)
1. **Null Imputation (Polars):** Numeric features imputed via column median (or user-selected `drop` / `mean`); categorical metadata columns filled with `"Unknown"`.
2. **Outlier Handling (Optional):** Winsorization / clipping at `[Q1 - 1.5*IQR, Q3 + 1.5*IQR]` or `[p1, p99]` before scaling if enabled by user.
3. **Feature Scaling (`Scikit-learn`):**
   - `robust` (Default): `RobustScaler()` — resilient to extreme population/sighting spikes common in ecological counts.
   - `standard`: `StandardScaler()` — zero mean, unit variance.
   - `minmax`: `MinMaxScaler()` — bounded `[0, 1]`.
   - `quantile`: `QuantileTransformer(output_distribution="normal")` — normalizes heavily skewed count distributions.

### 3.2 K-Means & Big Data Scalability
- **Algorithm Selection:**
  - Exact `KMeans(n_clusters=k, init="k-means++", n_init="auto", max_iter=300, random_state=42)` for $N \le 150{,}000$.
  - `MiniBatchKMeans(n_clusters=k, init="k-means++", batch_size=4096, n_init="auto", max_iter=300, random_state=42)` for $N > 150{,}000$ (or when user forces fast mode).
- **$k$-Sweep Evaluation ($k \in [k_{min}, k_{max}]$, default $2..12$):**
  - **WCSS / Inertia:** $\sum_{i=1}^{N} \|x_i - \mu_{c(i)}\|_2^2$; fed to `kneed.KneeLocator(curve="convex", direction="decreasing")` to suggest Elbow $k^*$.
  - **Silhouette Score:** Computed exactly when $N \le 20{,}000$; for $N > 20{,}000$, computed on a deterministic stratified sample of `sample_size=20000, random_state=42` to keep $O(N^2)$ pairwise complexity under 1.5 seconds.
  - **Calinski-Harabasz & Davies-Bouldin Indices:** Computed across all $N$ rows in $O(N)$ time for secondary validation.

### 3.3 Manifold Projection & Semantic Labeling
- **2D/3D Projection:** Compute `PCA(n_components=3, svd_solver="randomized")` for instant projections and optional `UMAP(n_components=2, n_neighbors=15, min_dist=0.1, random_state=42)` on up to 50,000 stratified points.
- **Automated Semantic Cluster Tagging:** Score each cluster's centroid z-scores on `threat_level_score`, `population_estimate`, and `habitat_quality_score` to generate human-readable tags (e.g., `"Critical Risk: High Threat & Low Habitat"`, `"Stronghold: High Population & Intact Habitat"`).
- **Anomaly Detection:** Flag points where `centroid_distance >= percentile_95(cluster_distances)` within each cluster.

---

## 4. API Specifications (FastAPI `/api/v1`)

| Method | Endpoint | Purpose | Request / Response Summary |
|---|---|---|---|
| `GET` | `/health` | Liveness & runtime check | Returns DuckDB status, memory usage, active dataset count |
| `POST` | `/datasets/upload` | Ingest CSV/Parquet file | Multipart upload + optional `column_mapping` JSON → returns `dataset_id`, data quality report |
| `POST` | `/datasets/seed` | Generate/load curated dataset | Body `{ "rows": 100000, "seed": 42 }` → returns `dataset_id` |
| `GET` | `/datasets/{dataset_id}/profile` | Feature distributions & stats | Column nulls, min/max/quantiles, categorical top values via DuckDB |
| `POST` | `/clustering/sweep` | **SSE** stream for $k$-sweep | Body `{ dataset_id, features[], scaler, k_min, k_max, clip_outliers }` → streams `{ k, inertia, silhouette, ch, db }` + final `recommended_k` |
| `POST` | `/clustering/runs` | Train & persist final model | Body `{ dataset_id, features[], scaler, k, projection: "pca"|"umap" }` → returns `run_id` |
| `GET` | `/clustering/runs/{run_id}/summary` | Profiles, centroids & metrics | Cluster profiles, semantic labels, global metrics, feature weights |
| `POST` | `/clustering/runs/{run_id}/query` | Cross-filtered dashboard data | Body `{ regions[], classes[], iucn[], habitats[], clusters[], anomalies_only, limit, offset }` → returns KPIs, geo points/hexbins, scatter coords, radar series, paginated table |
| `GET` | `/clustering/runs/{run_id}/export` | Export results | Query `format=csv|parquet|json`, `fuzz_coords=bool` → streams file download |

---

## 5. Non-Functional Requirements & SLAs

### 5.1 Performance Budgets
- **CSV (100k rows) → Validated Parquet:** ≤ 2.5 s using Polars `scan_csv` / `sink_parquet`.
- **DuckDB Cross-Filter Aggregation Query (100k–1M rows):** ≤ 250 ms p95.
- **WebGL Map & Scatter Rendering:** ≥ 55 fps with up to 100,000 points via Deck.gl typed arrays / ECharts `large: true` mode.

### 5.2 Security & Validation Requirements
- Reject uploads exceeding `MAX_UPLOAD_MB` (HTTP `413`) or invalid magic bytes/extensions (HTTP `400`).
- Zero raw string interpolation of user filter inputs into DuckDB SQL; all filters bound via `?` parameters and column names validated against an explicit allowlist.
- Never write real secrets to repo or logs; read optional tokens exclusively via Pydantic `BaseSettings` from `.env.local`.

### 5.3 Testing & Verification Requirements
- **Backend (`pytest`):**
  - Unit tests for Polars ingestion, quarantine handling, scaler transforms, K-Means determinism, Silhouette sampling, and anomaly threshold math.
  - FastAPI integration tests (`TestClient`) for upload → sweep → run → cross-filter query → export lifecycle.
- **Frontend (`vitest` + Playwright):**
  - Component tests for filter bar state, chart data adapters, and empty/error states.
  - Playwright E2E smoke test verifying dataset load, $k$-sweep execution, cluster selection, map/chart render without console/runtime errors, and screenshot verification.
- **Static Checks:** `ruff check`, `mypy`, `tsc --noEmit`, `eslint` must exit `0`.
