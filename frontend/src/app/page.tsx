"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { ArrowDown, ArrowRight, Database, Globe2, SlidersHorizontal } from "lucide-react";
import React from "react";
import { BioClusterLogo } from "@/components/BioClusterLogo";
import { fetchDatasets, fetchRuns } from "@/lib/api-client";

const BIOME_SHOWCASE = [
  {
    species: "Poison Dart Frog",
    scientific: "Oophaga pumilio · Amphibia",
    clusterTag: "Olivine Stronghold",
    badgeStyle: "bg-[#A3BD7A] text-[#161513]",
    barColor: "bg-[#A3BD7A]",
    clusterLabel: "Cluster C0 · Rainforest",
    threatPct: 24,
    threatLabel: "24/100 · Low risk",
    habitat: "Costa Rican Lowland Forest",
    img: "/images/card-dart-frog.png",
  },
  {
    species: "Bengal Tiger",
    scientific: "Panthera tigris · Mammalia",
    clusterTag: "Jaffa Critical Hotspot",
    badgeStyle: "bg-[#EA8C42] text-[#161513]",
    barColor: "bg-[#EA8C42]",
    clusterLabel: "Cluster C1 · Corridor",
    threatPct: 84,
    threatLabel: "84/100 · Endangered",
    habitat: "Western Ghats & Sundarbans",
    img: "/images/card-bengal-tiger.png",
  },
  {
    species: "Scarlet Macaw",
    scientific: "Ara macao · Aves",
    clusterTag: "Yellow Metal Corridor",
    badgeStyle: "bg-[#6C6139] text-[#E9E9D7]",
    barColor: "bg-[#C4A45A]",
    clusterLabel: "Cluster C2 · Neotropics",
    threatPct: 48,
    threatLabel: "48/100 · Moderate",
    habitat: "Amazon & Mesoamerican Canopy",
    img: "/images/card-scarlet-macaw.png",
  },
  {
    species: "Three-toed Sloth",
    scientific: "Bradypus tridactylus · Canopy",
    clusterTag: "Lagoon Refuge",
    badgeStyle: "bg-[#4EA89B] text-[#161513]",
    barColor: "bg-[#4EA89B]",
    clusterLabel: "Cluster C3 · Canopy",
    threatPct: 21,
    threatLabel: "21/100 · Protected",
    habitat: "Neotropical Cecropia Canopy",
    img: "/images/card-canopy-sloth.png",
  },
];

const PALETTE_SWATCHES = [
  { name: "Yellow Metal", hex: "#6C6139" },
  { name: "Satin Linen", hex: "#E9E9D7" },
  { name: "Jaffa", hex: "#EA8C42" },
  { name: "Olivine", hex: "#A3BD7A" },
  { name: "Warm Bark", hex: "#161513" },
];

