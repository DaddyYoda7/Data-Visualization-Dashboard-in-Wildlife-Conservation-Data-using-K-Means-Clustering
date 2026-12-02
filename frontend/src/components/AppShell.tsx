"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Compass,
  Database,
  LayoutDashboard,
  SlidersHorizontal,
} from "lucide-react";
import React, { useRef } from "react";
import {
  ensureGsapRegistered,
  gsap,
  prefersReducedMotion,
  useIsomorphicLayoutEffect,
} from "@/lib/gsap-setup";
import { BioClusterLogo } from "./BioClusterLogo";

interface AppShellProps {
  children: React.ReactNode;
  activeK?: number;
  queryMs?: number;
  datasetCount?: number;
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/studio", label: "Clustering studio", icon: SlidersHorizontal },
  { href: "/lakehouse", label: "Data lakehouse", icon: Database },
  { href: "/", label: "Observatory", icon: Compass },
];

export function AppShell({ children, activeK, queryMs, datasetCount }: AppShellProps) {
  const pathname = usePathname();
  const shellRef = useRef<HTMLDivElement | null>(null);

  useIsomorphicLayoutEffect(() => {
    const root = shellRef.current;
    if (!root) return;
    ensureGsapRegistered();
    if (prefersReducedMotion()) return;
    if (typeof window !== "undefined" && window.sessionStorage.getItem("biocluster_shell_seen")) {
      return;
    }

    const ctx = gsap.context(() => {
      gsap.from("[data-shell-item]", {
        x: -10,
        opacity: 0,
        duration: 0.38,
        stagger: 0.04,
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
      gsap.from("[data-shell-engine]", {
        y: 10,
        opacity: 0,
        duration: 0.42,
        delay: 0.14,
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
    }, root);

    if (typeof window !== "undefined") {
      window.sessionStorage.setItem("biocluster_shell_seen", "1");
    }

    return () => ctx.revert();
  }, []);

  return (
    <div ref={shellRef} className="min-h-screen flex bg-[#161513] text-[#E9E9D7]">
      {/* Quiet 240px Sidebar */}
      <aside className="w-60 shrink-0 hidden md:flex flex-col justify-between bg-[#12110F] border-r border-[#E9E9D7]/[0.08] p-4">
        <div className="space-y-6">
          <Link data-shell-item href="/" className="flex items-center gap-2.5 px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA8C42] rounded-lg">
            <BioClusterLogo className="h-7 w-7 shrink-0" />
            <span className="font-headline font-semibold text-[17px] tracking-tight text-[#E9E9D7]">
              BioCluster
            </span>
          </Link>

          <div>
            <div data-shell-item className="px-2.5 mb-2 text-xs text-[#8A847A]">Workspace</div>
            <nav className="space-y-1" aria-label="Primary sidebar navigation">
              {NAV_ITEMS.map((item) => {
                const active = pathname === item.href;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    data-shell-item
                    href={item.href}
                    className={`h-9 flex items-center justify-between px-2.5 rounded-lg text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA8C42] ${
                      active
                        ? "bg-[#262421] text-[#E9E9D7] font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] border border-[#E9E9D7]/[0.08]"
                        : "text-[#B5B2A6] hover:bg-[#1C1A18] hover:text-[#E9E9D7]"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <span className="w-4 flex items-center justify-center shrink-0">
                        <Icon
                          className={`w-4 h-4 ${active ? "text-[#EA8C42]" : "text-[#8A847A]"}`}
                          strokeWidth={1.5}
                        />
                      </span>
                      <span>{item.label}</span>
                    </span>
                    {item.href === "/studio" && activeK ? (
                      <span className="font-mono-telemetry text-xs text-[#8A847A]">
                        k={activeK}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>

        <div data-shell-engine className="space-y-3">
          <div className="rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#8A847A]">Telemetry engine</span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#A3BD7A]" />
            </div>
            <div className="flex items-center gap-2 text-xs text-[#E9E9D7]">
              <Activity className="w-4 h-4 text-[#8A847A]" strokeWidth={1.5} />
              <span>DuckDB + Polars</span>
            </div>
            <div className="flex items-center justify-between text-xs text-[#8A847A] font-mono-telemetry pt-1 border-t border-[#E9E9D7]/[0.06]">
              <span>Query time</span>
              <span className="text-[#B5B2A6]">{queryMs ? `${queryMs} ms` : "Ready"}</span>
            </div>
            {typeof datasetCount === "number" ? (
              <div className="flex items-center justify-between text-xs text-[#8A847A] font-mono-telemetry">
                <span>Datasets</span>
                <span className="text-[#B5B2A6]">{datasetCount}</span>
              </div>
            ) : null}
          </div>

          <div className="px-2.5 py-2 text-xs text-[#8A847A]">
            <div className="text-[#B5B2A6] font-medium">GBIF Occurrence · IUCN v1</div>
            <div className="font-mono-telemetry text-[11px]">ZSTD Parquet · WGS84</div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="md:hidden h-14 flex items-center justify-between px-4 bg-[#12110F] border-b border-[#E9E9D7]/[0.08]">
          <Link href="/" className="flex items-center gap-2">
            <BioClusterLogo className="h-6 w-6" />
            <span className="font-headline font-semibold text-base">BioCluster</span>
          </Link>
          <div className="flex items-center gap-2 text-xs">
            <Link
              href="/dashboard"
              className="px-3 py-1.5 rounded-lg bg-[#262421] text-[#E9E9D7]"
            >
              Overview
            </Link>
            <Link
              href="/studio"
              className="px-3 py-1.5 rounded-lg bg-[#EA8C42] text-[#161513] font-medium"
            >
              Studio
            </Link>
          </div>
        </header>
        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}
