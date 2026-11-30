# Product Requirements Document (PRD)

**Project Title:** Data Visualization Dashboard in Wildlife Conservation Data using K-Means Clustering  
**Course:** Big Data Tools and Techniques (`24BEAML502`) — Department of AI & ML, Sapthagiri NPS University  
**Team:** Team No. 1 (Nachiket Kumar, Nallaksham Saiteja, P Santhosh, P S Abdul Raheem, Tejaswaroop)  
**Document Version:** 1.0  
**Status:** Ready for Implementation & TRD/Architecture Alignment  

---

## 1. Overview, Objectives & Success Criteria

### 1.1 Executive Overview
Wildlife conservation organizations collect high-volume, multi-dimensional ecological records spanning species populations, sighting frequencies, habitat quality, migration corridors, geospatial coordinates, and anthropogenic/environmental threats. Raw tabular datasets fail to reveal hidden spatial-ecological groupings or emerging extinction risks at scale.

This product delivers a **modern, production-grade Wildlife Conservation Analytics & K-Means Clustering Dashboard**. Built on a high-throughput local lakehouse (**Polars + DuckDB + Apache Parquet**), a vectorized ML engine (**FastAPI + Scikit-learn + UMAP**), and a WebGL-accelerated **Next.js + Apache ECharts + Deck.gl/MapLibre** interface, it replaces slow legacy static-chart scripts with an interactive, real-time decision-support platform.

### 1.2 Objectives
1. **High-Throughput Big Data Processing:** Ingest, validate, clean, and query large-scale conservation datasets (100k–5M+ rows) with sub-second analytical aggregations.
2. **Unsupervised Ecological Segmentation:** Apply K-Means (and MiniBatchKMeans for Big Data scale) across multi-feature conservation metrics to uncover actionable conservation clusters (e.g., *Critical Poaching Hotspots*, *Stable Protected Corridors*, *Declining Fragmented Habitats*).
3. **Rigorous Automated Model Selection:** Replace guesswork in choosing $k$ using interactive Elbow Method (WCSS/Inertia + automated knee detection), Silhouette Score, Calinski-Harabasz Index, and Davies-Bouldin Index sweeps.
4. **Interactive Exploration & Anomaly Discovery:** Empower researchers to slice clusters across geography, taxonomy, habitat, and threat axes with cross-filtered WebGL maps, 2D/3D manifold projections, and distance-to-centroid anomaly alerts.
5. **Deterministic 3-Layer Automation (`AGENTS.md`):** Separate SOPs (`directives/`), deterministic Python pipelines (`execution/`), and interactive web serving so workflows are reproducible and self-annealing.

### 1.3 Success Metrics & KPIs
| Metric | Target | Measurement Method |
|---|---|---|
| Big Data Ingestion Throughput | ≥ 250,000 rows/sec CSV→Parquet | `execution/` benchmark on 500k-row dataset |
| Interactive Dashboard Query Latency | < 250 ms (p95) for aggregations & cross-filters | DuckDB query timing telemetry in FastAPI |
| Clustering Sweep ($k=2..12$) Latency | < 8 s on 100k rows (MiniBatch / parallel) | FastAPI SSE job duration logs |
| Cluster Separation Quality | Silhouette Score ≥ 0.45 on curated conservation data | Automated evaluation artifact per run |
| End-to-End Verification | 0 runtime/type errors; all E2E & unit tests green | `pytest` + `vitest` + Playwright smoke checks |

---

## 2. Target Audience

1. **Conservation Biologists & Ecologists:** Explore species population trends, habitat degradation patterns, and anomalous regional declines without writing code.
2. **Wildlife Reserve & Forestry Planners:** Identify high-threat geographic clusters to prioritize ranger patrols, corridor restoration, and anti-poaching budgets.
3. **Data Scientists & AI/ML Researchers (Academic & Applied):** Tune feature selection, scaling strategies, $k$ sweeps, and inspect Silhouette/WCSS diagnostics and UMAP embeddings.

---

## 3. Competitive Landscape & Differentiation

| Existing Tool / Approach | Strengths | Limitations | Our Differentiation |
|---|---|---|---|
| **Static Python Notebooks (Pandas + Matplotlib/Seaborn)** | Familiar in academic courses | Slow single-threaded I/O; static PNGs; no cross-filtering or real-time $k$ tuning | **Polars + DuckDB** (10–50x faster), live WebGL maps, interactive ECharts, persistent model registry |
| **GBIF / IUCN Web Portals** | Authoritative raw occurrence & Red List status | No custom unsupervised clustering, no user-uploaded multi-feature $k$-means sweeps | Upload any custom Parquet/CSV or GBIF extract and cluster across user-chosen ecological features |
| **Generic BI Tools (Power BI / Tableau)** | Drag-and-drop business charts | Weak native ML pipeline control (no Elbow/Silhouette/UMAP/feature scaling controls) | Native Scikit-learn ML workbench tightly coupled with visual analytics |

