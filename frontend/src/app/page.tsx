"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { ArrowDown, ArrowRight, Database, Globe2, SlidersHorizontal } from "lucide-react";
import React, { useRef } from "react";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { BioClusterLogo } from "@/components/BioClusterLogo";
import { fetchDatasets } from "@/lib/api-client";
import {
  ensureGsapRegistered,
  gsap,
  prefersReducedMotion,
  useIsomorphicLayoutEffect,
} from "@/lib/gsap-setup";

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

const HERO_HEADLINE_WORDS = ["Map", "wildlife", "habitats", "by", "conservation", "risk"];
const BIOME_HEADLINE_WORDS = [
  "Tropical",
  "biome",
  "segments",
  "and",
  "species",
  "telemetry",
];

function groupWordsByVisualLine(root: HTMLElement, selector: string): HTMLElement[][] {
  const wordEls = Array.from(root.querySelectorAll<HTMLElement>(selector));
  const buckets: HTMLElement[][] = [];
  let currentTop: number | null = null;
  for (const el of wordEls) {
    const top = el.offsetTop;
    if (currentTop === null || Math.abs(top - currentTop) > 6) {
      buckets.push([el]);
      currentTop = top;
    } else {
      buckets[buckets.length - 1].push(el);
    }
  }
  return buckets;
}

