"use client";

import { Download, RotateCcw, ShieldCheck } from "lucide-react";
import React from "react";
import type { ClusteringRun, DatasetMeta } from "@/lib/types";

interface GlobalFilterToolbarProps {
  datasets: DatasetMeta[];
  activeRun: ClusteringRun;
  runs: ClusteringRun[];
  selectedRunId: string;
  onSelectRun: (runId: string) => void;
  regionFilter: string;
  onRegionChange: (v: string) => void;
  classFilter: string;
  onClassChange: (v: string) => void;
  iucnFilter: string;
  onIucnChange: (v: string) => void;
  habitatFilter: string;
  onHabitatChange: (v: string) => void;
  fuzzCoords: boolean;
  onToggleFuzz: () => void;
  queryMs?: number;
  onResetFilters: () => void;
  exportFormat: "csv" | "parquet" | "json";
  onExportFormatChange: (fmt: "csv" | "parquet" | "json") => void;
  exportUrl: string;
}

export function GlobalFilterToolbar({
  datasets,
  activeRun,
  runs,
  selectedRunId,
  onSelectRun,
  regionFilter,
  onRegionChange,
  classFilter,
  onClassChange,
  iucnFilter,
  onIucnChange,
  habitatFilter,
  onHabitatChange,
  fuzzCoords,
  onToggleFuzz,
  queryMs,
  onResetFilters,
  exportFormat,
  onExportFormatChange,
  exportUrl,
}: GlobalFilterToolbarProps) {
  const dsName =
    datasets.find((d) => d.dataset_id === activeRun.dataset_id)?.name ?? activeRun.dataset_id;
  const opts = activeRun.filter_options ?? {};

  const selectCls =
    "h-8 bg-[#1C1A18] border border-[#E9E9D7]/[0.1] rounded-lg px-2.5 text-xs text-[#E9E9D7] focus:outline-none focus:border-[#EA8C42] max-w-[170px] transition-colors duration-150";

  return (
    <div className="sticky top-0 z-30 bg-[#12110F]/95 backdrop-blur-md border-b border-[#E9E9D7]/[0.08] px-4 lg:px-6 py-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-2 text-xs text-[#B5B2A6]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#A3BD7A]" />
            <span>{dsName}</span>
          </span>

          <select
            aria-label="Active clustering run"
            value={selectedRunId}
            onChange={(e) => onSelectRun(e.target.value)}
            className="h-8 bg-[#1C1A18] border border-[#E9E9D7]/[0.14] rounded-lg px-2.5 text-xs font-mono-telemetry text-[#E9E9D7] focus:outline-none focus:border-[#EA8C42]"
          >
            {runs.map((r) => (
              <option key={r.run_id} value={r.run_id}>
                k={r.k} · Silhouette {r.silhouette.toFixed(3)} · {r.scaler}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-telemetry text-xs px-2.5 py-1 rounded-md bg-[#1C1A18] border border-[#E9E9D7]/[0.08] text-[#B5B2A6]">
            DuckDB {queryMs ?? "--"} ms
          </span>

          <button
            type="button"
            onClick={onToggleFuzz}
            className={`h-8 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs border active:scale-[0.98] transition-[background-color,border-color,color,transform] duration-150 ${
              fuzzCoords
                ? "bg-[#262421] border-[#A3BD7A]/50 text-[#E9E9D7]"
                : "bg-[#1C1A18] border-[#E9E9D7]/[0.08] text-[#B5B2A6] hover:text-[#E9E9D7]"
            }`}
            title="Apply ±0.05° spatial jitter to protect exact endangered species coordinates"
          >
            <ShieldCheck
              className={`w-4 h-4 ${fuzzCoords ? "text-[#A3BD7A]" : "text-[#8A847A]"}`}
              strokeWidth={1.5}
            />
            <span>Safe fuzzing (±0.05°)</span>
          </button>

          <div className="inline-flex items-center">
            <select
              aria-label="Export format"
              value={exportFormat}
              onChange={(e) => onExportFormatChange(e.target.value as "csv" | "parquet" | "json")}
              className="h-8 bg-[#1C1A18] border border-r-0 border-[#E9E9D7]/[0.12] rounded-l-lg px-2 text-xs font-mono-telemetry text-[#E9E9D7] focus:outline-none"
            >
              <option value="csv">CSV</option>
              <option value="parquet">Parquet</option>
              <option value="json">JSON</option>
            </select>
            <a
              href={exportUrl}
              className="h-8 inline-flex items-center gap-1.5 px-3 rounded-r-lg bg-[#EA8C42] hover:bg-[#e18238] active:scale-[0.98] text-[#161513] font-medium text-xs transition-[background-color,transform] duration-150"
            >
              <Download className="w-4 h-4" strokeWidth={1.5} />
              <span>Export</span>
            </a>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Filter by region"
          value={regionFilter}
          onChange={(e) => onRegionChange(e.target.value)}
          className={selectCls}
        >
          <option value="">Region: All</option>
          {(opts.region ?? []).map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by taxonomic class"
          value={classFilter}
          onChange={(e) => onClassChange(e.target.value)}
          className={selectCls}
        >
          <option value="">Taxon: All classes</option>
          {(opts.taxonomic_class ?? []).map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by IUCN status"
          value={iucnFilter}
          onChange={(e) => onIucnChange(e.target.value)}
          className={selectCls}
        >
          <option value="">IUCN: All categories</option>
          {(opts.iucn_status ?? []).map((s) => (
            <option key={s} value={s}>
              IUCN: {s}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by habitat type"
          value={habitatFilter}
          onChange={(e) => onHabitatChange(e.target.value)}
          className={selectCls}
        >
          <option value="">Habitat: All biomes</option>
          {(opts.habitat_type ?? []).map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={onResetFilters}
          className="h-8 inline-flex items-center gap-1.5 px-3 rounded-lg bg-[#1C1A18] hover:bg-[#262421] border border-[#E9E9D7]/[0.08] text-xs text-[#B5B2A6] hover:text-[#E9E9D7] active:scale-[0.98] transition-[background-color,color,transform] duration-150"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#8A847A]" strokeWidth={1.5} />
          <span>Reset</span>
        </button>
      </div>
    </div>
  );
}
