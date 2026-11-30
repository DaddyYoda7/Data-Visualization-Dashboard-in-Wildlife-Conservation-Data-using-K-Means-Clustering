# BioCluster — Data Visualization Dashboard in Wildlife Conservation Data using K-Means Clustering

**Course:** Big Data Tools and Techniques (`24BEAML502`) — Department of AI & ML, Sapthagiri NPS University  
**Team No. 1:** Nachiket Kumar, Nallaksham Saiteja, P Santhosh, P S Abdul Raheem, Tejaswaroop

---

## Architecture & Tech Stack
- **Data Lakehouse & ETL (`execution/`):** Polars, PyArrow, Pandera validation + quarantine, ZSTD-compressed Apache Parquet, DuckDB OLAP catalog.
- **ML Clustering Engine (`execution/clustering_engine.py`):** Scikit-learn (`KMeans` / `MiniBatchKMeans`), `kneed.KneeLocator`, Silhouette / Calinski-Harabasz / Davies-Bouldin validation, UMAP & PCA 2D embeddings, p95 centroid-distance anomaly detection.
- **Backend API (`backend/`):** FastAPI, Pydantic v2, Uvicorn, SSE streaming $k$-sweep, optional Groq ecological brief endpoint.
- **Frontend (`frontend/`):** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, MapLibre GL WebGL hotspot map, Apache ECharts (UMAP, Radar, Elbow/Metrics), TanStack Query & Table.
- **Real Dataset:** Fetched from the open **GBIF Occurrence & Species IUCN Red List APIs** (`https://api.gbif.org/v1`, no API key required) across 30 conservation species (`execution/fetch_gbif_wildlife.py`).

## Quick Setup
1. Copy `.env.example` to `.env.local` and optionally add `GROQ_API_KEY` for cluster field briefs.
2. Backend setup & real GBIF data ingestion:
   ```powershell
   python -m venv backend\.venv
   backend\.venv\Scripts\python.exe -m pip install -e "backend[dev]"
   backend\.venv\Scripts\python.exe -m execution.fetch_gbif_wildlife --per-species 500
   backend\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
   ```
3. Frontend setup:
   ```powershell
   cd frontend
   npm install
   npm run build
   npm run start
   ```
4. Open `http://localhost:3000` (Observatory Landing `/`, Telemetry Console `/dashboard`, Clustering Studio `/studio`, Data Lakehouse `/lakehouse`).
