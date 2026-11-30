/** Typed API client & SSE streaming helper for BioCluster FastAPI backend */

import type {
  ClusteringRun,
  DashboardFilterPayload,
  DashboardQueryResponse,
  DatasetMeta,
  DatasetProfile,
  SweepStepEvent,
} from "./types";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000/api/v1";

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API ${res.status}: ${text}`);
  }
  return (await res.json()) as T;
}

export async function fetchDatasets(): Promise<DatasetMeta[]> {
  const data = await apiFetch<{ datasets: DatasetMeta[] }>("/datasets");
  return data.datasets;
}

export async function fetchDatasetProfile(datasetId: string): Promise<DatasetProfile> {
  return apiFetch<DatasetProfile>(`/datasets/${encodeURIComponent(datasetId)}/profile`);
}

export async function fetchGbifDataset(perSpecies = 250, refresh = false): Promise<DatasetMeta> {
  return apiFetch<DatasetMeta>("/datasets/fetch-gbif", {
    method: "POST",
    body: JSON.stringify({ per_species: perSpecies, refresh }),
  });
}

export async function uploadDatasetFile(file: File, datasetName?: string): Promise<DatasetMeta> {
  const form = new FormData();
  form.append("file", file);
  if (datasetName) form.append("dataset_name", datasetName);
  return apiFetch<DatasetMeta>("/datasets/upload", { method: "POST", body: form });
}

export async function fetchRuns(datasetId?: string): Promise<ClusteringRun[]> {
  const qs = datasetId ? `?dataset_id=${encodeURIComponent(datasetId)}` : "";
  const data = await apiFetch<{ runs: ClusteringRun[] }>(`/clustering/runs${qs}`);
  return data.runs;
}

export async function fetchRunSummary(runId: string): Promise<ClusteringRun> {
  return apiFetch<ClusteringRun>(`/clustering/runs/${encodeURIComponent(runId)}/summary`);
}

export async function createClusteringRun(payload: {
  dataset_id: string;
  features: string[];
  scaler: string;
  k: number;
  clip_outliers: boolean;
  projection: string;
}): Promise<ClusteringRun> {
  return apiFetch<ClusteringRun>("/clustering/runs", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function queryDashboardRun(
  runId: string,
  filters: DashboardFilterPayload
): Promise<DashboardQueryResponse> {
  return apiFetch<DashboardQueryResponse>(
    `/clustering/runs/${encodeURIComponent(runId)}/query`,
    { method: "POST", body: JSON.stringify(filters) }
  );
}

export function getExportUrl(runId: string, fmt: "csv" | "parquet" | "json", fuzzCoords: boolean): string {
  return `${API_BASE}/clustering/runs/${encodeURIComponent(runId)}/export?fmt=${fmt}&fuzz_coords=${fuzzCoords}`;
}

export async function generateClusterBrief(
  runId: string,
  clusterId?: number
): Promise<{ model: string; cluster_id: number | null; brief: string }> {
  return apiFetch(`/clustering/runs/${encodeURIComponent(runId)}/brief`, {
    method: "POST",
    body: JSON.stringify({ cluster_id: clusterId ?? null }),
  });
}

export async function streamKSweep(
  payload: {
    dataset_id: string;
    features: string[];
    scaler: string;
    k_min: number;
    k_max: number;
    clip_outliers: boolean;
  },
  onEvent: (ev: SweepStepEvent) => void
): Promise<void> {
  const res = await fetch(`${API_BASE}/clustering/sweep`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok || !res.body) {
    throw new Error(`Sweep failed with status ${res.status}`);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split(/\r?\n\r?\n/);
    buffer = blocks.pop() ?? "";
    for (const block of blocks) {
      const dataLine = block
        .split(/\r?\n/)
        .find((line) => line.startsWith("data:"));
      if (!dataLine) continue;
      const jsonStr = dataLine.slice(5).trim();
      if (jsonStr) {
        onEvent(JSON.parse(jsonStr) as SweepStepEvent);
      }
    }
  }
}
