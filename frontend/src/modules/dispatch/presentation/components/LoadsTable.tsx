"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import {
  DocState,
  FILTER_TABS,
  FilterTab,
  LoadTone,
  UiLoadRow,
} from "@/modules/dispatch/domain/loadModels";

type SortColumn = "id" | "date" | "route" | "broker" | "rate" | "status";
type SortDirection = "asc" | "desc";

function chipClasses(tone: LoadTone) {
  switch (tone) {
    case "warn":
      return "bg-amber-100/90 text-amber-900 border border-amber-200/80";
    case "info":
      return "bg-sky-100/80 text-sky-900 border border-sky-200/80";
    case "ok":
      return "bg-emerald-100/90 text-emerald-800 border border-emerald-200/80";
    case "bad":
      return "bg-red-100/90 text-red-800 border border-red-200/80";
    default:
      return "bg-slate-100 text-slate-700 border border-slate-200/80";
  }
}

function docClasses(state: DocState) {
  switch (state) {
    case "ok":
      return "bg-emerald-50 text-emerald-700 border-emerald-200/80";
    case "miss":
      return "bg-amber-50 text-amber-800 border-dashed border-amber-300";
    default:
      return "bg-slate-100 text-slate-600 border-slate-200/80";
  }
}

function compareRows(a: UiLoadRow, b: UiLoadRow, col: SortColumn, dir: SortDirection): number {
  let cmp = 0;
  switch (col) {
    case "id":
      cmp = a.id.localeCompare(b.id, undefined, { numeric: true, sensitivity: "base" });
      break;
    case "date":
      cmp = a.sortTimestamp - b.sortTimestamp;
      if (cmp === 0) cmp = a.dateTime.localeCompare(b.dateTime);
      break;
    case "route":
      cmp = `${a.from} ${a.to}`.localeCompare(`${b.from} ${b.to}`, undefined, {
        sensitivity: "base",
      });
      break;
    case "broker":
      cmp = a.broker.localeCompare(b.broker, undefined, { sensitivity: "base" });
      break;
    case "rate":
      cmp = a.rateNum - b.rateNum;
      break;
    case "status":
      cmp = a.status.localeCompare(b.status, undefined, { sensitivity: "base" });
      break;
  }
  return dir === "asc" ? cmp : -cmp;
}

interface LoadsTableProps {
  loading: boolean;
  activeTab: FilterTab;
  rows: UiLoadRow[];
  onSelectTab: (tab: FilterTab) => void;
  onOpenRow: (row: UiLoadRow) => void;
}