---

## 4. Prerequisites and Access (`TASK-1`)

### 4.1 Verified Local Runtime Status
- **Python:** `Python 3.13.7` (Verified installed)
- **Node.js & npm:** `v22.19.0` / `npm 10.9.3` (Verified installed)
- **Git:** `2.51.0.windows.1` (Verified installed)
- **Missing / Optional Package Managers:**
  - `uv` (fast Python package/env manager): Not yet installed — install via `pip install uv` or PowerShell installer before backend setup.
  - `pnpm` (fast Node package manager): Not yet installed — enable via `corepack enable pnpm` (or use `npm` / install `pnpm`).

### 4.2 Database, Storage & External Services
- **Embedded Analytical Store:** DuckDB (`./data/warehouse/wildlife.duckdb`) + Apache Parquet lake (`./data/lake/`) — zero external DB server required.
- **MCP / Auth:** None required for core local execution.
- **Optional External APIs:** GBIF Occurrence API (`https://api.gbif.org/v1`, no auth needed for search) and IUCN Red List API v4 (optional token).

### 4.3 Environment Variables
All required and optional environment variable names have been initialized with safe placeholders in [`.env.local`](file:///c:/Users/ASUS/Desktop/Wildlife%20coservation/.env.local). **No real secrets are stored in docs or repo.**
- `APP_ENV`, `API_HOST`, `API_PORT`, `CORS_ORIGINS`, `MAX_UPLOAD_MB`
- `PARQUET_LAKE_DIR`, `DUCKDB_PATH`, `MODEL_ARTIFACTS_DIR`
- `NEXT_PUBLIC_API_BASE_URL`
- `GBIF_API_BASE_URL`, `IUCN_API_TOKEN` (optional placeholder), `MAPTILER_API_KEY` (optional placeholder; defaults to zero-key Carto/OSM vector basemap)

### 4.4 Prerequisite Gap Decisions
- **Gap 1 (`uv` & `pnpm` not installed):** Non-blocking for documentation; **required in `TASK-1`** before installing backend/frontend dependencies (`corepack enable pnpm` / `pip install uv`).
- **Gap 2 (No external IUCN API key):** Proceed with open GBIF + curated multi-feature wildlife conservation dataset generator/seeder (`execution/seed_wildlife_data.py`), with optional IUCN enrichment pluggable if user supplies token in `.env.local`.

---

## 5. Core Features & Functional Requirements

> Requirement IDs start at `TASK-2` (`TASK-1` is reserved for Prerequisite Verification).

### `TASK-2`: High-Speed Data Ingestion & Schema Validation
- Upload CSV, Parquet, or JSONL wildlife datasets (up to 500 MB) via drag-and-drop UI or CLI (`execution/`), plus one-click loading of a built-in curated multi-region conservation dataset (100k+ records).
- Validate schema & types via **Pandera + Polars**; convert raw inputs into partitioned **Apache Parquet** registered as **DuckDB** views.
- **Acceptance Criteria:** Malformed rows/missing coordinates are quarantined with a downloadable data-quality report; valid records appear in dataset summary within 3 seconds for 100k rows.

### `TASK-3`: Automated Data Cleaning & Feature Engineering Workbench
- Interactive preprocessing controls: missing-value strategy (median/mode/drop), outlier clipping (IQR / quantile), categorical encoding (habitat type, conservation status, region), and feature selection checkboxes.
- Selectable scaling transforms: `StandardScaler`, `RobustScaler` (outlier-resilient), `MinMaxScaler`, or `QuantileTransformer`.
- **Acceptance Criteria:** Users can preview before/after distributions (skewness, null counts, variance) and save preprocessing presets per dataset.

### `TASK-4`: K-Means & MiniBatchKMeans Clustering Engine with Multi-Metric $k$-Sweep
- Run parameter sweeps across $k \in [k_{min}, k_{max}]$ (default $2..12$) with configurable `init="k-means++"`, `max_iter`, `random_state`, and automatic switch to `MiniBatchKMeans` above configurable row threshold (e.g., 150k rows).
- Stream live progress per $k$ over **Server-Sent Events (SSE)** to the UI.
- Compute **Elbow Curve (Inertia/WCSS + KneeLocator recommendation)**, **Silhouette Score**, **Calinski-Harabasz Index**, and **Davies-Bouldin Index**.
- **Acceptance Criteria:** Optimal $k$ recommendation is highlighted with rationale; users can override $k$ and persist the trained pipeline artifact (`.joblib` + JSON metadata).

### `TASK-5`: Dimensionality Reduction & Cluster Separation Explorer
- Compute fast **PCA** (exact/randomized) and **UMAP** 2D/3D projections of clustered points (stratified sampling when $N > 50{,}000$ for 60fps WebGL rendering).
- Interactive ECharts 2D/3D scatter plot colored by Cluster ID, Threat Level, or Conservation Status, with centroid markers and lasso/brush selection.
- **Acceptance Criteria:** Hovering a point shows species, region, population index, threat score, and cluster distance; clicking a cluster filters all other dashboard panels.

### `TASK-6`: WebGL Geospatial Conservation Hotspot Map
- Render clustered observations and density heatmaps using **Deck.gl (`ScatterplotLayer`, `HexagonLayer` / `HeatmapLayer`)** over **MapLibre GL**.
- Toggle layers: Raw Sightings by Cluster, High-Threat Hotspots, Migration Corridor Arcs/Trails, and Protected Area overlays.
- **Acceptance Criteria:** Smooth 60fps pan/zoom with 100k+ rendered points; clicking a hexbin or point inspects regional cluster breakdown.

### `TASK-7`: Cluster Profiling, Species Comparison & Anomaly Detection
- **Radar & Parallel Coordinates Charts:** Compare cluster centroids across normalized features (Population Size, Sighting Frequency, Habitat Index, Threat Severity, Migration Mobility).
- **Automated Cluster Naming / Tagging:** Rule-assisted semantic labels (e.g., *"High Threat / Declining Population"*, *"Stable Dense Habitat"*).
- **Anomaly Detection Panel:** Rank observations in the top 95th percentile of Euclidean distance to their assigned centroid as unusual ecological events/outliers.
- **Acceptance Criteria:** Clicking any cluster opens a dedicated Cluster Dossier drawer with top species, regional counts, and flagged anomalies.

### `TASK-8`: Interactive Cross-Filtering & Executive Reporting Export
- Global filter bar: Geographical Region, Taxonomic Class, IUCN Threat Category, Habitat Type, Date/Year Range, and Cluster ID.
- Export filtered cluster assignments (Parquet/CSV), trained model metadata (JSON), and visual summary report (Markdown/PDF/PNG chart snapshots).
- **Acceptance Criteria:** Changing any global filter updates all KPI cards, maps, and charts in < 250 ms via DuckDB parameterized queries.

---

## 6. Key User Flows

### Flow A: Dataset Onboarding → Automated $k$-Selection → Interactive Exploration
1. User opens dashboard → sees curated dataset loaded or clicks **Upload Dataset**.
2. Backend (`FastAPI` + `Polars`) validates schema, writes Parquet, returns Data Quality Scorecard (row count, null %, feature stats).
3. User navigates to **Clustering Studio**, selects features (`population_count`, `sighting_frequency`, `habitat_quality_idx`, `threat_score`, `migration_distance_km`), chooses `RobustScaler`, and clicks **Run $k$-Sweep (2–12)**.
4. Live SSE progress bar streams WCSS & Silhouette scores per $k$; KneeLocator recommends $k=5$.
5. User clicks **Apply $k=5$ & Label Clusters** → redirects to **Conservation Overview Dashboard** with synchronized Map, UMAP Scatter, Radar Profile, and Anomaly Table.

### Flow B: Threat Investigation & Regional Planning
1. Conservation planner filters Map by `Region = Western Ghats` or `Threat Level >= High`.
2. Selects **Cluster 2 ("Critical Habitat Fragmentation")** on the Radar Chart.
3. Inspects flagged anomalous sightings in **TanStack Table** and exports CSV action list for field rangers.

---

## 7. Conceptual Data Model

- **Dataset (`datasets`):** `dataset_id (UUID)`, `name`, `source_type`, `row_count`, `column_schema (JSON)`, `parquet_path`, `created_at`
- **Observation (`wildlife_observations` in Parquet/DuckDB):** `record_id`, `species_name`, `scientific_name`, `taxonomic_class`, `iucn_status`, `population_estimate`, `sighting_frequency`, `habitat_type`, `habitat_quality_score`, `threat_level_score`, `primary_threat`, `migration_pattern`, `migration_distance_km`, `region`, `country`, `latitude`, `longitude`, `observed_date`
- **ClusteringRun (`clustering_runs`):** `run_id (UUID)`, `dataset_id`, `features_used (JSON)`, `scaler_type`, `algorithm (kmeans|minibatch_kmeans)`, `k_selected`, `inertia`, `silhouette_score`, `calinski_harabasz`, `davies_bouldin`, `artifact_path`, `created_at`
- **ClusterProfile (`cluster_profiles`):** `run_id`, `cluster_id`, `semantic_label`, `record_count`, `centroid_raw (JSON)`, `centroid_scaled (JSON)`, `dominant_threat`, `avg_population`

---

## 8. Modern Tech Stack Summary

| Layer | Legacy (Avoided) | Modern Stack (Selected) | Rationale |
|---|---|---|---|
| **Data Processing** | Slow single-core Pandas CSV loops | **Polars + DuckDB + Apache Parquet + PyArrow** | Rust-parallelized, zero-copy Arrow memory, OLAP SQL speed for Big Data course |
| **ML & Validation** | Basic scripts without persistence | **Scikit-learn 1.6+ (`KMeans`/`MiniBatchKMeans`), UMAP-learn, Pandera, Joblib** | Vectorized `k-means++`, multi-metric validation, reproducible pipelines |
| **Backend API** | Monolithic scripts / blocking Flask | **FastAPI + Pydantic v2 + Uvicorn + SSE** | Async I/O, strict typed OpenAPI contracts, real-time sweep streaming |
| **Frontend & Viz** | Static Matplotlib/Seaborn PNGs | **Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, shadcn/ui, Apache ECharts, Deck.gl + MapLibre GL, TanStack Table/Query** | GPU WebGL rendering for 100k+ map points, rich interactive cross-filtering |
| **Tooling** | `pip` + manual scripts | **`uv` + `pnpm` + `pytest` + `vitest` + Playwright + `AGENTS.md` 3-layer workflow** | Deterministic fast builds & automated verification |

---

## 9. UI Design Principles
- **Dark/Light Conservation Telemetry Theme:** High-contrast accessible palette (WCAG AA), colorblind-safe Okabe-Ito / Viridis cluster palettes so cluster IDs remain distinguishable.
- **Progressive Disclosure:** Executive KPI & Map view upfront; advanced hyperparameter/scaling diagnostics neatly housed in the Clustering Studio tab.
- **Zero-Blocking Feedback:** Skeleton loaders, optimistic filter transitions, and live SSE progress indicators during ML sweeps.

---

## 10. Security & Privacy Considerations
- **File Upload Hardening:** Strict extension/MIME validation (`.csv`, `.parquet`), max upload size enforcement (`MAX_UPLOAD_MB`), and path-traversal sanitization.
- **SQL Injection Prevention:** All DuckDB queries use parameterized bindings or strict allowlisted column identifiers validated against schema metadata.
- **Secret Hygiene:** Zero credentials hardcoded; all optional API tokens isolated in `.env.local` (gitignored).
- **Sensitive Endangered Species Coordinates:** Optional coordinate-fuzzing toggle (e.g., 0.05° spatial jitter on export) to protect exact poaching-vulnerable locations when sharing reports publicly.

---

## 11. Development Phases / Milestones
1. **Phase 1 — Foundation & Lakehouse (`TASK-1` to `TASK-3`):** Install `uv`/`pnpm`, build `execution/` ingestion/seeding & Polars/DuckDB layer, Pandera validation, preprocessing API.
2. **Phase 2 — ML Clustering Engine (`TASK-4` to `TASK-5`):** Implement K-Means / MiniBatchKMeans, $k$-sweep SSE streaming, Elbow/Silhouette/CH/DB metrics, PCA/UMAP embeddings, model persistence.
3. **Phase 3 — Modern Interactive Dashboard (`TASK-6` to `TASK-8`):** Build Next.js + shadcn/ui shell, Deck.gl/MapLibre cluster map, ECharts diagnostics & radar profiles, anomaly table, global cross-filtering, and exports.
4. **Phase 4 — Verification & Polish:** Unit tests (`pytest`, `vitest`), Playwright E2E + visual checks, Big Data performance benchmarks, and course presentation artifacts.

---

## 12. Assumptions, Dependencies & Non-Goals

### Assumptions
- Primary deployment is local workstation / university lab demo (single-tenant) with optional containerization for cloud deployment.
- Datasets contain numerical ecological attributes and (optionally) latitude/longitude; if lat/lon are absent, spatial map gracefully switches to regional choropleth/bar fallback.

### Dependencies
- Python 3.13+, Node.js 22+, `uv`, `pnpm`, and open-source Python/NPM ecosystems.

### Non-Goals (Out of Scope for v1.0)
- Multi-tenant enterprise RBAC / OAuth login system.
- Supervised deep-learning computer vision (camera-trap image recognition) — scope is tabular & geospatial ecological conservation data clustering per synopsis.
- Paid proprietary GIS licenses (ArcGIS).
