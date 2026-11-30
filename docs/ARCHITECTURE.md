# System Architecture Document

**Project:** Data Visualization Dashboard in Wildlife Conservation Data using K-Means Clustering  
**Course:** Big Data Tools and Techniques (`24BEAML502`) — Team No. 1  
**Companion Docs:** [PRD.md](file:///c:/Users/ASUS/Desktop/Wildlife%20coservation/.agent/prd/PRD.md) | [TRD.md](file:///c:/Users/ASUS/Desktop/Wildlife%20coservation/docs/TRD.md)  

---

## 1. Architectural Philosophy

This system follows two complementary design principles:
1. **Modern Lakehouse + WebGL Analytics Architecture:** Replaces slow, single-threaded Pandas/Matplotlib scripts with **Polars + DuckDB + Apache Parquet** for columnar Big Data speed, **FastAPI + Scikit-learn + UMAP** for vectorized unsupervised ML, and **Next.js + Deck.gl + Apache ECharts** for 60fps interactive visual analytics.
2. **3-Layer Agentic & Deterministic Execution (`AGENTS.md`):**
   - **Layer 1 (`directives/`):** Human-readable SOPs governing ingestion, clustering sweeps, and exports.
   - **Layer 2 (Orchestration / FastAPI):** Routes requests, validates parameters, manages errors, and triggers deterministic pipelines.
   - **Layer 3 (`execution/`):** Pure, testable Python modules executing ETL, feature scaling, K-Means clustering, and artifact persistence.

---

## 2. High-Level System Context

```mermaid
flowchart TB
    User["Conservation Researcher / Planner"]

    subgraph FE["Frontend Layer - Next.js 15 / React 19 / TypeScript"]
        UI["shadcn/ui Shell & Global Filter Bar"]
        Map["Deck.gl + MapLibre GL WebGL Hotspot Map"]
        Charts["Apache ECharts - Elbow, Silhouette, UMAP, Radar"]
        Grid["TanStack Table - Virtualized Anomaly & Species Grid"]
        TQ["TanStack Query + SSE EventSource Client"]
    end

    subgraph BE["Backend API Layer - FastAPI + Uvicorn (Python 3.13)"]
        Router["REST & SSE Routers (/api/v1)"]
        Validator["Pydantic v2 Request & Allowlist Guard"]
    end

    subgraph EXEC["Deterministic Execution Layer (execution/)"]
        Ingest["Polars + Pandera ETL & Quarantine"]
        ML["Scikit-learn KMeans / MiniBatchKMeans + UMAP / PCA"]
        Profiler["Cluster Profiler, Semantic Tagger & p95 Anomaly Detector"]
    end

    subgraph STORE["Local Lakehouse & Artifact Store"]
        Parquet["Apache Parquet Lake (ZSTD Partitioned)"]
        Duck["DuckDB Analytical Engine & Metadata Catalog"]
        Models["Joblib Model Registry (.joblib + JSON)"]
    end

    User --> UI
    UI --> TQ
    Map --> TQ
    Charts --> TQ
    Grid --> TQ
    TQ -- "HTTPS / JSON & SSE" --> Router
    Router --> Validator
    Validator --> Ingest
    Validator --> ML
    Validator --> Duck
    Ingest --> Parquet
    Ingest --> Duck
    ML --> Profiler
    Profiler --> Parquet
    Profiler --> Duck
    ML --> Models
```

---

## 3. Data Ingestion & K-Means ML Pipeline Flow

```mermaid
flowchart LR
    Raw["Raw Upload (CSV / Parquet) or Seeder"] --> Scan["Polars Lazy Scan"]
    Scan --> Pandera["Pandera Schema & Domain Validation"]
    Pandera -- "Invalid Rows" --> Quar["Quarantine Report (CSV/JSON)"]
    Pandera -- "Valid Rows" --> Lake["Write ZSTD Parquet Lake"]
    Lake --> Reg["Register View in DuckDB"]

    Reg --> Prep["Feature Selection + Imputation + IQR Clip"]
    Prep --> Scale["Scikit-learn Scaler (Robust / Standard / MinMax)"]
    Scale --> Sweep["k-Sweep (k=2..12) via SSE"]
    Sweep --> Metrics["WCSS KneeLocator + Silhouette + CH + DB"]
    Metrics --> Final["Fit Final KMeans / MiniBatchKMeans"]
    Final --> Embed["PCA (3D) + UMAP (2D) Projection"]
    Embed --> Anom["Per-Cluster p95 Centroid Distance Outliers"]
    Anom --> Persist["Save Clustered Parquet + Joblib + Cluster Profiles"]
```

### Big Data Scaling Strategy
- **Up to 150k rows:** Exact `KMeans(init="k-means++")` runs in-memory on zero-copy Arrow→NumPy float64 arrays.
- **150k to 5M+ rows:** Polars streams CSV→Parquet out-of-core (`sink_parquet`); clustering switches automatically to `MiniBatchKMeans(batch_size=4096)`; Silhouette Score uses a deterministic stratified sample ($N=20{,}000$) to eliminate $O(N^2)$ memory spikes; Map & Scatter layers switch to Deck.gl GPU Hexbin aggregation and ECharts `large: true` WebGL rendering.

---

## 4. Interactive Cross-Filtering Request Sequence

```mermaid
sequenceDiagram
    actor U as Researcher
    participant UI as Next.js Dashboard
    participant API as FastAPI /runs/{id}/query
    participant DB as DuckDB Engine
    participant Viz as Deck.gl & ECharts

    U->>UI: Select Region="Western Ghats" & Cluster=2
    UI->>API: POST /clustering/runs/{id}/query (filter payload)
    API->>API: Validate column names & bind SQL parameters
    API->>DB: Execute parallel aggregations on clustered Parquet
    DB-->>API: KPIs + Geo points/hexbins + Scatter coords + Radar + Top Anomalies
    API-->>UI: Typed JSON response (< 250ms p95)
    UI->>Viz: Update WebGL buffers & ECharts series smoothly
    Viz-->>U: Synchronized Map, Scatter, Radar & Anomaly Table
```

---

## 5. Lakehouse & Metadata Data Model

```mermaid
erDiagram
    DATASETS ||--o{ CLUSTERING_RUNS : "analyzed_by"
    CLUSTERING_RUNS ||--o{ CLUSTER_PROFILES : "summarized_into"
    DATASETS {
        uuid dataset_id PK
        string name
        bigint row_count
        json feature_columns
        string parquet_path
        timestamp created_at
    }
    CLUSTERING_RUNS {
        uuid run_id PK
        uuid dataset_id FK
        json features
        string scaler
        string algorithm
        int k
        double inertia
        double silhouette
        double calinski_harabasz
        double davies_bouldin
        string artifact_path
        string output_parquet_path
        timestamp created_at
    }
    CLUSTER_PROFILES {
        uuid run_id FK
        int cluster_id PK
        string semantic_label
        bigint record_count
        json centroid_raw
        json centroid_scaled
        string dominant_threat
        string dominant_habitat
        double p95_distance
    }
```

---

## 6. Target Repository Directory Structure

Aligned with [AGENTS.md](file:///c:/Users/ASUS/Desktop/Wildlife%20coservation/AGENTS.md) 3-layer separation and modern full-stack conventions:

```text
wildlife-conservation/
├── AGENTS.md                       # 3-layer orchestration & self-annealing rules
├── .env.local                      # Local environment config (placeholders / secrets)
├── .agent/
│   └── prd/
│       ├── PRD.md                  # Product Requirements Document
│       └── SUMMARY.md              # Executive Project Summary
├── docs/
│   ├── TRD.md                      # Technical Requirements Document
│   └── ARCHITECTURE.md             # System Architecture & Diagrams (this file)
├── directives/                     # Layer 1: Markdown SOPs
│   ├── ingest_wildlife_data.md
│   └── run_kmeans_pipeline.md
├── execution/                      # Layer 3: Deterministic Python Scripts
│   ├── seed_wildlife_data.py       # Generates/fetches curated multi-region dataset
│   ├── ingest_pipeline.py          # Polars + Pandera -> ZSTD Parquet + DuckDB
│   └── clustering_engine.py        # Preprocessing, k-sweep, KMeans, UMAP, anomalies
├── backend/                        # Layer 2: FastAPI Service
│   ├── pyproject.toml              # uv-managed Python 3.13 dependencies
│   ├── app/
│   │   ├── main.py                 # FastAPI app, CORS, lifecycle
│   │   ├── core/config.py          # Pydantic BaseSettings
│   │   ├── api/v1/                 # datasets.py, clustering.py, health.py
│   │   ├── services/duckdb_svc.py  # Parameterized analytical SQL queries
│   │   └── schemas/                # Strict Pydantic v2 contracts
│   └── tests/                      # pytest unit & API integration tests
├── frontend/                       # Modern WebGL Dashboard
│   ├── package.json                # pnpm-managed Next.js 15 + Deck.gl + ECharts
│   ├── src/
│   │   ├── app/                    # Overview, Clustering Studio, Anomalies, Data Lab
│   │   ├── components/
│   │   │   ├── charts/             # ECharts: Elbow/Silhouette, UMAP, Radar, Parallel
│   │   │   ├── map/                # Deck.gl + MapLibre conservation hotspot map
│   │   │   ├── tables/             # TanStack Table anomaly & species grid
│   │   │   └── filters/            # Global cross-filter bar
│   │   └── lib/api-client.ts       # Typed fetch + SSE hooks
│   └── tests/                      # Vitest + Playwright E2E tests
├── data/                           # Gitignored local lakehouse
│   ├── lake/                       # Partitioned Parquet files
│   ├── warehouse/                  # wildlife.duckdb
│   └── models/                     # Saved .joblib pipelines
└── .tmp/                           # Scratch intermediates (gitignored)
```

---

## 7. Deployment & Observability Notes
- **Local Development:** Two processes (`uvicorn app.main:app --reload --port 8000` and `pnpm dev` on port `3000`) backed by zero-config DuckDB + Parquet files.
- **Containerized Deployment:** Multi-stage `Dockerfile.backend` (`python:3.13-slim` + `uv`) and `Dockerfile.frontend` (`node:22-alpine` standalone Next.js build) orchestrated via `docker-compose.yml` with persistent volume mounts for `data/`.
- **Telemetry:** FastAPI middleware logs endpoint latency, DuckDB query execution time (ms), and SSE sweep step timings in structured JSON for bottleneck profiling.
