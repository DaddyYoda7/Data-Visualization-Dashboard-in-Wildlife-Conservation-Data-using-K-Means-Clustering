"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { ArrowRight, Database, Globe2, RefreshCw, UploadCloud } from "lucide-react";
import React, { useRef, useState } from "react";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { AppShell } from "@/components/AppShell";
import { fetchDatasets, fetchGbifDataset, uploadDatasetFile } from "@/lib/api-client";
import {
  ensureGsapRegistered,
  gsap,
  prefersReducedMotion,
  useIsomorphicLayoutEffect,
} from "@/lib/gsap-setup";

export default function LakehousePage() {
  const qc = useQueryClient();
  const { data: datasets = [], isLoading } = useQuery({
    queryKey: ["datasets"],
    queryFn: fetchDatasets,
  });

  const [isFetchingGbif, setIsFetchingGbif] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const lakehouseRef = useRef<HTMLDivElement | null>(null);
  const statusBannerRef = useRef<HTMLDivElement | null>(null);
  const tableCardRef = useRef<HTMLDivElement | null>(null);

  useIsomorphicLayoutEffect(() => {
    const root = lakehouseRef.current;
    if (!root) return;
    ensureGsapRegistered();
    if (prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      gsap.from("[data-lakehouse-header]", {
        y: 16,
        opacity: 0,
        duration: 0.48,
        ease: "power3.out",
        clearProps: "transform,opacity",
      });
      gsap.from("[data-lakehouse-card]", {
        y: 22,
        opacity: 0,
        duration: 0.55,
        stagger: 0.1,
        delay: 0.08,
        ease: "power3.out",
        clearProps: "transform,opacity",
      });
      gsap.from("[data-lakehouse-table]", {
        y: 20,
        opacity: 0,
        duration: 0.55,
        ease: "power3.out",
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: "[data-lakehouse-table]",
          start: "top 90%",
          once: true,
        },
      });
    }, root);

    return () => ctx.revert();
  }, []);

  useIsomorphicLayoutEffect(() => {
    if (!statusMsg || !statusBannerRef.current) return;
    ensureGsapRegistered();
    if (prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      gsap.from(statusBannerRef.current, {
        y: 8,
        opacity: 0,
        duration: 0.3,
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
    }, statusBannerRef);

    return () => ctx.revert();
  }, [statusMsg]);

  useIsomorphicLayoutEffect(() => {
    if (isLoading || datasets.length === 0 || !tableCardRef.current) return;
    ensureGsapRegistered();
    if (prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      gsap.from("[data-lakehouse-row]", {
        y: 10,
        opacity: 0,
        duration: 0.35,
        stagger: 0.04,
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
    }, tableCardRef);

    return () => ctx.revert();
  }, [isLoading, datasets.length]);

  const handleRefreshGbif = async () => {
    setIsFetchingGbif(true);
    setStatusMsg("Querying open GBIF Occurrence and IUCN APIs");
    try {
      const ds = await fetchGbifDataset(250, true);
      await qc.invalidateQueries({ queryKey: ["datasets"] });
      setStatusMsg(
        `Ingested ${ds.row_count.toLocaleString()} GBIF observations into ZSTD Parquet and DuckDB`
      );
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "GBIF refresh failed");
    } finally {
      setIsFetchingGbif(false);
    }
  };

  const handleFileUpload = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    setStatusMsg(`Validating ${file.name} via Polars and Pandera`);
    try {
      const ds = await uploadDatasetFile(file);
      await qc.invalidateQueries({ queryKey: ["datasets"] });
      setStatusMsg(
        `Uploaded ${ds.name}: ${ds.row_count.toLocaleString()} valid rows (${ds.quarantined_count} quarantined)`
      );
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <AppShell datasetCount={datasets.length}>
      <div ref={lakehouseRef} className="p-6 max-w-6xl mx-auto space-y-6">
        <div data-lakehouse-header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-headline font-semibold text-2xl text-[#E9E9D7]">
              Data lakehouse and ingestion
            </h1>
            <p className="text-xs text-[#8A847A] mt-1">
              Manage ZSTD Apache Parquet tables, Pandera validation, and open GBIF wildlife sync
            </p>
          </div>
          <Link
            href="/studio"
            className="h-9 inline-flex items-center gap-1.5 px-4 rounded-lg bg-[#EA8C42] hover:bg-[#e18238] active:scale-[0.98] text-[#161513] font-medium text-xs transition-[background-color,transform] duration-150"
          >
            <span>Cluster in studio</span>
            <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div data-lakehouse-card className="rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] p-5 space-y-3">
            <div className="flex items-center gap-2 text-[#B5B2A6]">
              <Globe2 className="w-4 h-4 text-[#8A847A]" strokeWidth={1.5} />
              <h2 className="font-headline font-medium text-base text-[#E9E9D7]">
                GBIF open wildlife API
              </h2>
            </div>
            <p className="text-xs text-[#B5B2A6] leading-relaxed">
              Fetches georeferenced conservation sightings and IUCN Red List categories across 20
              species directly from <code className="font-mono-telemetry">api.gbif.org/v1</code>
              with no key required.
            </p>
            <button
              type="button"
              disabled={isFetchingGbif}
              onClick={handleRefreshGbif}
              className="h-9 inline-flex items-center gap-2 px-4 rounded-lg bg-[#262421] hover:bg-[#302d29] active:scale-[0.98] border border-[#E9E9D7]/[0.12] text-[#E9E9D7] font-medium text-xs disabled:opacity-50 transition-[background-color,transform] duration-150"
            >
              <RefreshCw
                className={`w-4 h-4 text-[#A3BD7A] ${isFetchingGbif ? "animate-spin" : ""}`}
                strokeWidth={1.5}
              />
              <span>{isFetchingGbif ? "Fetching GBIF..." : "Sync GBIF dataset"}</span>
            </button>
          </div>

          <div data-lakehouse-card className="rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] p-5 space-y-3">
            <div className="flex items-center gap-2 text-[#B5B2A6]">
              <UploadCloud className="w-4 h-4 text-[#8A847A]" strokeWidth={1.5} />
              <h2 className="font-headline font-medium text-base text-[#E9E9D7]">
                Upload CSV, Parquet, or JSONL
              </h2>
            </div>
            <p className="text-xs text-[#B5B2A6] leading-relaxed">
              Streams through Polars and Pandera validation, quarantining malformed coordinates and
              writing clean records into ZSTD Parquet.
            </p>
            <label className="h-9 inline-flex items-center gap-2 px-4 rounded-lg bg-[#262421] hover:bg-[#302d29] active:scale-[0.98] border border-[#E9E9D7]/[0.12] text-xs font-medium text-[#E9E9D7] cursor-pointer transition-[background-color,transform] duration-150">
              <UploadCloud className="w-4 h-4 text-[#EA8C42]" strokeWidth={1.5} />
              <span>{isUploading ? "Ingesting..." : "Choose dataset file"}</span>
              <input
                type="file"
                accept=".csv,.parquet,.jsonl,.ndjson"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {statusMsg ? (
          <div
            ref={statusBannerRef}
            className="p-3 rounded-lg bg-[#1C1A18] border border-[#A3BD7A]/40 text-xs font-mono-telemetry text-[#A3BD7A]"
          >
            {statusMsg}
          </div>
        ) : null}

        <div
          ref={tableCardRef}
          data-lakehouse-table
          className="rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] overflow-hidden"
        >
          <div className="px-5 py-3 border-b border-[#E9E9D7]/[0.08] flex items-center gap-2 bg-[#161513]">
            <Database className="w-4 h-4 text-[#8A847A]" strokeWidth={1.5} />
            <h2 className="font-headline font-medium text-sm text-[#E9E9D7]">
              Registered lakehouse datasets (<AnimatedNumber value={datasets.length} duration={0.5} />)
            </h2>
          </div>

          {isLoading ? (
            <div className="p-6 text-xs text-[#8A847A]">Loading DuckDB catalog</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#161513] border-b border-[#E9E9D7]/[0.08] text-[#8A847A]">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Dataset name</th>
                    <th className="px-4 py-2.5 font-medium">Source</th>
                    <th className="px-4 py-2.5 font-medium">Valid rows</th>
                    <th className="px-4 py-2.5 font-medium">Quarantined</th>
                    <th className="px-4 py-2.5 font-medium">Features</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9E9D7]/[0.06]">
                  {datasets.map((ds) => (
                    <tr
                      key={ds.dataset_id}
                      data-lakehouse-row
                      className="hover:bg-[#262421]/60 transition-colors duration-150"
                    >
                      <td className="px-4 py-3 font-medium text-[#E9E9D7]">{ds.name}</td>
                      <td className="px-4 py-3 font-mono-telemetry text-[#A3BD7A]">
                        {ds.source_type}
                      </td>
                      <td className="px-4 py-3 font-mono-telemetry text-[#E9E9D7]">
                        {ds.row_count.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-mono-telemetry text-[#EA8C42]">
                        {ds.quarantined_count}
                      </td>
                      <td className="px-4 py-3 font-mono-telemetry text-xs text-[#B5B2A6]">
                        {ds.feature_columns.join(", ")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
