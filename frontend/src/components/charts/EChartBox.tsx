"use client";

import * as echarts from "echarts";
import type { EChartsOption } from "echarts";
import React, { useEffect, useRef } from "react";

interface EChartBoxProps {
  option: EChartsOption;
  className?: string;
  onPointClick?: (params: unknown) => void;
}

export function EChartBox({ option, className = "h-72 w-full", onPointClick }: EChartBoxProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const instance = echarts.init(el, undefined, { renderer: "canvas" });
    chartRef.current = instance;

    const ro = new ResizeObserver(() => {
      instance.resize();
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      instance.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.setOption(option, { notMerge: true });
  }, [option]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !onPointClick) return;
    chart.off("click");
    chart.on("click", onPointClick);
    return () => {
      chart.off("click");
    };
  }, [onPointClick]);

  return <div ref={containerRef} className={className} />;
}
