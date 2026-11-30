# Project Summary: Wildlife Conservation K-Means Analytics Dashboard

## Overview
**Data Visualization Dashboard in Wildlife Conservation Data using K-Means Clustering** (Course `24BEAML502` — Big Data Tools and Techniques, Sapthagiri NPS University, Team 1) is a modern, full-stack ecological analytics platform. It replaces slow, static Python scripts with a high-performance **Polars + DuckDB + Apache Parquet** data engine, a **FastAPI + Scikit-learn + UMAP** clustering workbench, and a **Next.js + Apache ECharts + Deck.gl/MapLibre** interactive visualization dashboard.

## Main Features
1. **High-Speed Data Lakehouse & Ingestion:** Upload large CSV/Parquet wildlife datasets (or load the curated multi-region conservation dataset) with Pandera schema validation and instant DuckDB analytical querying.
2. **Preprocessing & Feature Engineering Studio:** Interactive null handling, outlier clipping, feature selection, and scaling (`StandardScaler`, `RobustScaler`, `MinMaxScaler`, `QuantileTransformer`).
3. **K-Means / MiniBatchKMeans Engine & $k$-Sweep Diagnostics:** Automated parameter sweeps ($k=2..12$) streamed via SSE, evaluated with Elbow Method (WCSS + Knee detection), Silhouette Score, Calinski-Harabasz, and Davies-Bouldin indices.
4. **WebGL Geospatial Hotspot Map & 2D/3D Manifold Explorer:** GPU-accelerated Deck.gl cluster/heatmap layers over MapLibre GL, paired with interactive UMAP/PCA scatter projections.
5. **Cluster Profiling, Anomaly Detection & Exports:** Radar/parallel-coordinate cluster comparisons, automatic semantic cluster tagging, centroid-distance anomaly alerts, global cross-filtering, and CSV/Parquet/report exports.

## Key User Flows
- **Ingest & Cluster:** Load or upload dataset → inspect Data Quality Scorecard → select ecological features & scaler → run live $k$-sweep → pick optimal $k$ → explore clusters.
- **Analyze & Act:** Cross-filter by region, taxonomy, threat level, or cluster ID → inspect geospatial hotspots and radar profiles → review anomalous outlier sightings → export actionable ranger/researcher reports.

## Key Requirements Summary
- `TASK-1`: Verify Python 3.13, Node 22, `uv`, `pnpm`, and `.env.local` prerequisites.
- `TASK-2`: Polars + Pandera ingestion pipeline to partitioned Parquet + DuckDB.
- `TASK-3`: Interactive data cleaning, scaling, and feature selection pipeline.
- `TASK-4`: K-Means / MiniBatchKMeans engine with SSE-streamed $k$-sweep & multi-metric evaluation.
- `TASK-5`: PCA & UMAP dimensionality reduction with interactive ECharts scatter plots.
- `TASK-6`: WebGL Deck.gl + MapLibre geospatial cluster & hotspot visualization.
- `TASK-7`: Cluster radar profiles, semantic labeling, and distance-based anomaly detection.
- `TASK-8`: Global DuckDB cross-filtering and CSV/Parquet/report export.
