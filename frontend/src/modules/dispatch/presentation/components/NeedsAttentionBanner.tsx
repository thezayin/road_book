"use client";

import { Sparkles } from "lucide-react";
import { LoadTone, TodoAlert } from "@/modules/dispatch/domain/loadModels";

function chipClasses(tone: LoadTone) {
  switch (tone) {
    case "warn":
      return "bg-amber-100/90 text-amber-900 border border-amber-200/80";
    case "info":
      return "bg-indigo-100/90 text-emerald-900 border border-emerald-200/80";
    case "ok":
      return "bg-indigo-100/90 text-indigo-900 border border-emerald-200/80";
    case "bad":
      return "bg-red-100/90 text-red-800 border border-red-200/80";
    default:
      return "bg-slate-100 text-slate-700 border border-slate-200";
  }
}

export function NeedsAttentionBanner({
  todos,
  onAction,
}: {
  todos: TodoAlert[];
  onAction: (label: string) => void;
}) {
  if (todos.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Needs attention"
      className="rounded-3xl border border-white/90 bg-white/70 backdrop-blur-xl px-6 py-5 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.07),inset_0_1px_1px_rgba(255,255,255,0.95)] ring-1 ring-slate-900/[0.05]"
    >
      <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-700">
        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Action Queue</span>
      </div>
      <h2 className="text-lg font-bold tracking-tight text-slate-900 mt-1">
        Today · {todos.length} {todos.length === 1 ? "thing needs" : "things need"} you
      </h2>
      <div className="flex flex-col mt-2.5 divide-y divide-slate-200/70">
        {todos.map((t) => (
          <div
            key={`${t.load}-${t.tag}`}
            className="flex flex-wrap gap-x-5 gap-y-2 items-center justify-between py-2.5"
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${chipClasses(
                  t.tone
                )}`}
              >
                <span aria-hidden="true">{t.glyph}</span> {t.tag}
              </span>
              <div className="text-sm text-slate-700">
                <span className="font-mono font-semibold text-slate-900">
                  {t.load}
                </span>{" "}
                · {t.text}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onAction(`${t.action} triggered for load ${t.load}.`)}
              className="min-h-[38px] px-3.5 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 shadow-2xs whitespace-nowrap transition cursor-pointer"
            >
              {t.action}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
