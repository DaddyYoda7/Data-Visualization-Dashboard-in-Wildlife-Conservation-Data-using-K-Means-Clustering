"""FastAPI application entry point for BioCluster Wildlife Conservation Analytics."""

from __future__ import annotations

import time
from contextlib import asynccontextmanager

from backend.app.api.v1 import clustering, datasets, health
from backend.app.core.config import get_settings
from execution.schema import ensure_duckdb_catalog
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize DuckDB catalog on server startup rather than module import."""
    ensure_duckdb_catalog(get_settings().warehouse_path).close()
    yield


app = FastAPI(
    title="BioCluster Wildlife Conservation Analytics API",
    version="1.0.0",
    description="High-throughput Polars + DuckDB + Scikit-learn K-Means ecological analytics backend.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_latency_header(request: Request, call_next):
    """Attach server-side processing latency header for telemetry observability."""
    t0 = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    response.headers["X-Process-Time-Ms"] = str(elapsed_ms)
    return response


app.include_router(health.router, prefix="/api/v1")
app.include_router(datasets.router, prefix="/api/v1")
app.include_router(clustering.router, prefix="/api/v1")
