"use client";

import Link from "next/link";
import { Download, FileText, Filter, SlidersHorizontal, Trees } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { generateClusterBrief } from "@/lib/api-client";
import {
  ensureGsapRegistered,
  gsap,
  prefersReducedMotion,
  useIsomorphicLayoutEffect,
} from "@/lib/gsap-setup";
import { getClusterColor } from "@/lib/palette";
import type { ClusterProfile, ObservationRow } from "@/lib/types";

interface ClusterDossierProps {
  runId: string;
  profile: ClusterProfile | undefined;
  inspectedRow: ObservationRow | null;
  onFilterToCluster: (cid: number) => void;
  exportCsvUrl: string;
}

export function ClusterDossier({
  runId,
  profile,
  inspectedRow,
  onFilterToCluster,
  exportCsvUrl,
}: ClusterDossierProps) {
  const [briefText, setBriefText] = useState<string | null>(null);
  const [briefModel, setBriefModel] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);

  const inspectedRef = useRef<HTMLDivElement | null>(null);
  const briefRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setBriefText(null);
    setBriefError(null);
  }, [runId, profile?.cluster_id]);

  useIsomorphicLayoutEffect(() => {
    if (!inspectedRow || !inspectedRef.current) return;
    ensureGsapRegistered();
    if (prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.from(inspectedRef.current, {
        y: 8,
        opacity: 0,
        duration: 0.3,
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
    }, inspectedRef);
    return () => ctx.revert();
  }, [inspectedRow?.record_id]);

  useIsomorphicLayoutEffect(() => {
    if (!briefText || !briefRef.current) return;
    ensureGsapRegistered();
    if (prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.from(briefRef.current, {
        y: 10,
        opacity: 0,
        duration: 0.4,
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
    }, briefRef);
    return () => ctx.revert();
  }, [briefText]);

  if (!profile) return null;
  const accent = getClusterColor(profile.cluster_id);

  const handleGenerateBrief = async () => {
    setIsGenerating(true);
    setBriefError(null);
    try {
      const res = await generateClusterBrief(runId, profile.cluster_id);
      setBriefText(res.brief);
      setBriefModel(res.model);
    } catch (err) {
      setBriefError(err instanceof Error ? err.message : "Brief generation failed");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] p-5 flex flex-col justify-between gap-4">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span
              className="font-mono-telemetry text-xs font-medium"
              style={{ color: accent }}
            >
              Cluster C{profile.cluster_id} dossier
            </span>
            <h3 className="font-headline font-semibold text-base text-[#E9E9D7] mt-0.5 leading-snug">
              {profile.semantic_label}
            </h3>
          </div>
          <span className="font-mono-telemetry text-xs px-2 py-0.5 rounded-md bg-[#262421] text-[#E9E9D7] border border-[#E9E9D7]/[0.1] shrink-0">
            {profile.dominant_iucn}
          </span>
        </div>

        <div className="rounded-lg bg-[#161513] border border-[#E9E9D7]/[0.06] p-3 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#262421] flex items-center justify-center shrink-0">
            <Trees className="w-4 h-4 text-[#B5B2A6]" strokeWidth={1.5} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-[#E9E9D7] truncate">
              {profile.dominant_habitat}
            </div>
            <div className="text-xs text-[#8A847A] truncate">
              Threat: {profile.dominant_threat}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg bg-[#161513] p-3 border border-[#E9E9D7]/[0.06]">
            <div className="text-xs text-[#8A847A]">Cluster size</div>
            <div className="font-mono-telemetry text-lg font-medium text-[#E9E9D7] mt-0.5">
              <AnimatedNumber value={profile.record_count} duration={0.65} />
            </div>
          </div>
          <div className="rounded-lg bg-[#161513] p-3 border border-[#E9E9D7]/[0.06]">
            <div className="text-xs text-[#8A847A]">p95 cutoff dist</div>
            <div className="font-mono-telemetry text-lg font-medium text-[#EA8C42] mt-0.5">
              <AnimatedNumber value={profile.p95_distance} decimals={2} duration={0.65} />
            </div>
          </div>
          <div className="rounded-lg bg-[#161513] p-3 border border-[#E9E9D7]/[0.06]">
            <div className="text-xs text-[#8A847A]">Mean habitat</div>
            <div className="font-mono-telemetry text-base font-medium text-[#A3BD7A] mt-0.5">
              <AnimatedNumber
                value={Number(profile.centroid_raw.habitat_quality_score ?? 0)}
                decimals={1}
                duration={0.65}
              />
              /100
            </div>
          </div>
          <div className="rounded-lg bg-[#161513] p-3 border border-[#E9E9D7]/[0.06]">
            <div className="text-xs text-[#8A847A]">Mean threat</div>
            <div className="font-mono-telemetry text-base font-medium text-[#E05A47] mt-0.5">
              <AnimatedNumber
                value={Number(profile.centroid_raw.threat_level_score ?? 0)}
                decimals={2}
                duration={0.65}
              />
              /10
            </div>
          </div>
        </div>

        {inspectedRow ? (
          <div
            ref={inspectedRef}
            className="rounded-lg bg-[#161513] border border-[#EA8C42]/40 p-3 space-y-1"
          >
            <div className="font-mono-telemetry text-xs text-[#EA8C42]">
              Inspected record · {inspectedRow.record_id}
            </div>
            <div className="text-xs font-medium text-[#E9E9D7]">
              {inspectedRow.species_name} ({inspectedRow.iucn_status})
            </div>
            <div className="text-xs text-[#8A847A]">
              {inspectedRow.region}, {inspectedRow.country} · {inspectedRow.observed_date}
            </div>
          </div>
        ) : null}

        {briefText ? (
          <div
            ref={briefRef}
            data-lenis-prevent
            className="rounded-lg bg-[#161513] border border-[#E9E9D7]/[0.1] p-3 space-y-1.5 max-h-56 overflow-y-auto"
          >
            <div className="flex items-center justify-between text-[11px] font-mono-telemetry text-[#A3BD7A]">
              <span>Groq ecological brief</span>
              <span className="text-[#8A847A]">{briefModel}</span>
            </div>
            <div className="text-xs text-[#E9E9D7] whitespace-pre-wrap leading-relaxed">
              {briefText}
            </div>
          </div>
        ) : null}

        {briefError ? (
          <div className="p-2.5 rounded-lg bg-[#E05A47]/15 border border-[#E05A47]/40 text-xs text-[#F29C8E]">
            {briefError}
          </div>
        ) : null}
      </div>

      <div className="space-y-2 pt-3 border-t border-[#E9E9D7]/[0.08]">
        <button
          type="button"
          onClick={() => onFilterToCluster(profile.cluster_id)}
          className="h-9 w-full flex items-center justify-center gap-2 px-3 rounded-lg bg-[#EA8C42] hover:bg-[#e18238] active:scale-[0.98] text-[#161513] font-medium text-xs transition-[background-color,transform] duration-150"
        >
          <Filter className="w-4 h-4" strokeWidth={1.5} />
          <span>Isolate cluster C{profile.cluster_id} on map</span>
        </button>
        <button
          type="button"
          disabled={isGenerating}
          onClick={handleGenerateBrief}
          className="h-9 w-full flex items-center justify-center gap-2 px-3 rounded-lg bg-[#262421] hover:bg-[#302d29] border border-[#E9E9D7]/[0.1] text-xs font-medium text-[#E9E9D7] disabled:opacity-50 transition-colors duration-150"
        >
          <FileText className="w-4 h-4 text-[#A3BD7A]" strokeWidth={1.5} />
          <span>{isGenerating ? "Generating brief..." : "Generate Groq field brief"}</span>
        </button>
        <div className="grid grid-cols-2 gap-2">
          <a
            href={exportCsvUrl}
            className="h-9 flex items-center justify-center gap-1.5 px-2.5 rounded-lg bg-[#262421] hover:bg-[#302d29] border border-[#E9E9D7]/[0.08] text-xs font-medium text-[#E9E9D7] transition-colors duration-150"
          >
            <Download className="w-4 h-4 text-[#8A847A]" strokeWidth={1.5} />
            <span>Export CSV</span>
          </a>
          <Link
            href="/studio"
            className="h-9 flex items-center justify-center gap-1.5 px-2.5 rounded-lg bg-[#262421] hover:bg-[#302d29] border border-[#E9E9D7]/[0.08] text-xs font-medium text-[#E9E9D7] transition-colors duration-150"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#8A847A]" strokeWidth={1.5} />
            <span>Re-tune k</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
