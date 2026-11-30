"use client";

import type { EChartsOption } from "echarts";
import React, { useMemo } from "react";
import { getClusterColor } from "@/lib/palette";
import type { ClusterProfile } from "@/lib/types";
import { EChartBox } from "./EChartBox";

interface ClusterRadarChartProps {
  profiles: ClusterProfile[];
  activeCluster: number;
  onSelectCluster: (cid: number) => void;
}

const AXIS_LABELS: Array<{ key: string; label: string }> = [
  { key: "population_estimate", label: "Population" },
  { key: "sighting_frequency", label: "Sighting freq" },
  { key: "habitat_quality_score", label: "Habitat quality" },
  { key: "threat_level_score", label: "Threat score" },
  { key: "migration_distance_km", label: "Migration span" },
];

export function ClusterRadarChart({
  profiles,
  activeCluster,
  onSelectCluster,
}: ClusterRadarChartProps) {
  const option = useMemo<EChartsOption>(() => {
    const indicators = AXIS_LABELS.map((ax) => ({
      name: ax.label,
      min: -2.5,
      max: 2.5,
    }));

    const seriesData = profiles.map((p) => {
      const isFocused = p.cluster_id === activeCluster;
      return {
        name: `C${p.cluster_id}`,
        value: AXIS_LABELS.map((ax) => Number(p.centroid_scaled[ax.key] ?? 0)),
        lineStyle: {
          color: getClusterColor(p.cluster_id),
          width: isFocused ? 2.4 : 1.2,
          opacity: isFocused ? 1 : 0.4,
        },
        areaStyle: {
          color: getClusterColor(p.cluster_id),
          opacity: isFocused ? 0.22 : 0.03,
        },
        itemStyle: { color: getClusterColor(p.cluster_id) },
      };
    });

    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "item",
        backgroundColor: "#1C1A18",
        borderColor: "rgba(233,233,215,0.14)",
        textStyle: { color: "#E9E9D7", fontSize: 11 },
      },
      radar: {
        indicator: indicators,
        radius: "66%",
        splitNumber: 4,
        axisName: { color: "#B5B2A6", fontSize: 10 },
        splitArea: { areaStyle: { color: ["rgba(28,26,24,0.4)", "rgba(18,17,15,0.2)"] } },
        splitLine: { lineStyle: { color: "rgba(233,233,215,0.08)" } },
        axisLine: { lineStyle: { color: "rgba(233,233,215,0.08)" } },
      },
      series: [{ type: "radar", data: seriesData }],
    };
  }, [profiles, activeCluster]);

  return (
    <div className="rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] p-4 flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div>
          <h3 className="font-headline font-medium text-sm text-[#E9E9D7]">
            Cluster morphometry radar (z-score)
          </h3>
          <p className="text-xs text-[#8A847A]">Normalized feature centroid signatures</p>
        </div>
        <div className="flex items-center gap-1">
          {profiles.map((p) => (
            <button
              key={p.cluster_id}
              type="button"
              onClick={() => onSelectCluster(p.cluster_id)}
              className={`px-2 py-0.5 rounded-md text-xs font-mono-telemetry border transition-colors duration-150 ${
                activeCluster === p.cluster_id
                  ? "bg-[#EA8C42] text-[#161513] border-[#EA8C42] font-medium"
                  : "bg-[#12110F] text-[#B5B2A6] border-[#E9E9D7]/[0.08] hover:text-[#E9E9D7]"
              }`}
            >
              C{p.cluster_id}
            </button>
          ))}
        </div>
      </div>
      <EChartBox option={option} className="h-56 w-full" />
    </div>
  );
}
