"use client";

import Link from "next/link";
import { Truck, Sparkles } from "lucide-react";

interface AuthShellProps {
  badge?: string;
  sectionTitle?: string;
  headline: string;
  subcopy: string;
  highlights: string[];
  footerNote?: string;
  bottomLinkText: string;
  bottomLinkHref: string;
  children: React.ReactNode;
}

export function AuthShell({
  badge = "ROADBOOK DISPATCH",
  sectionTitle = "Built for Dispatch",
  headline,
  subcopy,
  highlights,
  footerNote = "Don't have a dispatch workspace yet?",
  bottomLinkText,
  bottomLinkHref,
  children,
}: AuthShellProps) {
  return (
    <main className="min-h-screen bg-[#f3f5f4] flex items-center justify-center p-4 sm:p-8 text-slate-900">
      <div className="w-full max-w-5xl rounded-[28px] bg-white border border-slate-200/80 shadow-[0_20px_60px_-15px_rgba(15,23,42,0.08)] p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-12 gap-2">
        <section className="relative overflow-hidden lg:col-span-5 rounded-[22px] bg-[#141a17] text-white p-7 sm:p-8 flex flex-col justify-between border border-emerald-950/60">
          {/* Top-center ambient emerald glass glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 h-72 w-72 rounded-full bg-emerald-400/25 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/[0.07] via-transparent to-emerald-950/40"
          />
          {/* Subtle bottom-right concentric ring */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 -right-12 h-56 w-56 rounded-full border-[22px] border-emerald-400/[0.08]"
          />

          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/[0.08] backdrop-blur-md border border-white/15 px-3.5 py-1.5 text-[11px] font-semibold tracking-wider uppercase text-white/95 shadow-sm">
                <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                {badge}
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 backdrop-blur-md border border-emerald-300/25 px-3 py-1 text-xs font-medium text-emerald-200">
                <Truck className="w-3.5 h-3.5 text-emerald-300" />
                Fleet OS
              </span>
            </div>

            <h2 className="mt-9 text-2xl sm:text-[28px] font-bold tracking-tight leading-[1.2] text-white">
              {headline}
            </h2>
            <p className="mt-3.5 text-sm text-slate-300/90 leading-relaxed">
              {subcopy}
            </p>

            <div className="mt-7 rounded-2xl bg-white/[0.06] backdrop-blur-xl border border-white/15 p-4 space-y-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                {sectionTitle}
              </div>
              <ul className="space-y-2 text-xs text-slate-200/90">
                {highlights.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="text-emerald-400 mt-0.5">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="relative z-10 mt-9 pt-5 border-t border-white/10 space-y-3">
            <p className="text-xs text-slate-300/80">{footerNote}</p>
            <Link
              href={bottomLinkHref}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.1] hover:bg-white/[0.16] backdrop-blur-md border border-white/20 px-4 py-2 text-xs font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.15)] transition"
            >
              {bottomLinkText}
            </Link>
          </div>
        </section>

        <section className="relative overflow-hidden lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center bg-gradient-to-br from-slate-50/90 via-white to-emerald-50/40 rounded-[22px]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 right-8 h-56 w-56 rounded-full bg-emerald-200/35 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-6 left-12 h-48 w-48 rounded-full bg-teal-100/40 blur-3xl"
          />
          <div className="relative z-10">{children}</div>
        </section>
      </div>
    </main>
  );
}
