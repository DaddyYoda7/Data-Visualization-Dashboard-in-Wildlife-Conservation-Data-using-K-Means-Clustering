"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Play, SlidersHorizontal } from "lucide-react";
import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { SweepDiagnosticsCharts } from "@/components/charts/SweepDiagnosticsCharts";
import {
  createClusteringRun,
  fetchDatasetProfile,
  fetchDatasets,
  streamKSweep,
} from "@/lib/api-client";
import { getClusterColor } from "@/lib/palette";
import type { ClusteringRun, SweepStepEvent } from "@/lib/types";

const DEFAULT_FEATURES = [
  "population_estimate",
  "sighting_frequency",
  "habitat_quality_score",
  "threat_level_score",
  "migration_distance_km",
];

export default function ClusteringStudioPage() {
  const router = useRouter();
  const qc = useQueryClient();

  const { data: datasets = [] } = useQuery({ queryKey: ["datasets"], queryFn: fetchDatasets });
  const [selectedDatasetId, setSelectedDatasetId] = useState("");
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>(DEFAULT_FEATURES);
  const [scaler, setScaler] = useState<"robust" | "standard" | "minmax" | "quantile">("robust");
  const [clipOutliers, setClipOutliers] = useState(true);
  const [projection, setProjection] = useState<"umap" | "pca">("umap");
  const [kMin, setKMin] = useState(2);
  const [kMax, setKMax] = useState(10);
  const [selectedK, setSelectedK] = useState(5);

  const [isSweeping, setIsSweeping] = useState(false);
  const [sweepSteps, setSweepSteps] = useState<SweepStepEvent[]>([]);
  const [recommendedK, setRecommendedK] = useState<number | null>(null);
  const [isApplying, setIsApplying] = useState(false);
  const [appliedRun, setAppliedRun] = useState<ClusteringRun | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedDatasetId && datasets.length > 0) {
      setSelectedDatasetId(datasets[0].dataset_id);
    }
  }, [datasets, selectedDatasetId]);

  const { data: profile } = useQuery({
    queryKey: ["dataset-profile", selectedDatasetId],
    queryFn: () => fetchDatasetProfile(selectedDatasetId),
    enabled: Boolean(selectedDatasetId),
  });

  const handleToggleFeature = (feat: string) => {
    setSelectedFeatures((prev) =>
      prev.includes(feat) ? (prev.length > 2 ? prev.filter((f) => f !== feat) : prev) : [...prev, feat]
    );
  };

  const handleRunSweep = async () => {
    if (!selectedDatasetId) return;
    setErrorMsg(null);
    setIsSweeping(true);
    setSweepSteps([]);
    setRecommendedK(null);

    try {
      await streamKSweep(
        {
          dataset_id: selectedDatasetId,
          features: selectedFeatures,
          scaler,
          k_min: kMin,
          k_max: kMax,
          clip_outliers: clipOutliers,
        },
        (ev) => {
          if (ev.event === "step") {
            setSweepSteps((prev) => [...prev, ev]);
          } else if (ev.event === "complete" && ev.recommended_k) {
            setRecommendedK(ev.recommended_k);
            setSelectedK(ev.recommended_k);
          }
        }
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "k-Sweep failed");
    } finally {
      setIsSweeping(false);
    }
  };

  const handleApplyAndLaunch = async () => {
    if (!selectedDatasetId) return;
    setErrorMsg(null);
    setIsApplying(true);
    try {
      const run = await createClusteringRun({
        dataset_id: selectedDatasetId,
        features: selectedFeatures,
        scaler,
        k: selectedK,
        clip_outliers: clipOutliers,
        projection,
      });
      setAppliedRun(run);
      await qc.invalidateQueries({ queryKey: ["runs"] });
      router.push("/dashboard");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to apply clustering run");
    } finally {
      setIsApplying(false);
    }
  };

  const candidateFeatures = profile?.features ?? DEFAULT_FEATURES;

  return (
    <AppShell activeK={selectedK} datasetCount={datasets.length}>
      {/* Top Pipeline Action Bar */}
      <div className="sticky top-0 z-30 bg-[#12110F]/95 backdrop-blur-md border-b border-[#E9E9D7]/[0.08] px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Select dataset"
            value={selectedDatasetId}
            onChange={(e) => setSelectedDatasetId(e.target.value)}
            className="h-8 bg-[#1C1A18] border border-[#E9E9D7]/[0.1] rounded-lg px-3 text-xs font-mono-telemetry text-[#E9E9D7]"
          >
            {datasets.map((d) => (
              <option key={d.dataset_id} value={d.dataset_id}>
                {d.name} ({d.row_count.toLocaleString()} rows)
              </option>
            ))}
          </select>

          <span className="font-mono-telemetry text-xs text-[#B5B2A6]">
            {isSweeping
              ? "SSE sweep streaming"
              : sweepSteps.length > 0
                ? `Sweep complete · ${sweepSteps.length} k-values`
                : "Ready for k-sweep"}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={isSweeping || !selectedDatasetId}
            onClick={handleRunSweep}
            className="h-9 inline-flex items-center gap-1.5 px-4 rounded-lg bg-[#262421] hover:bg-[#302d29] border border-[#E9E9D7]/[0.12] text-xs font-medium text-[#E9E9D7] disabled:opacity-50 transition-colors duration-150"
          >
            <Play className="w-4 h-4 text-[#A3BD7A]" strokeWidth={1.5} />
            <span>{isSweeping ? "Sweeping..." : `Run k-sweep (${kMin}–${kMax})`}</span>
          </button>

          <button
            type="button"
            disabled={isApplying || !selectedDatasetId}
            onClick={handleApplyAndLaunch}
            className="h-9 inline-flex items-center gap-1.5 px-4 rounded-lg bg-[#EA8C42] hover:bg-[#e18238] active:scale-[0.98] text-xs font-medium text-[#161513] disabled:opacity-50 transition-[background-color,transform] duration-150"
          >
            <span>{isApplying ? "Training model" : `Apply k=${selectedK} and open dashboard`}</span>
            <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start max-w-[1600px]">
        {/* Left Pipeline Workbench */}
        <div className="lg:col-span-4 xl:col-span-3 rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] p-5 space-y-5">
          <div>
            <h2 className="font-headline font-medium text-base text-[#E9E9D7]">
              Pipeline configuration
            </h2>
            <p className="text-xs text-[#8A847A] mt-0.5">
              Select ecological features, scaler, and search range
            </p>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-[#B5B2A6]">
              Feature mask ({selectedFeatures.length} active)
            </div>
            <div className="space-y-1.5">
              {candidateFeatures.map((feat) => {
                const checked = selectedFeatures.includes(feat);
                return (
                  <label
                    key={feat}
                    className={`h-9 flex items-center justify-between px-3 rounded-lg border text-xs cursor-pointer transition-colors duration-150 ${
                      checked
                        ? "bg-[#262421] border-[#E9E9D7]/[0.14] text-[#E9E9D7]"
                        : "bg-[#161513] border-[#E9E9D7]/[0.06] text-[#8A847A]"
                    }`}
                  >
                    <span className="font-mono-telemetry truncate">{feat}</span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleFeature(feat)}
                      className="accent-[#EA8C42]"
                    />
                  </label>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#B5B2A6]">Feature scaler</span>
              <span className="font-mono-telemetry text-[#8A847A]">Outlier resilient</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(["robust", "standard", "minmax", "quantile"] as const).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setScaler(sc)}
                  className={`h-8 px-2 rounded-lg text-xs font-mono-telemetry border capitalize transition-colors duration-150 ${
                    scaler === sc
                      ? "bg-[#EA8C42] text-[#161513] border-[#EA8C42] font-medium"
                      : "bg-[#161513] text-[#B5B2A6] border-[#E9E9D7]/[0.08] hover:text-[#E9E9D7]"
                  }`}
                >
                  {sc}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 pt-3 border-t border-[#E9E9D7]/[0.08]">
            <label className="flex items-center justify-between text-xs cursor-pointer">
              <span className="text-[#E9E9D7]">IQR outlier clipping (1.5×)</span>
              <input
                type="checkbox"
                checked={clipOutliers}
                onChange={(e) => setClipOutliers(e.target.checked)}
                className="accent-[#EA8C42]"
              />
            </label>

            <div className="flex items-center justify-between text-xs">
              <span className="text-[#E9E9D7]">2D projection</span>
              <div className="flex gap-1">
                {(["umap", "pca"] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setProjection(p)}
                    className={`px-2.5 py-1 rounded-md text-xs font-mono-telemetry uppercase transition-colors duration-150 ${
                      projection === p
                        ? "bg-[#262421] border border-[#E9E9D7]/[0.16] text-[#E9E9D7] font-medium"
                        : "bg-[#161513] text-[#8A847A]"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-3 border-t border-[#E9E9D7]/[0.08]">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#B5B2A6]">Target clusters (k)</span>
              <span className="font-mono-telemetry text-[#EA8C42] font-medium">
                k = {selectedK}
              </span>
            </div>
            <input
              type="range"
              min={2}
              max={12}
              value={selectedK}
              onChange={(e) => setSelectedK(Number(e.target.value))}
              className="w-full accent-[#EA8C42]"
            />
            <div className="grid grid-cols-2 gap-2 text-xs font-mono-telemetry">
              <div>
                <label className="text-[#8A847A] block">Sweep min</label>
                <input
                  type="number"
                  min={2}
                  max={8}
                  value={kMin}
                  onChange={(e) => setKMin(Number(e.target.value))}
                  className="w-full h-8 mt-1 bg-[#161513] border border-[#E9E9D7]/[0.1] rounded-lg px-2 text-[#E9E9D7]"
                />
              </div>
              <div>
                <label className="text-[#8A847A] block">Sweep max</label>
                <input
                  type="number"
                  min={4}
                  max={15}
                  value={kMax}
                  onChange={(e) => setKMax(Number(e.target.value))}
                  className="w-full h-8 mt-1 bg-[#161513] border border-[#E9E9D7]/[0.1] rounded-lg px-2 text-[#E9E9D7]"
                />
              </div>
            </div>
          </div>

          {errorMsg ? (
            <div className="p-3 rounded-lg bg-[#E05A47]/15 border border-[#E05A47]/40 text-xs text-[#F29C8E]">
              {errorMsg}
            </div>
          ) : null}
        </div>

        {/* Right Analytical Diagnostics Area */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-5">
          {sweepSteps.length > 0 ? (
            <SweepDiagnosticsCharts
              steps={sweepSteps}
              recommendedK={recommendedK}
              selectedK={selectedK}
              onSelectK={setSelectedK}
            />
          ) : (
            <div className="rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] p-8 text-center space-y-3">
              <SlidersHorizontal className="w-6 h-6 text-[#8A847A] mx-auto" strokeWidth={1.5} />
              <h3 className="font-headline font-medium text-base text-[#E9E9D7]">
                Run SSE k-sweep to compare cluster metrics
              </h3>
              <p className="text-xs text-[#B5B2A6] max-w-lg mx-auto">
                Click <strong>Run k-sweep</strong> above to evaluate Elbow inertia (KneeLocator),
                Silhouette, Calinski-Harabasz, and Davies-Bouldin on{" "}
                <span className="font-mono-telemetry text-[#E9E9D7]">
                  {profile?.name ?? "selected dataset"}
                </span>
              </p>
            </div>
          )}

          {appliedRun?.profiles ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {appliedRun.profiles.map((p) => (
                <div
                  key={p.cluster_id}
                  className="rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="font-mono-telemetry text-xs font-medium"
                      style={{ color: getClusterColor(p.cluster_id) }}
                    >
                      C{p.cluster_id} · {p.record_count.toLocaleString()} rows
                    </span>
                    <CheckCircle2 className="w-4 h-4 text-[#A3BD7A]" strokeWidth={1.5} />
                  </div>
                  <div className="text-sm font-medium text-[#E9E9D7]">{p.semantic_label}</div>
                </div>
              ))}
            </div>
          ) : profile ? (
            <div className="rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] p-5">
              <h3 className="font-headline font-medium text-sm mb-3 text-[#E9E9D7]">
                Feature distribution scorecard ({profile.row_count.toLocaleString()} valid rows)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono-telemetry">
                  <thead className="border-b border-[#E9E9D7]/[0.08] text-[#8A847A]">
                    <tr>
                      <th className="py-2 pr-4 font-medium">Feature</th>
                      <th className="py-2 pr-4 font-medium">Nulls</th>
                      <th className="py-2 pr-4 font-medium">Min</th>
                      <th className="py-2 pr-4 font-medium">Median</th>
                      <th className="py-2 pr-4 font-medium">Mean</th>
                      <th className="py-2 font-medium">Max</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9E9D7]/[0.06]">
                    {profile.feature_stats.map((st) => (
                      <tr key={st.feature} className="hover:bg-[#262421]/40">
                        <td className="py-2.5 pr-4 text-[#E9E9D7]">{st.feature}</td>
                        <td className="py-2.5 pr-4 text-[#B5B2A6]">{st.null_count}</td>
                        <td className="py-2.5 pr-4 text-[#B5B2A6]">{st.min}</td>
                        <td className="py-2.5 pr-4 text-[#B5B2A6]">{st.median}</td>
                        <td className="py-2.5 pr-4 text-[#B5B2A6]">{st.mean}</td>
                        <td className="py-2.5 text-[#EA8C42]">{st.max}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </AppShell>
  );
}
