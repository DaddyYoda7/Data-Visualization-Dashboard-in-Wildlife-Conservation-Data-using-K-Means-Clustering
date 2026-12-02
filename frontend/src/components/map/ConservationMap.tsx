"use client";

import maplibregl from "maplibre-gl";
import { Compass, Layers, LocateFixed, Maximize2, Minus, Plus, ShieldAlert } from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ensureGsapRegistered,
  gsap,
  prefersReducedMotion,
  useIsomorphicLayoutEffect,
} from "@/lib/gsap-setup";
import { getClusterColor } from "@/lib/palette";
import type { ClusterProfile, GeoPoint } from "@/lib/types";

interface ConservationMapProps {
  points: GeoPoint[];
  profiles: ClusterProfile[];
  selectedClusters: number[];
  onToggleCluster: (cid: number) => void;
  fuzzCoords: boolean;
}

type LayerMode = "scatter" | "heatmap" | "anomalies";

const DARK_RASTER_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    "esri-dark-gray": {
      type: "raster",
      tiles: [
        "https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      maxzoom: 16,
      attribution: "© Esri, HERE, Garmin, OpenStreetMap contributors",
    },
  },
  layers: [
    {
      id: "esri-dark-gray-base",
      type: "raster",
      source: "esri-dark-gray",
      paint: {
        "raster-saturation": -0.25,
        "raster-brightness-max": 0.92,
      },
    },
  ],
};

