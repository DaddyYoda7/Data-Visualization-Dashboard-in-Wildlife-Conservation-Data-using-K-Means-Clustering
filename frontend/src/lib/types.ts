/** Shared TypeScript interfaces matching FastAPI Pydantic v2 responses */

export interface DatasetMeta {
  dataset_id: string;
  name: string;
  source_type: string;
  row_count: number;
  quarantined_count: number;
  feature_columns: string[];
  parquet_path: string;
  quarantine_path: string | null;
  created_at: string;
}

export interface FeatureStat {
  feature: string;
  null_count: number;
  min: number;
  mean: number;
  median: number;
  max: number;
}

export interface DatasetProfile {
  dataset_id: string;
  name: string;
  row_count: number;
  quarantined_count: number;
  features: string[];
  feature_stats: FeatureStat[];
  filter_options: Record<string, string[]>;
}

export interface ClusterProfile {
  cluster_id: number;
  semantic_label: string;
  record_count: number;
  centroid_raw: Record<string, number>;
  centroid_scaled: Record<string, number>;
  dominant_threat: string;
  dominant_habitat: string;
  dominant_iucn: string;
  p95_distance: number;
}

export interface ClusteringRun {
  run_id: string;
  dataset_id: string;
  features: string[];
  scaler: string;
  algorithm: string;
  k: number;
  inertia: number;
  silhouette: number;
  calinski_harabasz: number;
  davies_bouldin: number;
  projection: string;
  created_at: string;
  profiles?: ClusterProfile[];
  filter_options?: Record<string, string[]>;
}

export interface SweepStepEvent {
  event: "step" | "complete";
  k?: number;
  algorithm?: string;
  inertia?: number;
  silhouette?: number;
  calinski_harabasz?: number;
  davies_bouldin?: number;
  recommended_k?: number;
  elbow_knee_k?: number;
  peak_silhouette_k?: number;
  peak_silhouette?: number;
}

export interface GeoPoint {
  record_id: string;
  species_name: string;
  scientific_name: string;
  iucn_status: string;
  cluster_id: number;
  latitude: number;
  longitude: number;
  threat_level_score: number;
  habitat_quality_score: number;
  population_estimate: number;
  centroid_distance: number;
  is_anomaly: boolean;
  region: string;
  primary_threat: string;
}

export interface ScatterPoint {
  record_id: string;
  species_name: string;
  iucn_status: string;
  cluster_id: number;
  x: number;
  y: number;
  centroid_distance: number;
  is_anomaly: boolean;
  threat_level_score: number;
  habitat_quality_score: number;
  region: string;
}

export interface ObservationRow {
  record_id: string;
  species_name: string;
  scientific_name: string;
  taxonomic_class: string;
  iucn_status: string;
  cluster_id: number;
  centroid_distance: number;
  is_anomaly: boolean;
  region: string;
  country: string;
  primary_threat: string;
  habitat_type: string;
  threat_level_score: number;
  habitat_quality_score: number;
  population_estimate: number;
  latitude: number | null;
  longitude: number | null;
  observed_date: string;
}

export interface DashboardQueryResponse {
  query_ms: number;
  features: string[];
  kpis: {
    total_observations: number;
    anomaly_count: number;
    species_count: number;
    avg_threat_score: number;
    avg_habitat_quality: number;
  };
  geo_points: GeoPoint[];
  scatter_points: ScatterPoint[];
  cluster_breakdown: Array<{
    cluster_id: number;
    count: number;
    anomaly_count: number;
    avg_threat: number;
    avg_habitat: number;
    avg_population: number;
    avg_sighting: number;
    avg_migration: number;
  }>;
  table_rows: ObservationRow[];
}

export interface DashboardFilterPayload {
  regions: string[];
  classes: string[];
  iucn: string[];
  habitats: string[];
  clusters: number[];
  species_search: string;
  anomalies_only: boolean;
  fuzz_coords: boolean;
  limit: number;
  offset: number;
  map_sample_limit: number;
}
