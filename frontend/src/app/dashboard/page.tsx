"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Database } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ClusterRadarChart } from "@/components/charts/ClusterRadarChart";
import { UmapScatterChart } from "@/components/charts/UmapScatterChart";
import { ClusterDossier } from "@/components/dashboard/ClusterDossier";
import { GlobalFilterToolbar } from "@/components/filters/GlobalFilterToolbar";
import { ConservationMap } from "@/components/map/ConservationMap";
import { AnomalyTable } from "@/components/tables/AnomalyTable";
import {
  fetchDatasets,
  fetchRunSummary,
  fetchRuns,
  getExportUrl,
  queryDashboardRun,
} from "@/lib/api-client";
import type { ObservationRow } from "@/lib/types";

export default function DashboardPage() {
  const { data: datasets = [] } = useQuery({ queryKey: ["datasets"], queryFn: fetchDatasets });
  const { data: runs = [], isLoading: runsLoading } = useQuery({
    queryKey: ["runs"],
    queryFn: () => fetchRuns(),
  });

  const [selectedRunId, setSelectedRunId] = useState<string>("");
  const [regionFilter, setRegionFilter] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [iucnFilter, setIucnFilter] = useState("");
  const [habitatFilter, setHabitatFilter] = useState("");
  const [selectedClusters, setSelectedClusters] = useState<number[]>([]);
  const [anomaliesOnly, setAnomaliesOnly] = useState(false);
  const [fuzzCoords, setFuzzCoords] = useState(false);
  const [exportFormat, setExportFormat] = useState<"csv" | "parquet" | "json">("csv");
  const [speciesSearch, setSpeciesSearch] = useState("");
  const [activeClusterDossier, setActiveClusterDossier] = useState<number>(0);
  const [inspectedRow, setInspectedRow] = useState<ObservationRow | null>(null);

  useEffect(() => {
    if (!selectedRunId && runs.length > 0) {
      setSelectedRunId(runs[0].run_id);
    }
  }, [runs, selectedRunId]);

  const { data: runSummary } = useQuery({
    queryKey: ["run-summary", selectedRunId],
    queryFn: () => fetchRunSummary(selectedRunId),
    enabled: Boolean(selectedRunId),
  });

  const filterPayload = useMemo(
    () => ({
      regions: regionFilter ? [regionFilter] : [],
      classes: classFilter ? [classFilter] : [],
      iucn: iucnFilter ? [iucnFilter] : [],
      habitats: habitatFilter ? [habitatFilter] : [],
      clusters: selectedClusters,
      species_search: speciesSearch,
      anomalies_only: anomaliesOnly,
      fuzz_coords: fuzzCoords,
      limit: 60,
      offset: 0,
      map_sample_limit: 4000,
    }),
    [
      regionFilter,
      classFilter,
      iucnFilter,
      habitatFilter,
      selectedClusters,
      speciesSearch,
      anomaliesOnly,
      fuzzCoords,
    ]
  );

  const { data: dashData, isFetching } = useQuery({
    queryKey: ["dashboard-query", selectedRunId, filterPayload],
    queryFn: () => queryDashboardRun(selectedRunId, filterPayload),
    enabled: Boolean(selectedRunId),
  });

  const handleToggleCluster = useCallback((cid: number) => {
    setActiveClusterDossier(cid);
    setSelectedClusters((prev) =>
      prev.includes(cid) ? prev.filter((x) => x !== cid) : [cid]
    );
  }, []);

  const handleResetFilters = () => {
    setRegionFilter("");
    setClassFilter("");
    setIucnFilter("");
    setHabitatFilter("");
    setSelectedClusters([]);
    setAnomaliesOnly(false);
    setSpeciesSearch("");
    setInspectedRow(null);
  };

  if (runsLoading) {
    return (
      <AppShell datasetCount={datasets.length}>
        <div className="p-8 text-sm text-[#B5B2A6]">Loading DuckDB telemetry runs</div>
      </AppShell>
    );
  }

  if (!runSummary || runs.length === 0) {
    return (
      <AppShell datasetCount={datasets.length}>
        <div className="p-8 max-w-xl mx-auto mt-16 rounded-2xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] text-center space-y-4">
          <Database className="w-8 h-8 text-[#8A847A] mx-auto" strokeWidth={1.5} />
          <h2 className="font-headline font-semibold text-xl">No clustering run found</h2>
          <p className="text-sm text-[#B5B2A6]">
            Fetch GBIF wildlife data or upload a CSV/Parquet file, then run K-Means in Clustering
            studio.
          </p>
          <div className="flex justify-center gap-3">
            <Link
              href="/lakehouse"
              className="h-9 inline-flex items-center px-4 rounded-lg bg-[#262421] text-xs font-medium"
            >
              Open data lakehouse
            </Link>
            <Link
              href="/studio"
              className="h-9 inline-flex items-center px-4 rounded-lg bg-[#EA8C42] text-[#161513] text-xs font-medium"
            >
              Open clustering studio
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  const profiles = runSummary.profiles ?? [];
  const activeProfile =
    profiles.find((p) => p.cluster_id === activeClusterDossier) ?? profiles[0];
  const exportUrl = getExportUrl(selectedRunId, exportFormat, fuzzCoords);

  return (
    <AppShell
      activeK={runSummary.k}
      queryMs={dashData?.query_ms}
      datasetCount={datasets.length}
    >
      <GlobalFilterToolbar
        datasets={datasets}
        activeRun={runSummary}
        runs={runs}
        selectedRunId={selectedRunId}
        onSelectRun={setSelectedRunId}
        regionFilter={regionFilter}
        onRegionChange={setRegionFilter}
        classFilter={classFilter}
        onClassChange={setClassFilter}
        iucnFilter={iucnFilter}
        onIucnChange={setIucnFilter}
        habitatFilter={habitatFilter}
        onHabitatChange={setHabitatFilter}
        fuzzCoords={fuzzCoords}
        onToggleFuzz={() => setFuzzCoords((v) => !v)}
        queryMs={dashData?.query_ms}
        onResetFilters={handleResetFilters}
        exportFormat={exportFormat}
        onExportFormatChange={setExportFormat}
        exportUrl={exportUrl}
      />

      <div className="p-4 lg:p-6 space-y-5 max-w-[1600px]">
        {/* Clean 4-Card Stat Strip (Numbers Only) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] p-5 space-y-1.5">
            <div className="text-xs text-[#8A847A]">Filtered observations</div>
            <div className="font-mono-telemetry text-[30px] leading-none font-medium text-[#E9E9D7]">
              {(dashData?.kpis.total_observations ?? 0).toLocaleString()}
            </div>
            <div className="text-xs text-[#B5B2A6]">
              Across {dashData?.kpis.species_count ?? 0} species
            </div>
          </div>

          <div className="rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] p-5 space-y-1.5">
            <div className="text-xs text-[#8A847A]">Active clusters</div>
            <div className="font-mono-telemetry text-[30px] leading-none font-medium text-[#E9E9D7]">
              {runSummary.k}
            </div>
            <div className="text-xs text-[#B5B2A6]">
              {runSummary.algorithm} · {runSummary.scaler} scaler
            </div>
          </div>

          <div className="rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] p-5 space-y-1.5">
            <div className="text-xs text-[#8A847A]">Silhouette score</div>
            <div className="font-mono-telemetry text-[30px] leading-none font-medium text-[#A3BD7A]">
              {runSummary.silhouette.toFixed(3)}
            </div>
            <div className="text-xs text-[#B5B2A6] font-mono-telemetry">
              CH {runSummary.calinski_harabasz.toFixed(0)} · DB {runSummary.davies_bouldin.toFixed(2)}
            </div>
          </div>

          <div className="rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] p-5 space-y-1.5">
            <div className="text-xs text-[#8A847A]">Flagged p95 outliers</div>
            <div className="font-mono-telemetry text-[30px] leading-none font-medium text-[#EA8C42]">
              {(dashData?.kpis.anomaly_count ?? 0).toLocaleString()}
            </div>
            <div className="text-xs text-[#B5B2A6]">
              Mean threat {dashData?.kpis.avg_threat_score ?? 0}/10 · Habitat{" "}
              {dashData?.kpis.avg_habitat_quality ?? 0}/100
            </div>
          </div>
        </div>

        {/* Main Analytical Split Canvas (Map 7 cols / Manifold & Radar 5 cols) */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-7">
            <ConservationMap
              points={dashData?.geo_points ?? []}
              profiles={profiles}
              selectedClusters={selectedClusters}
              onToggleCluster={handleToggleCluster}
              fuzzCoords={fuzzCoords}
            />
          </div>

          <div className="xl:col-span-5 space-y-5">
            <UmapScatterChart
              points={dashData?.scatter_points ?? []}
              projectionMethod={runSummary.projection}
              onSelectCluster={handleToggleCluster}
            />
            <ClusterRadarChart
              profiles={profiles}
              activeCluster={activeClusterDossier}
              onSelectCluster={(cid) => setActiveClusterDossier(cid)}
            />
          </div>
        </div>

        {/* Outlier Queue & Cluster Dossier */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-8">
            <AnomalyTable
              rows={dashData?.table_rows ?? []}
              anomaliesOnly={anomaliesOnly}
              onToggleAnomaliesOnly={() => setAnomaliesOnly((v) => !v)}
              searchQuery={speciesSearch}
              onSearchChange={setSpeciesSearch}
              onInspectRow={(row) => {
                setInspectedRow(row);
                setActiveClusterDossier(row.cluster_id);
              }}
            />
          </div>

          <div className="xl:col-span-4">
            <ClusterDossier
              runId={selectedRunId}
              profile={activeProfile}
              inspectedRow={inspectedRow}
              onFilterToCluster={handleToggleCluster}
              exportCsvUrl={exportUrl}
            />
          </div>
        </div>

        {isFetching ? (
          <div className="fixed bottom-4 right-4 px-3 py-1.5 rounded-lg bg-[#1C1A18] border border-[#E9E9D7]/[0.14] text-xs font-mono-telemetry text-[#B5B2A6] flex items-center gap-2 shadow-lg">
            <span className="w-1.5 h-1.5 rounded-full bg-[#EA8C42]" />
            <span>Querying DuckDB</span>
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}
