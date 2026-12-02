"use client";

import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
} from "@tanstack/react-table";
import { AlertTriangle, ArrowUpDown, Search } from "lucide-react";
import React, { useMemo, useState } from "react";
import { getClusterColor, IUCN_BADGE_STYLE } from "@/lib/palette";
import type { ObservationRow } from "@/lib/types";

interface AnomalyTableProps {
  rows: ObservationRow[];
  anomaliesOnly: boolean;
  onToggleAnomaliesOnly: () => void;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  onInspectRow: (row: ObservationRow) => void;
}

const colHelper = createColumnHelper<ObservationRow>();

export function AnomalyTable({
  rows,
  anomaliesOnly,
  onToggleAnomaliesOnly,
  searchQuery,
  onSearchChange,
  onInspectRow,
}: AnomalyTableProps) {
  const [sorting, setSorting] = useState<SortingState>([
    { id: "centroid_distance", desc: true },
  ]);

  const columns = useMemo(
    () => [
      colHelper.accessor("record_id", {
        header: "Record ID",
        cell: (info) => (
          <span className="font-mono-telemetry text-xs text-[#B5B2A6]">
            {info.getValue()}
          </span>
        ),
      }),
      colHelper.accessor("species_name", {
        header: "Species",
        cell: (info) => {
          const r = info.row.original;
          return (
            <div>
              <div className="font-medium text-xs text-[#E9E9D7]">{r.species_name}</div>
              <div className="text-xs text-[#8A847A]">
                {r.scientific_name} · {r.taxonomic_class}
              </div>
            </div>
          );
        },
      }),
      colHelper.accessor("cluster_id", {
        header: "Cluster",
        cell: (info) => {
          const cid = info.getValue();
          const c = getClusterColor(cid);
          return (
            <span className="inline-flex items-center gap-1.5 font-mono-telemetry text-xs text-[#E9E9D7]">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: c }} />
              C{cid}
            </span>
          );
        },
      }),
      colHelper.accessor("centroid_distance", {
        header: "Centroid dist",
        cell: (info) => {
          const dist = info.getValue();
          const anom = info.row.original.is_anomaly;
          return (
            <span
              className={`font-mono-telemetry text-xs ${
                anom ? "text-[#EA8C42] font-medium" : "text-[#E9E9D7]"
              }`}
            >
              {dist.toFixed(2)} {anom ? "· p95" : ""}
            </span>
          );
        },
      }),
      colHelper.accessor("primary_threat", {
        header: "Threat and region",
        cell: (info) => {
          const r = info.row.original;
          return (
            <div>
              <div className="text-xs text-[#E9E9D7]">{r.primary_threat}</div>
              <div className="text-xs text-[#8A847A]">
                {r.region}, {r.country}
              </div>
            </div>
          );
        },
      }),
      colHelper.accessor("iucn_status", {
        header: "IUCN",
        cell: (info) => {
          const code = info.getValue();
          const st = IUCN_BADGE_STYLE[code] ?? IUCN_BADGE_STYLE.DD;
          return (
            <span
              className={`font-mono-telemetry text-xs px-2 py-0.5 rounded-md border ${st.bg} ${st.text}`}
            >
              {code}
            </span>
          );
        },
      }),
      colHelper.display({
        id: "action",
        header: "Action",
        cell: (info) => (
          <button
            type="button"
            onClick={() => onInspectRow(info.row.original)}
            className="px-2.5 py-1 rounded-md bg-[#262421] hover:bg-[#EA8C42] hover:text-[#161513] text-xs font-medium text-[#E9E9D7] transition-colors duration-150"
          >
            Inspect
          </button>
        ),
      }),
    ],
    [onInspectRow]
  );

  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <div className="rounded-xl bg-[#1C1A18] border border-[#E9E9D7]/[0.08] overflow-hidden flex flex-col">
      <div className="px-4 py-3 border-b border-[#E9E9D7]/[0.08] flex flex-wrap items-center justify-between gap-3 bg-[#161513]">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-[#8A847A]" strokeWidth={1.5} />
          <div>
            <h3 className="font-headline font-medium text-sm text-[#E9E9D7]">
              Telemetry outlier queue
            </h3>
            <p className="text-xs text-[#8A847A]">
              Observations ranked by Euclidean distance to assigned centroid
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#8A847A] absolute left-2.5 top-1/2 -translate-y-1/2"
              strokeWidth={1.5}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search species or ID"
              className="h-8 pl-8 pr-3 rounded-lg bg-[#12110F] border border-[#E9E9D7]/[0.1] text-xs text-[#E9E9D7] placeholder:text-[#8A847A] focus:outline-none focus:border-[#EA8C42] w-56"
            />
          </div>

          <button
            type="button"
            onClick={onToggleAnomaliesOnly}
            className={`h-8 px-3 rounded-lg text-xs font-mono-telemetry border transition-colors duration-150 ${
              anomaliesOnly
                ? "bg-[#E05A47]/20 border-[#E05A47]/50 text-[#F29C8E] font-medium"
                : "bg-[#12110F] border-[#E9E9D7]/[0.1] text-[#B5B2A6] hover:text-[#E9E9D7]"
            }`}
          >
            {anomaliesOnly ? "p95 outliers only: ON" : "p95 outliers only: OFF"}
          </button>
        </div>
      </div>

      <div data-lenis-prevent className="overflow-x-auto max-h-80">
        <table className="w-full text-left border-collapse">
          <thead className="bg-[#161513] sticky top-0 z-10 border-b border-[#E9E9D7]/[0.08]">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => (
                  <th
                    key={header.id}
                    onClick={header.column.getToggleSortingHandler()}
                    className="px-4 py-2.5 text-xs font-medium text-[#8A847A] cursor-pointer select-none"
                  >
                    <span className="inline-flex items-center gap-1">
                      {flexRender(header.column.columnDef.header, header.getContext())}
                      {header.column.getCanSort() ? (
                        <ArrowUpDown className="w-3.5 h-3.5 text-[#8A847A]" strokeWidth={1.5} />
                      ) : null}
                    </span>
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-[#E9E9D7]/[0.06]">
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-xs text-[#8A847A]">
                  No wildlife observations match the active filters
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr key={row.id} className="hover:bg-[#262421]/60 transition-colors duration-150">
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-2.5 align-middle">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
