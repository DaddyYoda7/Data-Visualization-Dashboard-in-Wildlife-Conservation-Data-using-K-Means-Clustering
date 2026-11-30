"use client";

import type { EChartsOption } from "echarts";
import React, { useMemo, useState } from "react";
import { getClusterColor } from "@/lib/palette";
import type { ScatterPoint } from "@/lib/types";
import { EChartBox } from "./EChartBox";

interface UmapScatterChartProps {
  points: ScatterPoint[];
  projectionMethod: string;
  onSelectCluster: (cid: number) => void;
}

export function UmapScatterChart({
  points,
  projectionMethod,
  onSelectCluster,
}: UmapScatterChartProps) {
  const [highlightAnomalies, setHighlightAnomalies] = useState(true);

  const option = useMemo<EChartsOption>(() => {
    const byCluster = new Map<number, ScatterPoint[]>();
    for (const pt of points) {
      const list = byCluster.get(pt.cluster_id) ?? [];
      list.push(pt);
      byCluster.set(pt.cluster_id, list);
    }

    const series: EChartsOption["series"] = Array.from(byCluster.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([cid, pts]) => ({
        name: `Cluster C${cid}`,
        type: "scatter",
        large: true,
        largeThreshold: 1200,
        symbolSize: 6,
        itemStyle: {
          color: getClusterColor(cid),
          opacity: 0.78,
        },
        data: pts.map((p) => ({
          value: [p.x, p.y, p.species_name, p.iucn_status, p.centroid_distance, cid],
        })),
      }));

    if (highlightAnomalies) {
      const outliers = points.filter((p) => p.is_anomaly);
      if (outliers.length > 0) {
        series.push({
          name: "p95 outliers",
          type: "scatter",
          symbol: "diamond",
          symbolSize: 8,
          itemStyle: {
            color: "#E05A47",
            borderColor: "#E9E9D7",
            borderWidth: 1,
          },
          data: outliers.map((p) => ({
            value: [p.x, p.y, p.species_name, p.iucn_status, p.centroid_distance, p.cluster_id],
          })),
        });
      }
    }

    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "item",
        backgroundColor: "#1C1A18",
        borderColor: "rgba(233,233,215,0.14)",
        textStyle: { color: "#E9E9D7", fontSize: 12 },
        formatter: (params: unknown) => {
          const p = params as { value?: unknown[] };
          const v = p.value ?? [];
          return `<strong>${v[2] ?? ""}</strong> (${v[3] ?? ""})<br/>Cluster C${v[5]} · Dist ${Number(v[4] ?? 0).toFixed(2)}`;
        },
      },
      grid: { left: 36, right: 16, top: 20, bottom: 26 },
      xAxis: {
        type: "value",
        splitLine: { lineStyle: { color: "rgba(233,233,215,0.06)" } },
        axisLabel: { color: "#8A847A", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: "rgba(233,233,215,0.06)" } },
        axisLabel: { color: "#8A847A", fontSize: 10 },
      },
      series,
    };
  }, [points, highlightAnomalies]);

  return (
    <div className="rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] p-4 flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-2">
        <div>
          <h3 className="font-headline font-medium text-sm text-[#E9E9D7]">
            2D {projectionMethod.toUpperCase()} feature manifold
          </h3>
          <p className="text-xs text-[#8A847A]">
            Select any cluster point to filter dashboard
          </p>
        </div>
        <button
          type="button"
          onClick={() => setHighlightAnomalies((v) => !v)}
          className={`px-2.5 py-1 rounded-md text-xs font-mono-telemetry border transition-colors duration-150 ${
            highlightAnomalies
              ? "bg-[#262421] border-[#E05A47]/50 text-[#F29C8E]"
              : "bg-[#12110F] border-[#E9E9D7]/[0.08] text-[#8A847A]"
          }`}
        >
          {highlightAnomalies ? "Outliers ON" : "Outliers OFF"}
        </button>
      </div>
      <EChartBox
        option={option}
        className="h-56 w-full"
        onPointClick={(params: unknown) => {
          const p = params as { value?: unknown[] };
          const cid = Number(p.value?.[5]);
          if (!Number.isNaN(cid)) onSelectCluster(cid);
        }}
      />
    </div>
  );
}