export default function LandingPage() {
  const { data: datasets } = useQuery({
    queryKey: ["datasets"],
    queryFn: fetchDatasets,
    retry: false,
  });

  const latestDs = datasets?.[0];

  const rootRef = useRef<HTMLDivElement | null>(null);
  const heroSectionRef = useRef<HTMLElement | null>(null);
  const heroParallaxRef = useRef<HTMLDivElement | null>(null);
  const heroImgRef = useRef<HTMLImageElement | null>(null);
  const biomeSectionRef = useRef<HTMLElement | null>(null);
  const workflowSectionRef = useRef<HTMLElement | null>(null);
  const footerRef = useRef<HTMLElement | null>(null);

  useIsomorphicLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    ensureGsapRegistered();
    if (prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      // Hero slow ambient zoom
      if (heroImgRef.current) {
        gsap.fromTo(
          heroImgRef.current,
          { scale: 1.07 },
          { scale: 1, duration: 7.5, ease: "power1.out", clearProps: "scale" }
        );
      }

      // Group heading words dynamically by visual line top offset (line-by-line reveal)
      const heroLines = groupWordsByVisualLine(root, "[data-hero-word]");

      const heroTl = gsap.timeline({ defaults: { ease: "power3.out" } });
      heroTl.from("[data-hero-eyebrow]", {
        y: 14,
        opacity: 0,
        duration: 0.5,
        clearProps: "transform,opacity",
      });

      if (heroLines.length > 0) {
        heroLines.forEach((lineWords, lineIdx) => {
          heroTl.from(
            lineWords,
            {
              y: 22,
              opacity: 0,
              duration: 0.65,
              clearProps: "transform,opacity",
            },
            lineIdx === 0 ? "-=0.25" : "-=0.5"
          );
        });
      }

      heroTl
        .from(
          "[data-hero-sub]",
          {
            y: 16,
            opacity: 0,
            duration: 0.55,
            clearProps: "transform,opacity",
          },
          "-=0.38"
        )
        .from(
          "[data-hero-cta] > *",
          {
            y: 14,
            opacity: 0,
            duration: 0.5,
            stagger: 0.09,
            clearProps: "transform,opacity",
          },
          "-=0.35"
        );

      // Subtle hero scroll parallax & foreground transition
      if (heroSectionRef.current && heroParallaxRef.current) {
        gsap.to(heroParallaxRef.current, {
          yPercent: 12,
          ease: "none",
          scrollTrigger: {
            trigger: heroSectionRef.current,
            start: "top top",
            end: "bottom top",
            scrub: 0.6,
          },
        });
      }

      if (heroSectionRef.current) {
        gsap.to("[data-hero-foreground]", {
          yPercent: -6,
          opacity: 0.35,
          ease: "none",
          scrollTrigger: {
            trigger: heroSectionRef.current,
            start: "top top",
            end: "bottom top",
            scrub: 0.6,
          },
        });
      }

      // Section 2: Biome Showcase choreographed header & card reveal
      if (biomeSectionRef.current) {
        const biomeLines = groupWordsByVisualLine(root, "[data-biome-word]");
        const biomeHeaderTl = gsap.timeline({
          defaults: { ease: "power3.out" },
          scrollTrigger: {
            trigger: biomeSectionRef.current,
            start: "top 78%",
            once: true,
          },
        });

        biomeHeaderTl.from("[data-biome-eyebrow]", {
          y: 12,
          opacity: 0,
          duration: 0.45,
          clearProps: "transform,opacity",
        });

        if (biomeLines.length > 0) {
          biomeLines.forEach((lineWords, idx) => {
            biomeHeaderTl.from(
              lineWords,
              {
                y: 20,
                opacity: 0,
                duration: 0.6,
                clearProps: "transform,opacity",
              },
              idx === 0 ? "-=0.2" : "-=0.45"
            );
          });
        }

        biomeHeaderTl.from(
          "[data-biome-sub]",
          {
            y: 14,
            opacity: 0,
            duration: 0.5,
            clearProps: "transform,opacity",
          },
          "-=0.35"
        );

        const biomeCardsTl = gsap.timeline({
          defaults: { ease: "power3.out" },
          scrollTrigger: {
            trigger: "[data-biome-grid]",
            start: "top 82%",
            once: true,
          },
        });

        biomeCardsTl
          .from("[data-biome-card]", {
            y: 34,
            opacity: 0,
            scale: 0.975,
            duration: 0.7,
            stagger: 0.1,
            clearProps: "transform,opacity,scale",
          })
          .from(
            "[data-biome-img]",
            {
              scale: 1.09,
              duration: 1.05,
              stagger: 0.1,
              ease: "power2.out",
              clearProps: "transform,scale",
            },
            0
          )
          .from(
            "[data-biome-badge]",
            {
              y: -8,
              opacity: 0,
              duration: 0.45,
              stagger: 0.1,
              clearProps: "transform,opacity",
            },
            0.22
          )
          .from(
            "[data-biome-meta]",
            {
              y: 10,
              opacity: 0,
              duration: 0.45,
              stagger: 0.08,
              clearProps: "transform,opacity",
            },
            0.26
          )
          .from(
            "[data-threat-bar]",
            {
              scaleX: 0,
              transformOrigin: "left center",
              duration: 0.85,
              stagger: 0.1,
              ease: "power2.out",
              clearProps: "transform",
            },
            0.3
          );

        gsap.fromTo(
          "[data-biome-parallax]",
          { yPercent: -4, scale: 1.08 },
          {
            yPercent: 4,
            scale: 1.08,
            ease: "none",
            scrollTrigger: {
              trigger: biomeSectionRef.current,
              start: "top bottom",
              end: "bottom top",
              scrub: 0.55,
            },
          }
        );
      }

      // Section 3: Analytical Pipeline scroll reveal
      if (workflowSectionRef.current) {
        gsap.from("[data-workflow-header]", {
          y: 20,
          opacity: 0,
          duration: 0.6,
          ease: "power3.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: workflowSectionRef.current,
            start: "top 85%",
            once: true,
          },
        });

        gsap.from("[data-workflow-card]", {
          y: 24,
          opacity: 0,
          duration: 0.6,
          stagger: 0.1,
          ease: "power3.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: "[data-workflow-grid]",
            start: "top 88%",
            once: true,
          },
        });
      }

      // Footer subtle reveal
      if (footerRef.current) {
        gsap.from("[data-footer-inner]", {
          y: 12,
          opacity: 0,
          duration: 0.5,
          ease: "power2.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: footerRef.current,
            start: "top 96%",
            once: true,
          },
        });
      }
    }, root);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef} className="min-h-screen flex flex-col bg-[#161513] text-[#E9E9D7]">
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
      <section
        ref={heroSectionRef}
        className="relative min-h-[100dvh] w-full overflow-hidden flex items-center pt-20 pb-20"
      >
        <div ref={heroParallaxRef} className="absolute inset-0 will-change-transform">
          <img
            ref={heroImgRef}
            src="/images/hero-dart-frog.png"
            alt="Strawberry poison dart frog clinging to rainforest bamboo bark"
            className="w-full h-full object-cover object-[68%_center] will-change-transform"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-b from-[#161513]/75 via-[#161513]/35 to-[#161513]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#161513]/85 via-[#161513]/45 to-transparent" />

        <div data-hero-foreground className="relative z-10 max-w-7xl w-full mx-auto px-6 lg:px-8">
          <div className="max-w-xl space-y-6">
            <div
              data-hero-eyebrow
              className="inline-flex items-center gap-2.5 text-xs sm:text-sm font-mono-telemetry text-[#A3BD7A]"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#A3BD7A]" />
              <span>
                GBIF field telemetry ·{" "}
                {latestDs ? (
                  <>
                    <AnimatedNumber value={latestDs.row_count} duration={1.1} /> observations
                  </>
                ) : (
                  <>
                    <AnimatedNumber value={30} duration={0.8} /> conservation species
                  </>
                )}
              </span>
            </div>

            <h1 className="font-headline font-medium text-4xl sm:text-5xl lg:text-[64px] leading-[1.04] tracking-[-0.025em] text-[#E9E9D7]">
              {HERO_HEADLINE_WORDS.map((word, idx) => (
                <React.Fragment key={`${word}-${idx}`}>
                  <span data-hero-word className="inline-block will-change-transform">
                    {word}
                  </span>
                  {idx < HERO_HEADLINE_WORDS.length - 1 ? " " : null}
                </React.Fragment>
              ))}
            </h1>

            <p
              data-hero-sub
              className="text-base sm:text-lg text-[#E9E9D7]/85 max-w-xl leading-relaxed"
            >
              Segmenting georeferenced GBIF observations across population density, sighting
              frequency, and IUCN threat levels using K-Means clustering and DuckDB
            </p>

            <div data-hero-cta className="pt-2 flex flex-wrap items-center gap-4">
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
        ref={biomeSectionRef}
        className="min-h-[100dvh] w-full bg-[#E9E9D7] text-[#161513] py-24 px-6 lg:px-8 flex items-center scroll-mt-16"
      >
        <div className="max-w-7xl w-full mx-auto space-y-12">
          <div data-biome-header className="space-y-3 max-w-3xl">
            <div data-biome-eyebrow className="font-mono-telemetry text-xs text-[#6C6139]">
              01 / Ecological segmentation
            </div>
            <h2 className="font-headline font-semibold text-3xl sm:text-4xl text-[#161513] tracking-[-0.02em] leading-[1.15]">
              {BIOME_HEADLINE_WORDS.map((word, idx) => (
                <React.Fragment key={`${word}-${idx}`}>
                  <span data-biome-word className="inline-block will-change-transform">
                    {word}
                  </span>
                  {idx < BIOME_HEADLINE_WORDS.length - 1 ? " " : null}
                </React.Fragment>
              ))}
            </h2>
            <p
              data-biome-sub
              className="text-base text-[#3F3B2E] leading-relaxed max-w-2xl"
            >
              K-Means centroid assignments across four flagship rainforest indicator species,
              comparing regional density against habitat fragmentation
            </p>
          </div>

          <div data-biome-grid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {BIOME_SHOWCASE.map((card) => (
              <Link
                key={card.species}
                data-biome-card
                href="/dashboard"
                className="group w-full bg-[#1C1A18] text-[#E9E9D7] rounded-xl overflow-hidden border border-[#161513]/15 hover:border-[#EA8C42]/70 shadow-[0_6px_18px_rgba(22,21,19,0.1)] hover:shadow-[0_24px_48px_-12px_rgba(22,21,19,0.38)] hover:-translate-y-1.5 transition-[transform,box-shadow,border-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] flex flex-col"
              >
                <div className="relative h-56 w-full overflow-hidden">
                  <div data-biome-parallax className="w-full h-full will-change-transform">
                    <img
                      data-biome-img
                      src={card.img}
                      alt={card.species}
                      className="w-full h-full object-cover transition-[transform,scale] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
                    />
                  </div>
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1C1A18] via-transparent to-transparent" />
                  <span
                    data-biome-badge
                    className={`absolute top-3 left-3 inline-flex items-center px-2.5 py-1 rounded-md text-xs font-mono-telemetry font-medium transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-0.5 ${card.badgeStyle}`}
                  >
                    {card.clusterTag}
                  </span>
                </div>

                <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                  <div data-biome-meta>
                    <div className="font-mono-telemetry text-xs text-[#8A847A]">
                      {card.clusterLabel}
                    </div>
                    <h3 className="font-headline font-semibold text-lg text-[#E9E9D7] mt-1.5 leading-snug group-hover:text-[#F49D56] transition-colors duration-200">
                      {card.species}
                    </h3>
                    <div className="text-xs text-[#B5B2A6] mt-1">{card.scientific}</div>
                  </div>

                  <div data-biome-meta className="space-y-2.5 pt-4 border-t border-[#E9E9D7]/[0.08]">
                    <div className="flex items-baseline justify-between gap-3 text-xs">
                      <span className="text-[#8A847A] shrink-0">Biome</span>
                      <span className="text-[#E9E9D7] text-right leading-snug">
                        {card.habitat}
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between gap-3 text-xs">
                      <span className="text-[#8A847A] shrink-0">Threat index</span>
                      <span className="font-mono-telemetry text-[#EA8C42] text-right">
                        <AnimatedNumber value={card.threatPct} scrollTriggered duration={0.85} />
                        {card.threatLabel.slice(String(card.threatPct).length)}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[#262421] rounded-sm overflow-hidden">
                      <div
                        data-threat-bar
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

      {/* 3. Analytical Pipeline */}
      <section
        ref={workflowSectionRef}
        className="w-full bg-[#161513] py-12 px-6 lg:px-8 border-t border-[#E9E9D7]/[0.08]"
      >
        <div className="max-w-7xl mx-auto space-y-7">
          <div
            data-workflow-header
            className="flex flex-col lg:flex-row lg:items-end justify-between gap-4"
          >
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

          <div data-workflow-grid className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div
              data-workflow-card
              className="w-full rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] p-4 space-y-2.5 shadow-[0_6px_18px_rgba(0,0,0,0.24)] hover:-translate-y-1 hover:border-[#EA8C42]/50 hover:shadow-[0_20px_40px_-12px_rgba(0,0,0,0.65)] transition-[transform,box-shadow,border-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
            >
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

            <div
              data-workflow-card
              className="w-full rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] p-4 space-y-2.5 shadow-[0_6px_18px_rgba(0,0,0,0.24)] hover:-translate-y-1 hover:border-[#EA8C42]/50 hover:shadow-[0_20px_40px_-12px_rgba(0,0,0,0.65)] transition-[transform,box-shadow,border-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
            >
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

            <div
              data-workflow-card
              className="w-full rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] p-4 space-y-2.5 shadow-[0_6px_18px_rgba(0,0,0,0.24)] hover:-translate-y-1 hover:border-[#EA8C42]/50 hover:shadow-[0_20px_40px_-12px_rgba(0,0,0,0.65)] transition-[transform,box-shadow,border-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
            >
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
          </div>
        </div>
      </section>

      <footer
        ref={footerRef}
        className="bg-[#12110F] border-t border-[#E9E9D7]/[0.08] py-3 px-6 lg:px-8 text-xs leading-4 text-[#8A847A]"
      >
        <div
          data-footer-inner
          className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3"
        >
          <span>
            BioCluster Ecological Telemetry Platform · Spatial K-Means &amp; Outlier Analytics
          </span>
          <span className="font-mono-telemetry text-[#B5B2A6]">
            Polars · DuckDB · ZSTD Parquet · Scikit-learn · UMAP · MapLibre GL
          </span>
        </div>
      </footer>
    </div>
  );
}
