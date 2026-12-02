"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { ArrowDown, ArrowRight, Database, Globe2, SlidersHorizontal } from "lucide-react";
import React from "react";
import { BioClusterLogo } from "@/components/BioClusterLogo";
import { ScrollReveal } from "@/components/ScrollReveal";
import { fetchDatasets } from "@/lib/api-client";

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

export default function LandingPage() {
  const { data: datasets } = useQuery({
    queryKey: ["datasets"],
    queryFn: fetchDatasets,
    retry: false,
  });

  const latestDs = datasets?.[0];

  return (
    <div className="min-h-screen flex flex-col bg-[#161513] text-[#E9E9D7]">
      {/* Fixed Top Navigation */}
      <header className="fixed top-0 inset-x-0 z-50 h-16 bg-[#161513] border-b border-[#E9E9D7]/10 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.65)]">
        <div className="max-w-7xl mx-auto h-full px-6 lg:px-8 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <BioClusterLogo className="h-7 w-7" />
            <span className="font-headline font-semibold text-base tracking-tight text-[#E9E9D7]">
              BioCluster
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm">
            <a
              href="#biome-segments"
              className="text-[#E9E9D7] hover:text-[#EA8C42] font-medium transition-colors duration-150"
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
            className="h-9 inline-flex items-center gap-2 px-4 rounded-lg bg-[#EA8C42] hover:bg-[#F49D56] hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(0,0,0,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E9E9D7]/40 active:translate-y-0 active:scale-[0.98] text-[#161513] font-medium text-sm transition-[background-color,transform,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#161513]" />
            <span>Launch console</span>
          </Link>
        </div>
      </header>

      {/* 1. Full-Viewport Scene Hero */}
      <section className="relative min-h-[100dvh] w-full overflow-hidden flex items-center pt-20 pb-20">
        <img
          src="/images/hero-dart-frog.png"
          alt="Strawberry poison dart frog clinging to rainforest bamboo bark"
          className="absolute inset-0 w-full h-full object-cover object-[68%_center]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#161513]/75 via-[#161513]/35 to-[#161513]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#161513]/85 via-[#161513]/45 to-transparent" />

        <div className="relative z-10 max-w-7xl w-full mx-auto px-6 lg:px-8">
          <div className="max-w-xl space-y-6">
            <div className="inline-flex items-center gap-2.5 text-xs sm:text-sm font-mono-telemetry text-[#A3BD7A]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#A3BD7A]" />
              <span>
                GBIF field telemetry ·{" "}
                {latestDs
                  ? `${latestDs.row_count.toLocaleString()} observations`
                  : "30 conservation species"}
              </span>
            </div>

            <h1 className="font-headline font-medium text-4xl sm:text-5xl lg:text-[64px] leading-[1.04] tracking-[-0.025em] text-[#E9E9D7]">
              Map wildlife habitats by conservation risk
            </h1>

            <p className="text-base sm:text-lg text-[#E9E9D7]/85 max-w-xl leading-relaxed">
              Segmenting georeferenced GBIF observations across population density, sighting
              frequency, and IUCN threat levels using K-Means clustering and DuckDB
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-4">
              <a
                href="#biome-segments"
                className="h-12 inline-flex items-center gap-2 px-6 rounded-lg bg-[#EA8C42] hover:bg-[#F49D56] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] text-[#161513] font-medium text-sm transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
              >
                <span>Explore clusters</span>
                <ArrowDown className="w-4 h-4" strokeWidth={1.5} />
              </a>
              <Link
                href="/studio"
                className="h-12 inline-flex items-center gap-2 px-6 rounded-lg bg-[#262421]/90 hover:bg-[#302d29] border border-[#E9E9D7]/[0.14] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] text-[#E9E9D7] font-medium text-sm transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
              >
                <SlidersHorizontal className="w-4 h-4 text-[#B5B2A6]" strokeWidth={1.5} />
                <span>Open k-sweep studio</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Satin Linen (#E9E9D7) Full-Page Biome Showcase */}
      <section
        id="biome-segments"
        className="min-h-[100dvh] w-full bg-[#E9E9D7] text-[#161513] py-24 px-6 lg:px-8 flex items-center scroll-mt-16"
      >
        <div className="max-w-7xl w-full mx-auto space-y-12">
          <ScrollReveal>
            <div className="space-y-3 max-w-3xl">
              <div className="font-mono-telemetry text-xs text-[#6C6139]">
                01 / Ecological segmentation
              </div>
              <h2 className="font-headline font-semibold text-3xl sm:text-4xl text-[#161513] tracking-[-0.02em] leading-[1.15]">
                Tropical biome segments and species telemetry
              </h2>
              <p className="text-base text-[#3F3B2E] leading-relaxed max-w-2xl">
                K-Means centroid assignments across four flagship rainforest indicator species,
                comparing regional density against habitat fragmentation
              </p>
            </div>
          </ScrollReveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {BIOME_SHOWCASE.map((card, index) => (
              <ScrollReveal key={card.species} delayMs={index * 90} className="flex">
                <Link
                  href="/dashboard"
                  className="group w-full bg-[#1C1A18] text-[#E9E9D7] rounded-xl overflow-hidden border border-[#161513]/15 hover:border-[#EA8C42]/65 shadow-[0_6px_18px_rgba(22,21,19,0.1)] hover:shadow-[0_20px_40px_-12px_rgba(22,21,19,0.34)] hover:-translate-y-1 transition-[transform,box-shadow,border-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] flex flex-col"
                >
                  <div className="relative h-56 w-full overflow-hidden">
                    <img
                      src={card.img}
                      alt={card.species}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#1C1A18] via-transparent to-transparent" />
                    <span
                      className={`absolute top-3 left-3 inline-flex items-center px-2.5 py-1 rounded-md text-xs font-mono-telemetry font-medium ${card.badgeStyle}`}
                    >
                      {card.clusterTag}
                    </span>
                  </div>

                  <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                    <div>
                      <div className="font-mono-telemetry text-xs text-[#8A847A]">
                        {card.clusterLabel}
                      </div>
                      <h3 className="font-headline font-semibold text-lg text-[#E9E9D7] mt-1.5 leading-snug">
                        {card.species}
                      </h3>
                      <div className="text-xs text-[#B5B2A6] mt-1">{card.scientific}</div>
                    </div>

                    <div className="space-y-2.5 pt-4 border-t border-[#E9E9D7]/[0.08]">
                      <div className="flex items-baseline justify-between gap-3 text-xs">
                        <span className="text-[#8A847A] shrink-0">Biome</span>
                        <span className="text-[#E9E9D7] text-right leading-snug">
                          {card.habitat}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between gap-3 text-xs">
                        <span className="text-[#8A847A] shrink-0">Threat index</span>
                        <span className="font-mono-telemetry text-[#EA8C42] text-right">
                          {card.threatLabel}
                        </span>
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
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Analytical Pipeline */}
      <section className="w-full bg-[#161513] py-12 px-6 lg:px-8 border-t border-[#E9E9D7]/[0.08]">
        <div className="max-w-7xl mx-auto space-y-7">
          <ScrollReveal>
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="space-y-1.5 max-w-2xl">
                <div className="font-mono-telemetry text-xs text-[#EA8C42]">
                  02 / Analytical workflow
                </div>
                <h2 className="font-headline font-semibold text-2xl text-[#E9E9D7] tracking-[-0.02em] leading-[1.15]">
                  Deterministic clustering pipeline
                </h2>
                <p className="text-xs sm:text-sm text-[#B5B2A6] leading-relaxed">
                  Columnar Apache Parquet lakehouse paired with Scikit-learn K-Means and WebGL
                  spatial filtering
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <Link
                  href="/dashboard"
                  className="h-9 inline-flex items-center gap-1.5 px-4 rounded-lg bg-[#262421] hover:bg-[#302d29] border border-[#E9E9D7]/[0.08] text-xs font-medium text-[#E9E9D7] transition-colors duration-150"
                >
                  <span>Overview dashboard</span>
                  <ArrowRight className="w-4 h-4 text-[#8A847A]" strokeWidth={1.5} />
                </Link>
                <Link
                  href="/studio"
                  className="h-9 inline-flex items-center gap-1.5 px-4 rounded-lg bg-[#EA8C42] hover:bg-[#F49D56] text-xs font-medium text-[#161513] transition-colors duration-150"
                >
                  <span>Clustering studio</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </Link>
              </div>
            </div>
          </ScrollReveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <ScrollReveal delayMs={0} className="flex">
              <div className="w-full rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] p-4 space-y-2.5 shadow-[0_6px_18px_rgba(0,0,0,0.24)] hover:-translate-y-1 hover:border-[#EA8C42]/50 hover:shadow-[0_20px_40px_-12px_rgba(0,0,0,0.65)] transition-[transform,box-shadow,border-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]">
                <div className="flex items-center justify-between">
                  <Database className="w-4 h-4 text-[#8A847A]" strokeWidth={1.5} />
                  <span className="font-mono-telemetry text-xs text-[#8A847A]">Step 01</span>
                </div>
                <h3 className="font-headline font-medium text-sm text-[#E9E9D7]">
                  Polars and DuckDB lakehouse
                </h3>
                <p className="text-xs text-[#B5B2A6] leading-snug">
                  Open GBIF ingestion and Pandera validation written to ZSTD Parquet for sub-second
                  aggregations
                </p>
              </div>
            </ScrollReveal>

            <ScrollReveal delayMs={90} className="flex">
              <div className="w-full rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] p-4 space-y-2.5 shadow-[0_6px_18px_rgba(0,0,0,0.24)] hover:-translate-y-1 hover:border-[#EA8C42]/50 hover:shadow-[0_20px_40px_-12px_rgba(0,0,0,0.65)] transition-[transform,box-shadow,border-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]">
                <div className="flex items-center justify-between">
                  <SlidersHorizontal className="w-4 h-4 text-[#8A847A]" strokeWidth={1.5} />
                  <span className="font-mono-telemetry text-xs text-[#8A847A]">Step 02</span>
                </div>
                <h3 className="font-headline font-medium text-sm text-[#E9E9D7]">
                  Scikit-learn k-sweep and KneeLocator
                </h3>
                <p className="text-xs text-[#B5B2A6] leading-snug">
                  Streamed Elbow inertia, Silhouette, Calinski-Harabasz, and Davies-Bouldin curves
                  across k=2..12
                </p>
              </div>
            </ScrollReveal>

            <ScrollReveal delayMs={180} className="flex">
              <div className="w-full rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] p-4 space-y-2.5 shadow-[0_6px_18px_rgba(0,0,0,0.24)] hover:-translate-y-1 hover:border-[#EA8C42]/50 hover:shadow-[0_20px_40px_-12px_rgba(0,0,0,0.65)] transition-[transform,box-shadow,border-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]">
                <div className="flex items-center justify-between">
                  <Globe2 className="w-4 h-4 text-[#8A847A]" strokeWidth={1.5} />
                  <span className="font-mono-telemetry text-xs text-[#8A847A]">Step 03</span>
                </div>
                <h3 className="font-headline font-medium text-sm text-[#E9E9D7]">
                  WebGL map and UMAP explorer
                </h3>
                <p className="text-xs text-[#B5B2A6] leading-snug">
                  Cross-filtered cluster hotspots, 2D manifold projections, radar centroids, and p95
                  outlier alerts
                </p>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      <footer className="bg-[#12110F] border-t border-[#E9E9D7]/[0.08] py-3 px-6 lg:px-8 text-xs leading-4 text-[#8A847A]">
        <ScrollReveal delayMs={40}>
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <span>
              BioCluster Ecological Telemetry Platform · Spatial K-Means &amp; Outlier Analytics
            </span>
            <span className="font-mono-telemetry text-[#B5B2A6]">
              Polars · DuckDB · ZSTD Parquet · Scikit-learn · UMAP · MapLibre GL
            </span>
          </div>
        </ScrollReveal>
      </footer>
    </div>
  );
}