export function LoadsTable({
  loading,
  activeTab,
  rows,
  onSelectTab,
  onOpenRow,
}: LoadsTableProps) {
  const [sortBy, setSortBy] = useState<SortColumn>("date");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");

  const handleSort = (col: SortColumn) => {
    if (sortBy === col) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(col);
      setSortDir(col === "date" || col === "rate" ? "desc" : "asc");
    }
  };

  const sortedRows = useMemo(() => {
    return [...rows].sort((a, b) => compareRows(a, b, sortBy, sortDir));
  }, [rows, sortBy, sortDir]);

  const renderSortIcon = (col: SortColumn) => {
    if (sortBy !== col) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />;
    }
    return sortDir === "asc" ? (
      <ArrowUp className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
    );
  };

  return (
    <section aria-label="Loads" className="space-y-4">
      <div
        role="tablist"
        aria-label="Filter loads"
        className="flex flex-wrap gap-2"
      >
        {FILTER_TABS.map((tab) => {
          const isSelected = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => onSelectTab(tab)}
              className={`min-h-[38px] px-4 rounded-full text-xs font-semibold transition cursor-pointer ${
                isSelected
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-white/75 hover:bg-white text-slate-600 hover:text-slate-900 border border-slate-200/80"
              }`}
            >
              {tab}
            </button>
          );
        })}
      </div>

      <div className="rounded-3xl border border-white/90 bg-white/80 backdrop-blur-xl shadow-[0_16px_40px_-14px_rgba(15,23,42,0.08),inset_0_1px_1px_rgba(255,255,255,0.95)] ring-1 ring-slate-900/[0.05] overflow-x-auto">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Loading dispatch loads...
          </div>
        ) : sortedRows.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No loads match this filter.
          </div>
        ) : (
          <table className="w-full min-w-[1020px] border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/70">
                <th className="text-left text-[11px] font-semibold tracking-wider uppercase text-slate-500 px-4 py-3.5 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort("id")}
                    className="inline-flex items-center gap-1.5 hover:text-slate-900 uppercase tracking-wider cursor-pointer"
                  >
                    <span>Load</span>
                    {renderSortIcon("id")}
                  </button>
                </th>
                <th className="text-left text-[11px] font-semibold tracking-wider uppercase text-slate-500 px-4 py-3.5 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort("date")}
                    className="inline-flex items-center gap-1.5 hover:text-slate-900 uppercase tracking-wider cursor-pointer"
                  >
                    <span>Date &amp; Time</span>
                    {renderSortIcon("date")}
                  </button>
                </th>
                <th className="text-left text-[11px] font-semibold tracking-wider uppercase text-slate-500 px-4 py-3.5 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort("route")}
                    className="inline-flex items-center gap-1.5 hover:text-slate-900 uppercase tracking-wider cursor-pointer"
                  >
                    <span>Route</span>
                    {renderSortIcon("route")}
                  </button>
                </th>
                <th className="text-left text-[11px] font-semibold tracking-wider uppercase text-slate-500 px-4 py-3.5 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort("broker")}
                    className="inline-flex items-center gap-1.5 hover:text-slate-900 uppercase tracking-wider cursor-pointer"
                  >
                    <span>Broker</span>
                    {renderSortIcon("broker")}
                  </button>
                </th>
                <th className="text-right text-[11px] font-semibold tracking-wider uppercase text-slate-500 px-4 py-3.5 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort("rate")}
                    className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 uppercase tracking-wider cursor-pointer ml-auto"
                  >
                    <span>Rate</span>
                    {renderSortIcon("rate")}
                  </button>
                </th>
                <th className="text-left text-[11px] font-semibold tracking-wider uppercase text-slate-500 px-4 py-3.5 whitespace-nowrap">
                  Paperwork
                </th>
                <th className="text-left text-[11px] font-semibold tracking-wider uppercase text-slate-500 px-4 py-3.5 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort("status")}
                    className="inline-flex items-center gap-1.5 hover:text-slate-900 uppercase tracking-wider cursor-pointer"
                  >
                    <span>Status</span>
                    {renderSortIcon("status")}
                  </button>
                </th>
                <th className="text-left text-[11px] font-semibold tracking-wider uppercase text-slate-500 px-4 py-3.5 whitespace-nowrap">
                  Next step
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedRows.map((r) => (
                <tr
                  key={r.id}
                  onClick={() => onOpenRow(r)}
                  className="hover:bg-emerald-50/35 transition cursor-pointer"
                >
                  <td className="px-4 py-3.5 text-sm font-mono font-semibold text-slate-900 whitespace-nowrap">
                    {r.id}
                  </td>
                  <td className="px-4 py-3.5 text-xs font-mono text-slate-600 whitespace-nowrap">
                    {r.dateTime}
                  </td>
                  <td className="px-4 py-3.5 text-sm text-slate-800">
                    <div className="flex items-center">
                      <span className="font-medium">{r.from}</span>
                      <span className="relative flex-none w-8 h-[1.5px] bg-slate-300 mx-2.5">
                        <span className="sr-only">to</span>
                        <span
                          aria-hidden="true"
                          className="absolute -left-1 -top-[3px] w-2 h-2 rounded-full bg-slate-400"
                        />
                        <span
                          aria-hidden="true"
                          className="absolute -right-1 -top-[3px] w-2 h-2 rounded-full bg-emerald-500"
                        />
                      </span>
                      <span className="font-medium">{r.to}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-sm text-slate-700">{r.broker}</td>
                  <td className="px-4 py-3.5 text-sm font-mono font-semibold text-slate-900 text-right whitespace-nowrap">
                    {r.rate}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex gap-1.5">
                      {r.docs.map((d) => (
                        <span
                          key={d.k}
                          title={d.title}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[11px] font-medium border ${docClasses(
                            d.state
                          )}`}
                        >
                          <span aria-hidden="true">
                            {d.state === "ok" ? "✓" : d.state === "miss" ? "!" : "–"}
                          </span>{" "}
                          {d.k}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${chipClasses(
                        r.stTone
                      )}`}
                    >
                      <span aria-hidden="true">{r.stGlyph}</span> {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenRow(r);
                      }}
                      className="min-h-[36px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-xs font-semibold text-slate-900 whitespace-nowrap transition cursor-pointer"
                    >
                      {r.next}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
