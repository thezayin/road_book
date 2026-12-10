"use client";

import { Truck, LogOut } from "lucide-react";

interface SidebarNavProps {
  activeNav: string;
  loadsCount: number;
  onSelectNav: (nav: string) => void;
  onSignOut: () => void;
}

const NAV_ITEMS = [
  { label: "Loads", d: "M4 6h16M4 12h16M4 18h10" },
  { label: "Upload", d: "M12 16V4m0 0l-4 4m4-4l4 4M4 20h16" },
  { label: "Invoices", d: "M7 3h8l4 4v14H7zM15 3v4h4M10 12h6M10 16h6" },
  { label: "Settlements", d: "M12 3v18M17 7H9.5a3 3 0 000 6h5a3 3 0 010 6H7" },
  {
    label: "Drivers and carriers",
    d: "M16 8a4 4 0 11-8 0 4 4 0 018 0zM4 21c0-4 3.6-6 8-6s8 2 8 6",
  },
  { label: "Settings", d: "M4 8h10M18 8h2M4 16h2M10 16h10M14 6v4M6 14v4" },
];

export function SidebarNav({
  activeNav,
  loadsCount,
  onSelectNav,
  onSignOut,
}: SidebarNavProps) {
  return (
    <aside className="relative overflow-hidden lg:overflow-y-auto w-full lg:w-[272px] lg:h-screen lg:sticky lg:top-0 shrink-0 bg-[#141a17] text-white px-4 py-6 flex flex-col gap-7 border-b lg:border-b-0 lg:border-r border-emerald-950/60">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 h-64 w-64 rounded-full bg-emerald-400/20 blur-3xl"
      />

      <div className="relative z-10 flex items-center justify-between gap-2 px-1">
        <div className="inline-flex items-center gap-2 rounded-full bg-white/[0.08] backdrop-blur-md border border-white/15 px-3 py-1.5 text-[11px] font-semibold tracking-wider uppercase text-white/95">
          <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
          ROADBOOK
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 backdrop-blur-md border border-emerald-300/25 px-2.5 py-1 text-[11px] font-medium text-emerald-200">
          <Truck className="w-3 h-3 text-emerald-300" />
          Fleet OS
        </span>
      </div>

      <nav aria-label="Main" className="relative z-10 flex flex-col gap-1">
        {NAV_ITEMS.map((item) => {
          const isOn = activeNav === item.label;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => onSelectNav(item.label)}
              aria-current={isOn ? "page" : undefined}
              className={`flex items-center gap-3 min-h-[44px] px-3.5 rounded-xl text-sm text-left transition cursor-pointer ${
                isOn
                  ? "bg-white/[0.14] text-white font-semibold border border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]"
                  : "text-slate-300/85 font-medium hover:bg-white/[0.07] hover:text-white border border-transparent"
              }`}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className={`shrink-0 ${isOn ? "text-emerald-400" : "text-slate-400"}`}
              >
                <path d={item.d} />
              </svg>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="relative z-10 mt-auto space-y-3">
        <div className="rounded-2xl bg-white/[0.06] backdrop-blur-xl border border-white/15 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-white">Free plan</span>
            <span className="text-emerald-300 font-medium">Active</span>
          </div>
          <div className="text-xs text-slate-300/85 mt-1">
            {Math.min(loadsCount, 5)} of 5 loads used this month
          </div>
          <div className="h-1.5 rounded-full bg-white/[0.14] mt-3 overflow-hidden">
            <div
              style={{ width: `${Math.min(100, (loadsCount / 5) * 100)}%` }}
              className="h-1.5 rounded-full bg-emerald-400"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="w-full min-h-[40px] px-3.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] backdrop-blur-md border border-white/15 text-xs font-medium text-slate-200 hover:text-white inline-flex items-center justify-center gap-2 transition cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5 text-emerald-300" />
          <span>Sign out</span>
        </button>
      </div>
    </aside>
  );
}
