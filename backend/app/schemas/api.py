"""Pydantic v2 request and response schemas for BioCluster API v1."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class GbifFetchRequest(BaseModel):
    """Trigger real GBIF occurrence ingestion."""

    per_species: int = Field(default=250, ge=25, le=1000)
    refresh: bool = False
    dataset_name: str = "GBIF Global Wildlife Conservation Observations"


class SweepRequest(BaseModel):
    """Parameters for an SSE-streamed K-Means k-sweep."""

    dataset_id: str
    features: list[str] = Field(min_length=2)
    scaler: Literal["robust", "standard", "minmax", "quantile"] = "robust"
    k_min: int = Field(default=2, ge=2, le=15)
    k_max: int = Field(default=12, ge=3, le=20)
    clip_outliers: bool = True
    algorithm: Literal["auto", "kmeans", "minibatch_kmeans"] = "auto"


class CreateRunRequest(BaseModel):
    """Parameters to train and persist a final K-Means clustering model."""

    dataset_id: str
    features: list[str] = Field(min_length=2)
    scaler: Literal["robust", "standard", "minmax", "quantile"] = "robust"
    k: int = Field(default=5, ge=2, le=20)
    clip_outliers: bool = True
    projection: Literal["umap", "pca"] = "umap"
    algorithm: Literal["auto", "kmeans", "minibatch_kmeans"] = "auto"


class DashboardQueryRequest(BaseModel):
    """Interactive cross-filter payload for querying a clustering run."""

    regions: list[str] = Field(default_factory=list)
    classes: list[str] = Field(default_factory=list)
    iucn: list[str] = Field(default_factory=list)
    habitats: list[str] = Field(default_factory=list)
    clusters: list[int] = Field(default_factory=list)
    species_search: str = ""
    year_min: int | None = None
    year_max: int | None = None
    anomalies_only: bool = False
    fuzz_coords: bool = False
    limit: int = Field(default=50, ge=1, le=500)
    offset: int = Field(default=0, ge=0)
    map_sample_limit: int = Field(default=4000, ge=100, le=15000)


class BriefRequest(BaseModel):
    """Request payload to generate a Groq ecological brief for a cluster or run."""

    cluster_id: int | None = None