export default function LandingPage() {
  const { data: datasets } = useQuery({
    queryKey: ["datasets"],
    queryFn: fetchDatasets,
    retry: false,
  });
  const { data: runs } = useQuery({
    queryKey: ["runs"],
    queryFn: () => fetchRuns(),
    retry: false,
  });

  const latestDs = datasets?.[0];
  const latestRun = runs?.[0];

  return (
    <div className="min-h-screen flex flex-col bg-[#161513] text-[#E9E9D7]">
      {/* Quiet Translucent Navigation */}
      <header className="fixed top-0 inset-x-0 z-50 h-16 bg-[#161513]/85 backdrop-blur-md border-b border-[#E9E9D7]/[0.08]">
        <div className="max-w-7xl mx-auto h-full px-6 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <BioClusterLogo className="h-7 w-7" />
            <span className="font-headline font-semibold text-base tracking-tight text-[#E9E9D7]">
              BioCluster
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm">
            <a
              href="#biome-segments"
              className="text-[#E9E9D7] font-medium transition-colors duration-150"
            >
              Ecosystems
            </a>
            <Link
              href="/dashboard"
              className="text-[#B5B2A6] hover:text-[#E9E9D7] transition-colors duration-150"
            >
              Telemetry console
            </Link>
            <Link
              href="/studio"
              className="text-[#B5B2A6] hover:text-[#E9E9D7] transition-colors duration-150"
            >
              Clustering studio
            </Link>
            <Link
              href="/lakehouse"
              className="text-[#B5B2A6] hover:text-[#E9E9D7] transition-colors duration-150"
            >
              Data lakehouse
            </Link>
          </nav>

          <Link
            href="/dashboard"
            className="h-9 inline-flex items-center gap-2 px-4 rounded-lg bg-[#EA8C42] hover:bg-[#e18238] active:scale-[0.98] text-[#161513] font-medium text-sm transition-[background-color,transform] duration-150"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#161513]" />
            Launch console
          </Link>
        </div>
      </header>

      {/* 1. Scene Hero */}
      <section className="relative min-h-[620px] w-full overflow-hidden flex items-center pt-16">
        <img
          src="/images/hero-dart-frog.png"
          alt="Strawberry poison dart frog clinging to rainforest bamboo bark"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#161513]/70 via-[#161513]/50 to-[#161513]" />

        <div className="relative z-10 max-w-6xl w-full mx-auto px-6 py-24">
          <div className="max-w-2xl space-y-5">
            <div className="inline-flex items-center gap-2 text-xs font-mono-telemetry text-[#A3BD7A]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#A3BD7A]" />
              <span>
                GBIF field telemetry ·{" "}
                {latestDs
                  ? `${latestDs.row_count.toLocaleString()} observations`
                  : "20 conservation species"}
              </span>
            </div>

            <h1 className="font-headline font-semibold text-4xl sm:text-5xl lg:text-[56px] leading-[1.06] tracking-[-0.02em] text-[#E9E9D7]">
              Map wildlife habitats by conservation risk
            </h1>

            <p className="text-base sm:text-lg text-[#E9E9D7]/85 max-w-[36rem] leading-relaxed">
              Segmenting georeferenced GBIF observations across population density, sighting
              frequency, and IUCN threat levels using K-Means clustering and DuckDB
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <a
                href="#biome-segments"
                className="h-11 inline-flex items-center gap-2 px-5 rounded-lg bg-[#EA8C42] hover:bg-[#e18238] active:scale-[0.98] text-[#161513] font-medium text-sm transition-[background-color,transform] duration-150"
              >
                <span>Explore clusters</span>
                <ArrowDown className="w-4 h-4" strokeWidth={1.5} />
              </a>
              <Link
                href="/studio"
                className="h-11 inline-flex items-center gap-2 px-5 rounded-lg bg-[#262421]/90 hover:bg-[#302d29] border border-[#E9E9D7]/[0.14] active:scale-[0.98] text-[#E9E9D7] font-medium text-sm transition-[background-color,transform] duration-150"
              >
                <SlidersHorizontal className="w-4 h-4 text-[#B5B2A6]" strokeWidth={1.5} />
                <span>Open k-sweep studio</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Satin Linen (#E9E9D7) Biome Showcase */}
      <section id="biome-segments" className="w-full bg-[#E9E9D7] text-[#161513] py-20 px-6">
        <div className="max-w-7xl mx-auto space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="font-mono-telemetry text-xs text-[#6C6139]">
                01 / Ecological segmentation
              </div>
              <h2 className="font-headline font-semibold text-3xl text-[#161513] tracking-[-0.015em]">
                Tropical biome segments and species telemetry
              </h2>
              <p className="text-sm sm:text-base text-[#3F3B2E]">
                K-Means centroid assignments across four flagship rainforest indicator species,
                comparing regional density against habitat fragmentation.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#161513]/[0.06] border border-[#161513]/10 font-mono-telemetry text-xs text-[#161513]">
              <span>Silhouette {latestRun ? latestRun.silhouette.toFixed(3) : "0.384"}</span>
              <span className="text-[#6C6139]">·</span>
              <span>k={latestRun ? latestRun.k : 5}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {BIOME_SHOWCASE.map((card) => (
              <Link
                key={card.species}
                href="/dashboard"
                className="group bg-[#1C1A18] text-[#E9E9D7] rounded-xl overflow-hidden border border-[#161513]/15 hover:border-[#EA8C42]/60 transition-colors duration-150 flex flex-col"
              >
                <div className="relative h-52 w-full overflow-hidden">
                  <img
                    src={card.img}
                    alt={card.species}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1C1A18] via-transparent to-transparent" />
                  <span
                    className={`absolute top-3 left-3 inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-mono-telemetry font-medium ${card.badgeStyle}`}
                  >
                    {card.clusterTag}
                  </span>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="font-mono-telemetry text-xs text-[#8A847A]">
                      {card.clusterLabel}
                    </div>
                    <h3 className="font-headline font-semibold text-lg text-[#E9E9D7] mt-1">
                      {card.species}
                    </h3>
                    <div className="text-xs text-[#B5B2A6] mt-0.5">{card.scientific}</div>
                  </div>

                  <div className="space-y-2 pt-3 border-t border-[#E9E9D7]/[0.08]">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#8A847A]">Biome</span>
                      <span className="text-[#E9E9D7] truncate max-w-[150px]">{card.habitat}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#8A847A]">Threat index</span>
                      <span className="font-mono-telemetry text-[#EA8C42]">{card.threatLabel}</span>
                    </div>
                    <div className="w-full h-1.5 bg-[#262421] rounded-sm overflow-hidden">
                      <div
                        className={`h-full rounded-sm ${card.barColor}`}
                        style={{ width: `${card.threatPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Analytical Pipeline & Tropical Palette Reference */}
      <section className="w-full bg-[#161513] py-20 px-6 border-t border-[#E9E9D7]/[0.08]">
        <div className="max-w-7xl mx-auto space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="font-mono-telemetry text-xs text-[#EA8C42]">
                02 / Analytical workflow
              </div>
              <h2 className="font-headline font-semibold text-3xl text-[#E9E9D7] tracking-[-0.015em]">
                Deterministic clustering pipeline
              </h2>
              <p className="text-sm text-[#B5B2A6]">
                Columnar Apache Parquet lakehouse paired with Scikit-learn K-Means and WebGL spatial
                filtering.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Link
                href="/dashboard"
                className="h-9 inline-flex items-center gap-1.5 px-4 rounded-lg bg-[#262421] hover:bg-[#302d29] border border-[#E9E9D7]/[0.08] text-xs font-medium text-[#E9E9D7] transition-colors duration-150"
              >
                <span>Overview dashboard</span>
                <ArrowRight className="w-4 h-4 text-[#8A847A]" strokeWidth={1.5} />
              </Link>
              <Link
                href="/studio"
                className="h-9 inline-flex items-center gap-1.5 px-4 rounded-lg bg-[#EA8C42] hover:bg-[#e18238] text-xs font-medium text-[#161513] transition-colors duration-150"
              >
                <span>Clustering studio</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <Database className="w-4 h-4 text-[#8A847A]" strokeWidth={1.5} />
                <span className="font-mono-telemetry text-xs text-[#8A847A]">Step 01</span>
              </div>
              <h3 className="font-headline font-medium text-base text-[#E9E9D7]">
                Polars and DuckDB lakehouse
              </h3>
              <p className="text-xs text-[#B5B2A6] leading-relaxed">
                Open GBIF ingestion and Pandera validation written to ZSTD Parquet for sub-second
                aggregations.
              </p>
            </div>

            <div className="rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <SlidersHorizontal className="w-4 h-4 text-[#8A847A]" strokeWidth={1.5} />
                <span className="font-mono-telemetry text-xs text-[#8A847A]">Step 02</span>
              </div>
              <h3 className="font-headline font-medium text-base text-[#E9E9D7]">
                Scikit-learn k-sweep and KneeLocator
              </h3>
              <p className="text-xs text-[#B5B2A6] leading-relaxed">
                Streamed Elbow inertia, Silhouette, Calinski-Harabasz, and Davies-Bouldin curves
                across k=2..12.
              </p>
            </div>

            <div className="rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <Globe2 className="w-4 h-4 text-[#8A847A]" strokeWidth={1.5} />
                <span className="font-mono-telemetry text-xs text-[#8A847A]">Step 03</span>
              </div>
              <h3 className="font-headline font-medium text-base text-[#E9E9D7]">
                WebGL map and UMAP explorer
              </h3>
              <p className="text-xs text-[#B5B2A6] leading-relaxed">
                Cross-filtered cluster hotspots, 2D manifold projections, radar centroids, and p95
                outlier alerts.
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-[#E9E9D7]">
                Tropical Wildlife Rainforest Palette
              </div>
              <div className="text-xs text-[#8A847A] mt-0.5">
                Color tokens calibrated for ecological cluster separation and long field sessions.
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-5">
              {PALETTE_SWATCHES.map((sw) => (
                <div key={sw.name} className="flex items-center gap-2.5">
                  <span
                    className="w-5 h-5 rounded-md border border-[#E9E9D7]/20"
                    style={{ backgroundColor: sw.hex }}
                  />
                  <div className="leading-tight">
                    <div className="text-xs text-[#E9E9D7]">{sw.name}</div>
                    <div className="font-mono-telemetry text-[11px] text-[#8A847A]">{sw.hex}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <footer className="bg-[#12110F] border-t border-[#E9E9D7]/[0.08] py-6 px-6 text-xs text-[#8A847A]">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>BioCluster Wildlife Observatory · Course 24BEAML502 Team 1</span>
          <span className="font-mono-telemetry">Data source: GBIF Open Occurrence API</span>
        </div>
      </footer>
    </div>
  );
}