export function ConservationMap({
  points,
  profiles,
  selectedClusters,
  onToggleCluster,
  fuzzCoords,
}: ConservationMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [layerMode, setLayerMode] = useState<LayerMode>("scatter");
  const [hovered, setHovered] = useState<GeoPoint | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const tooltipRef = useRef<HTMLDivElement | null>(null);

  useIsomorphicLayoutEffect(() => {
    if (!hovered || !tooltipRef.current) return;
    ensureGsapRegistered();
    if (prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      gsap.from(tooltipRef.current, {
        y: 8,
        opacity: 0,
        duration: 0.22,
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
    }, tooltipRef);

    return () => ctx.revert();
  }, [hovered?.record_id]);

  const geojson = useMemo(() => {
    const filtered =
      layerMode === "anomalies" ? points.filter((p) => p.is_anomaly) : points;
    return {
      type: "FeatureCollection" as const,
      features: filtered.map((p) => ({
        type: "Feature" as const,
        geometry: {
          type: "Point" as const,
          coordinates: [p.longitude, p.latitude],
        },
        properties: {
          record_id: p.record_id,
          species_name: p.species_name,
          scientific_name: p.scientific_name,
          iucn_status: p.iucn_status,
          cluster_id: p.cluster_id,
          color: getClusterColor(p.cluster_id),
          threat_level_score: p.threat_level_score,
          habitat_quality_score: p.habitat_quality_score,
          population_estimate: p.population_estimate,
          centroid_distance: p.centroid_distance,
          is_anomaly: p.is_anomaly ? 1 : 0,
          region: p.region,
          primary_threat: p.primary_threat,
        },
      })),
    };
  }, [points, layerMode]);

  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el || mapRef.current) return;

    const map = new maplibregl.Map({
      container: el,
      style: DARK_RASTER_STYLE,
      center: [18, 10],
      zoom: 1.65,
      attributionControl: false,
    });

    map.on("load", () => {
      map.addSource("wildlife-pts", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });

      map.addLayer({
        id: "wildlife-heatmap",
        type: "heatmap",
        source: "wildlife-pts",
        layout: { visibility: "none" },
        paint: {
          "heatmap-weight": ["interpolate", ["linear"], ["get", "threat_level_score"], 0, 0.1, 10, 1],
          "heatmap-intensity": 1.15,
          "heatmap-radius": 18,
          "heatmap-opacity": 0.78,
          "heatmap-color": [
            "interpolate",
            ["linear"],
            ["heatmap-density"],
            0, "rgba(22, 21, 19, 0)",
            0.25, "#A3BD7A",
            0.55, "#C4A45A",
            0.8, "#EA8C42",
            1, "#E05A47",
          ],
        },
      });

      map.addLayer({
        id: "wildlife-scatter",
        type: "circle",
        source: "wildlife-pts",
        paint: {
          "circle-radius": ["case", ["==", ["get", "is_anomaly"], 1], 6, 4],
          "circle-color": ["get", "color"],
          "circle-opacity": 0.86,
          "circle-stroke-width": ["case", ["==", ["get", "is_anomaly"], 1], 1.5, 0.6],
          "circle-stroke-color": ["case", ["==", ["get", "is_anomaly"], 1], "#E9E9D7", "#12110F"],
        },
      });

      map.on("mouseenter", "wildlife-scatter", (ev) => {
        map.getCanvas().style.cursor = "pointer";
        const f = ev.features?.[0];
        if (f && f.geometry.type === "Point") {
          const pr = f.properties as Record<string, unknown>;
          setHovered({
            record_id: String(pr.record_id),
            species_name: String(pr.species_name),
            scientific_name: String(pr.scientific_name),
            iucn_status: String(pr.iucn_status),
            cluster_id: Number(pr.cluster_id),
            latitude: f.geometry.coordinates[1],
            longitude: f.geometry.coordinates[0],
            threat_level_score: Number(pr.threat_level_score),
            habitat_quality_score: Number(pr.habitat_quality_score),
            population_estimate: Number(pr.population_estimate),
            centroid_distance: Number(pr.centroid_distance),
            is_anomaly: Number(pr.is_anomaly) === 1,
            region: String(pr.region),
            primary_threat: String(pr.primary_threat),
          });
        }
      });

      map.on("mouseleave", "wildlife-scatter", () => {
        map.getCanvas().style.cursor = "";
      });

      map.on("click", "wildlife-scatter", (ev) => {
        const cid = ev.features?.[0]?.properties?.cluster_id;
        if (typeof cid === "number") onToggleCluster(cid);
      });

      setMapReady(true);
    });

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [onToggleCluster]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource("wildlife-pts") as maplibregl.GeoJSONSource | undefined;
    if (src) src.setData(geojson);

    map.setLayoutProperty(
      "wildlife-heatmap",
      "visibility",
      layerMode === "heatmap" ? "visible" : "none"
    );
    map.setLayoutProperty(
      "wildlife-scatter",
      "visibility",
      layerMode === "heatmap" ? "none" : "visible"
    );
  }, [geojson, layerMode, mapReady]);

  const handleResetView = () => {
    mapRef.current?.flyTo({ center: [18, 10], zoom: 1.65, duration: 500 });
  };

  return (
    <div className="rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] overflow-hidden flex flex-col">
      <div className="px-4 py-3 border-b border-[#E9E9D7]/[0.08] flex flex-wrap items-center justify-between gap-2 bg-[#161513]">
        <div>
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-[#8A847A]" strokeWidth={1.5} />
            <h2 className="font-headline font-medium text-sm text-[#E9E9D7]">
              Geospatial distribution and cluster hotspots
            </h2>
          </div>
          <p className="font-mono-telemetry text-xs text-[#8A847A] mt-0.5">
            {points.length.toLocaleString()} plotted observations
            {fuzzCoords ? " · ±0.05° fuzzing active" : ""}
          </p>
        </div>

        <div className="flex items-center gap-1 bg-[#12110F] p-1 rounded-lg border border-[#E9E9D7]/[0.08]">
          {(
            [
              { id: "scatter", label: "Scatter" },
              { id: "heatmap", label: "Threat heatmap" },
              { id: "anomalies", label: "p95 outliers" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setLayerMode(tab.id)}
              className={`px-2.5 py-1 rounded-md text-xs transition-colors duration-150 ${
                layerMode === tab.id
                  ? "bg-[#EA8C42] text-[#161513] font-medium"
                  : "text-[#B5B2A6] hover:text-[#E9E9D7]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div data-lenis-prevent className="relative h-[420px] w-full bg-[#12110F]">
        <div ref={mapContainerRef} className="w-full h-full" />

        {/* Quiet Floating Map Interaction Toolbar */}
        <div className="absolute left-3 top-1/2 -translate-y-1/2 z-10 flex flex-col gap-1 bg-[#1C1A18]/95 backdrop-blur-md p-1.5 rounded-xl border border-[#E9E9D7]/[0.1]">
          <button
            type="button"
            title="Zoom in"
            onClick={() => mapRef.current?.zoomIn()}
            className="p-2 rounded-lg text-[#B5B2A6] hover:bg-[#262421] hover:text-[#E9E9D7] transition-colors duration-150"
          >
            <Plus className="w-4 h-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            title="Zoom out"
            onClick={() => mapRef.current?.zoomOut()}
            className="p-2 rounded-lg text-[#B5B2A6] hover:bg-[#262421] hover:text-[#E9E9D7] transition-colors duration-150"
          >
            <Minus className="w-4 h-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            title="Reset global view"
            onClick={handleResetView}
            className="p-2 rounded-lg text-[#B5B2A6] hover:bg-[#262421] hover:text-[#E9E9D7] transition-colors duration-150"
          >
            <LocateFixed className="w-4 h-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            title="Focus tropical belt"
            onClick={() => mapRef.current?.flyTo({ center: [-68, 4], zoom: 2.8, duration: 500 })}
            className="p-2 rounded-lg text-[#B5B2A6] hover:bg-[#262421] hover:text-[#E9E9D7] transition-colors duration-150"
          >
            <Maximize2 className="w-4 h-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            title="Toggle p95 anomalies"
            onClick={() => setLayerMode((m) => (m === "anomalies" ? "scatter" : "anomalies"))}
            className={`p-2 rounded-lg transition-colors duration-150 ${
              layerMode === "anomalies"
                ? "bg-[#262421] text-[#EA8C42]"
                : "text-[#B5B2A6] hover:bg-[#262421] hover:text-[#E9E9D7]"
            }`}
          >
            <ShieldAlert className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Encounter Telemetry Tooltip Card */}
        {hovered ? (
          <div
            ref={tooltipRef}
            className="absolute right-3 bottom-3 z-10 w-72 rounded-xl bg-[#1C1A18]/95 backdrop-blur-md border border-[#E9E9D7]/[0.12] p-4 shadow-lg"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-mono-telemetry text-xs text-[#EA8C42]">
                  Cluster C{hovered.cluster_id} · {hovered.region}
                </div>
                <div className="font-headline font-medium text-sm text-[#E9E9D7] mt-0.5">
                  {hovered.species_name}
                </div>
                <div className="text-xs text-[#8A847A]">{hovered.scientific_name}</div>
              </div>
              <span className="font-mono-telemetry text-xs px-2 py-0.5 rounded-md bg-[#262421] text-[#E9E9D7] border border-[#E9E9D7]/[0.08]">
                {hovered.iucn_status}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 mt-3 pt-3 border-t border-[#E9E9D7]/[0.08] text-xs font-mono-telemetry">
              <div>
                <span className="text-[#8A847A] block">Threat</span>
                <span className="text-[#EA8C42]">{hovered.threat_level_score}/10</span>
              </div>
              <div>
                <span className="text-[#8A847A] block">Habitat</span>
                <span className="text-[#A3BD7A]">{hovered.habitat_quality_score}/100</span>
              </div>
              <div>
                <span className="text-[#8A847A] block">Centroid dist</span>
                <span className="text-[#E9E9D7]">{hovered.centroid_distance.toFixed(2)}</span>
              </div>
              <div>
                <span className="text-[#8A847A] block">Coords</span>
                <span className="text-[#E9E9D7]">
                  {hovered.latitude.toFixed(2)}, {hovered.longitude.toFixed(2)}
                </span>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Interactive Cluster Filter Strip */}
      <div className="px-4 py-3 bg-[#161513] border-t border-[#E9E9D7]/[0.08] flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs text-[#8A847A] mr-1">
          <Layers className="w-4 h-4" strokeWidth={1.5} /> Clusters:
        </span>
        {profiles.map((p) => {
          const active =
            selectedClusters.length === 0 || selectedClusters.includes(p.cluster_id);
          return (
            <button
              key={p.cluster_id}
              type="button"
              onClick={() => onToggleCluster(p.cluster_id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs border transition-colors duration-150 ${
                active
                  ? "bg-[#1C1A18] border-[#E9E9D7]/[0.12] text-[#E9E9D7]"
                  : "bg-[#12110F] border-[#E9E9D7]/[0.05] text-[#8A847A] opacity-55"
              }`}
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: getClusterColor(p.cluster_id) }}
              />
              <span className="font-mono-telemetry">C{p.cluster_id}</span>
              <span className="hidden sm:inline truncate max-w-[140px]">
                {p.semantic_label.split(":")[0]}
              </span>
              <span className="font-mono-telemetry text-xs text-[#8A847A]">
                {p.record_count.toLocaleString()}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
