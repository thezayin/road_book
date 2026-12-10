"use client";

import { KpiCard } from "@/modules/dispatch/domain/loadModels";

export function KpiCards({ kpis }: { kpis: KpiCard[] }) {
  return (
    <section aria-label="Money at a glance" className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {kpis.map((k, idx) => {
        const accent =
          idx === 0
            ? "text-amber-700"
            : idx === 1
            ? "text-slate-900"
            : "text-emerald-700";
        return (
          <div
            key={k.label}
            className="rounded-3xl border border-white/90 bg-white/75 backdrop-blur-xl px-6 py-5 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.08),inset_0_1px_1px_rgba(255,255,255,0.95)] ring-1 ring-slate-900/[0.05]"
          >
            <div className="text-[11px] font-semibold tracking-wider uppercase text-slate-500">
              {k.label}
            </div>
            <div
              className={`text-4xl font-bold tracking-tight mt-1.5 tabular-nums ${accent}`}
            >
              {k.value}
            </div>
            <div className="text-xs text-slate-500 mt-1">{k.note}</div>
          </div>
        );
      })}
    </section>
  );
}
