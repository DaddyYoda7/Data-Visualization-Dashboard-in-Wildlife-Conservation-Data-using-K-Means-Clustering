"use client";

import type { EChartsOption } from "echarts";
import React, { useMemo, useRef } from "react";
import {
  ensureGsapRegistered,
  gsap,
  prefersReducedMotion,
  useIsomorphicLayoutEffect,
} from "@/lib/gsap-setup";
import type { SweepStepEvent } from "@/lib/types";
import { EChartBox } from "./EChartBox";

interface SweepDiagnosticsChartsProps {
  steps: SweepStepEvent[];
  recommendedK: number | null;
  selectedK: number;
  onSelectK: (k: number) => void;
}

export function SweepDiagnosticsCharts({
  steps,
  recommendedK,
  selectedK,
  onSelectK,
}: SweepDiagnosticsChartsProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useIsomorphicLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    ensureGsapRegistered();
    if (prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      gsap.from("[data-sweep-card]", {
        y: 18,
        opacity: 0,
        duration: 0.5,
        stagger: 0.09,
        ease: "power3.out",
        clearProps: "transform,opacity",
      });
    }, el);

    return () => ctx.revert();
  }, []);

  const kLabels = useMemo(() => steps.map((s) => `k=${s.k}`), [steps]);

  const elbowOption = useMemo<EChartsOption>(
    () => ({
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "#1C1A18",
        borderColor: "rgba(233,233,215,0.14)",
        textStyle: { color: "#E9E9D7", fontSize: 12 },
      },
      grid: { left: 56, right: 20, top: 28, bottom: 28 },
      xAxis: {
        type: "category",
        data: kLabels,
        axisLabel: { color: "#B5B2A6", fontSize: 11 },
        axisLine: { lineStyle: { color: "rgba(233,233,215,0.12)" } },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: "rgba(233,233,215,0.06)" } },
        axisLabel: { color: "#8A847A", fontSize: 10 },
      },
      series: [
        {
          name: "WCSS / Inertia",
          type: "line",
          smooth: 0.25,
          symbolSize: 8,
          lineStyle: { color: "#EA8C42", width: 2.2 },
          itemStyle: {
            color: (params: unknown) => {
              const p = params as { dataIndex?: number };
              const kVal = steps[p.dataIndex ?? 0]?.k;
              if (kVal === selectedK) return "#EA8C42";
              if (kVal === recommendedK) return "#A3BD7A";
              return "#E9E9D7";
            },
          },
          areaStyle: { color: "rgba(234, 140, 66, 0.08)" },
          data: steps.map((s) => s.inertia ?? 0),
        },
      ],
    }),
    [kLabels, steps, selectedK, recommendedK]
  );

  const metricsOption = useMemo<EChartsOption>(
    () => ({
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "#1C1A18",
        borderColor: "rgba(233,233,215,0.14)",
        textStyle: { color: "#E9E9D7", fontSize: 12 },
      },
      legend: {
        top: 0,
        textStyle: { color: "#B5B2A6", fontSize: 11 },
      },
      grid: { left: 48, right: 48, top: 34, bottom: 28 },
      xAxis: {
        type: "category",
        data: kLabels,
        axisLabel: { color: "#B5B2A6", fontSize: 11 },
        axisLine: { lineStyle: { color: "rgba(233,233,215,0.12)" } },
      },
      yAxis: [
        {
          type: "value",
          name: "Sil / DB",
          nameTextStyle: { color: "#8A847A", fontSize: 10 },
          splitLine: { lineStyle: { color: "rgba(233,233,215,0.06)" } },
          axisLabel: { color: "#8A847A", fontSize: 10 },
        },
        {
          type: "value",
          name: "Calinski-H",
          nameTextStyle: { color: "#8A847A", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#8A847A", fontSize: 10 },
        },
      ],
      series: [
        {
          name: "Silhouette",
          type: "line",
          smooth: 0.25,
          symbolSize: 8,
          lineStyle: { color: "#A3BD7A", width: 2.2 },
          itemStyle: { color: "#A3BD7A" },
          data: steps.map((s) => s.silhouette ?? 0),
        },
        {
          name: "Davies-Bouldin",
          type: "line",
          smooth: 0.25,
          symbolSize: 6,
          lineStyle: { color: "#E05A47", width: 1.8, type: "dashed" },
          itemStyle: { color: "#E05A47" },
          data: steps.map((s) => s.davies_bouldin ?? 0),
        },
        {
          name: "Calinski-Harabasz",
          type: "line",
          yAxisIndex: 1,
          smooth: 0.25,
          symbolSize: 6,
          lineStyle: { color: "#B5B2A6", width: 1.6 },
          itemStyle: { color: "#B5B2A6" },
          data: steps.map((s) => s.calinski_harabasz ?? 0),
        },
      ],
    }),
    [kLabels, steps]
  );

  return (
    <div ref={containerRef} className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      <div data-sweep-card className="rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] p-4">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h3 className="font-headline font-medium text-sm text-[#E9E9D7]">
              Elbow method curve (WCSS / Inertia)
            </h3>
            <p className="text-xs text-[#8A847A]">
              Click any point to select k · KneeLocator suggests{" "}
              <span className="text-[#EA8C42] font-mono-telemetry font-medium">
                k={recommendedK ?? selectedK}
              </span>
            </p>
          </div>
          <span className="font-mono-telemetry text-xs px-2 py-0.5 rounded-md bg-[#262421] text-[#EA8C42] border border-[#E9E9D7]/[0.08]">
            k={selectedK}
          </span>
        </div>
        <EChartBox
          option={elbowOption}
          className="h-64 w-full"
          onPointClick={(p: unknown) => {
            const idx = (p as { dataIndex?: number }).dataIndex;
            if (typeof idx === "number" && steps[idx]?.k) onSelectK(steps[idx].k!);
          }}
        />
      </div>

      <div data-sweep-card className="rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] p-4">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h3 className="font-headline font-medium text-sm text-[#E9E9D7]">
              Multi-metric validation matrix
            </h3>
            <p className="text-xs text-[#8A847A]">
              Higher Silhouette and Calinski-Harabasz, lower Davies-Bouldin indicate tighter clusters
            </p>
          </div>
        </div>
        <EChartBox
          option={metricsOption}
          className="h-64 w-full"
          onPointClick={(p: unknown) => {
            const idx = (p as { dataIndex?: number }).dataIndex;
            if (typeof idx === "number" && steps[idx]?.k) onSelectK(steps[idx].k!);
          }}
        />
      </div>
    </div>
  );
}
