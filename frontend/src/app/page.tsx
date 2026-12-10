"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  Mail,
  ShieldCheck,
  Truck,
  Users,
  Layers,
  Calculator,
} from "lucide-react";
import { createSupabaseClient } from "@/core/auth/supabaseClient";
import { clearLoginTimestamp, isSessionExpired } from "@/core/session/sessionPolicy";

type ConsoleTab = "board" | "ocr" | "billing" | "team";
type PlanKey = "free" | "solo" | "agency" | "team";

const SAMPLE_LOADS = [
  {
    id: "LD-4821",
    lane: "Chicago, IL -> Atlanta, GA",
    broker: "Apex Logistics",
    driver: "Tariq Mahmood",
    rate: "$2,450",
    stage: "IN TRANSIT",
  },
  {
    id: "LD-4822",
    lane: "Dallas, TX -> Houston, TX",
    broker: "LoneStar Freight",
    driver: "Samira Khan",
    rate: "$1,180",
    stage: "POD UPLOADED",
  },
  {
    id: "LD-4823",
    lane: "Columbus, OH -> Nashville, TN",
    broker: "Heartland Haulers",
    driver: "Hannah Patel",
    rate: "$1,790",
    stage: "READY TO INVOICE",
  },
];

const PIPELINE_STAGES = [
  {
    step: "1. Rate Con & Load",
    title: "Extract Rate Confirmations & Enforce Quota",
    summary:
      "Upload a PDF or image rate confirmation, extract lane, broker, and rate fields, and verify monthly load quota before creating the load.",
    bullets: [
      "Parses origin, destination, reference number, rate, and fuel surcharge",
      "Enforces 5 loads/month on Free tier and unlimited on paid plans",
      "Assigns tenant-scoped IDs with strict multi-tenant isolation",
    ],
    code: `export async function createLoadWithQuota(input: NewLoadInput) {
  await assertMonthlyQuota(input.tenantId, input.planTier);
  return dispatchRepo.insertLoad({
    tenantId: input.tenantId,
    referenceNumber: input.referenceNumber,
    rateUsd: input.rateUsd,
    status: "BOOKED",
  });
}`,
  },
  {
    step: "2. Dispatch & Kanban",
    title: "Move Loads Across Dispatch Stages",
    summary:
      "Track every load from booked to delivered with clear driver and broker assignments, paperwork checklists, and instant status updates.",
    bullets: [
      "Kanban & table views for active dispatchers and owners",
      "Paperwork checklist tracking for Rate Con, BOL, and POD",
      "Real-time presence and audit trail on state changes",
    ],
    code: `await dispatchService.transitionLoadStage({
  loadId: "LD-4821",
  tenantId: currentUser.tenantId,
  nextStage: "IN_TRANSIT",
  actorId: currentUser.id,
});`,
  },
  {
    step: "3. Invoices & Settlements",
    title: "Generate & Email Broker Invoices and Driver Settlements",
    summary:
      "Calculate driver split percentages and deductions automatically, then send formatted invoice or settlement emails via Brevo/SMTP.",
    bullets: [
      "Configurable default split %, deductions, and payment terms",
      "One-click invoice & settlement email delivery with audit logging",
      "Exportable records and margin visibility across lanes",
    ],
    code: `await billingService.sendSettlementEmail({
  recipientEmail: driver.email,
  settlementNumber: "STL-4821",
  grossAmount: "$2,450",
  netPayout: "$1,935",
});`,
  },
  {
    step: "4. Team & Security",
    title: "Role-Based Access, Seat Limits & GDPR Controls",
    summary:
      "Invite dispatchers, drivers, and admins within your plan's seat limit while protecting account sessions and data compliance.",
    bullets: [
      "Owner, Admin, Dispatcher, and Driver tenant roles",
      "48-hour session enforcement and instant account suspension",
      "Built-in GDPR data export and account erasure endpoints",
    ],
    code: `requireTenantRoles(TenantRole.OWNER, TenantRole.ADMIN)
// Checks plan seat limit before sending invite & logging audit event`,
  },
];

const PLANS: Record<
  PlanKey,
  {
    name: string;
    price: string;
    cadence: string;
    quotaLabel: string;
    monthlyLoads: number | null;
    seats: number;
    description: string;
  }
> = {
  free: {
    name: "Free",
    price: "$0",
    cadence: "/ month",
    quotaLabel: "5 loads / mo",
    monthlyLoads: 5,
    seats: 1,
    description: "Start fast with up to 5 loads per month, core dispatch board, and calculators.",
  },
  solo: {
    name: "Solo",
    price: "$19",
    cadence: "/ month",
    quotaLabel: "Unlimited loads",
    monthlyLoads: null,
    seats: 1,
    description: "Built for owner-operators running unlimited loads, rate-con extraction, and billing.",
  },
  agency: {
    name: "Agency",
    price: "$49",
    cadence: "/ month",
    quotaLabel: "Unlimited loads · 5 seats",
    monthlyLoads: null,
    seats: 5,
    description: "For small dispatch teams managing multi-driver loads, invoices, and settlements.",
  },
  team: {
    name: "Team",
    price: "$99",
    cadence: "/ month",
    quotaLabel: "Unlimited loads · 25 seats",
    monthlyLoads: null,
    seats: 25,
    description: "High-capacity operations for growing fleets with larger dispatcher and driver rosters.",
  },
};

export default function HomePage() {
  const router = useRouter();
  const [checkingSession, setCheckingSession] = useState(true);
  const [activeTab, setActiveTab] = useState<ConsoleTab>("board");
  const [activeStage, setActiveStage] = useState(0);
  const [selectedPlan, setSelectedPlan] = useState<PlanKey>("agency");
  const [monthlyLoadsInput, setMonthlyLoadsInput] = useState(120);
  const [avgRateInput, setAvgRateInput] = useState(1850);
  const [splitPercentInput, setSplitPercentInput] = useState(80);
  const [deductionInput, setDeductionInput] = useState(25);

  useEffect(() => {
    let active = true;
    async function checkAuth() {
      try {
        const supabase = createSupabaseClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!active) return;

        if (session?.user?.email_confirmed_at) {
          if (isSessionExpired()) {
            clearLoginTimestamp();
            await supabase.auth.signOut().catch(() => {});
          } else {
            router.replace("/dashboard");
            return;
          }
        }
      } catch {
        // Show landing showcase if session check is not active
      } finally {
        if (active) setCheckingSession(false);
      }
    }
    checkAuth();
    return () => {
      active = false;
    };
  }, [router]);

  const grossRevenue = monthlyLoadsInput * avgRateInput;
  const driverGross = (avgRateInput * splitPercentInput) / 100;
  const driverNetPerLoad = Math.max(0, driverGross - deductionInput);
  const dispatchRetainedPerLoad = Math.max(0, avgRateInput - driverNetPerLoad);
  const totalRetained = dispatchRetainedPerLoad * monthlyLoadsInput;
  const planInfo = PLANS[selectedPlan];
  const freeExceeded = planInfo.monthlyLoads !== null && monthlyLoadsInput > planInfo.monthlyLoads;

  return (
    <div className="min-h-screen bg-[#F4F6FA] text-[#121B2E] flex flex-col">
      {/* Top Telemetry Bar */}
      <div className="border-b border-slate-200 bg-[#121B2E] text-slate-200 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-9 flex items-center justify-between gap-4 font-[family-name:var(--font-mono),monospace]">
          <span className="truncate">ROADBOOK v2.4 · FLEET DISPATCH, RATE-CON OCR &amp; SETTLEMENTS</span>
          <span className="hidden sm:inline text-emerald-400 shrink-0">MULTI-TENANT ISOLATION ACTIVE</span>
        </div>
      </div>

      {/* Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-7">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#121B2E] text-white flex items-center justify-center font-bold text-xs font-[family-name:var(--font-mono),monospace]">
                RB
              </div>
              <span className="font-bold text-lg tracking-tight text-[#121B2E]">Roadbook</span>
            </Link>

            <nav className="hidden md:flex items-center gap-5 text-xs font-semibold text-slate-600">
              <a href="#capabilities" className="hover:text-slate-950 transition">
                Capabilities
              </a>
              <a href="#pipeline" className="hover:text-slate-950 transition">
                Pipeline
              </a>
              <a href="#channels" className="hover:text-slate-950 transition">
                Workflows
              </a>
              <a href="#pricing" className="hover:text-slate-950 transition">
                Pricing &amp; Quotas
              </a>
              <Link href="/calculators" className="hover:text-slate-950 transition">
                Calculators
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            {checkingSession ? null : (
              <>
                <Link
                  href="/login"
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
                >
                  Sign In
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#1D4ED8] hover:bg-blue-700 text-white shadow-xs transition"
                >
                  <span>Start Free</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero + Interactive Workspace Console */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Copy */}
            <div className="lg:col-span-5 space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[11px] font-semibold text-blue-800 font-[family-name:var(--font-mono),monospace]">
                <span>DISPATCH · RATE CONS · INVOICES &amp; PAYOUTS</span>
              </div>

              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#121B2E] leading-[1.12]">
                Run freight dispatch, rate confirmations, and driver settlements in one place.
              </h1>

              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Roadbook gives carriers and dispatchers a clean multi-tenant workspace to extract
                rate confirmations, move loads across dispatch stages, send broker invoices and
                driver settlements by email, and manage team seats.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/signup"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#121B2E] hover:bg-slate-800 text-white px-5 py-2.5 text-xs font-semibold transition"
                >
                  <span>Create Workspace</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
                <a
                  href="#pipeline"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 px-4 py-2.5 text-xs font-semibold transition"
                >
                  <span>Inspect Pipeline</span>
                </a>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100/80 hover:bg-slate-200/70 text-slate-700 px-3.5 py-2.5 text-xs font-semibold transition"
                >
                  <span>Open Dashboard</span>
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-200 text-xs">
                <div>
                  <p className="font-bold text-slate-900 font-[family-name:var(--font-mono),monospace]">
                    5 Free / mo
                  </p>
                  <p className="text-slate-500 mt-0.5">Unlimited on paid tiers</p>
                </div>
                <div>
                  <p className="font-bold text-slate-900 font-[family-name:var(--font-mono),monospace]">
                    AI + R2 Docs
                  </p>
                  <p className="text-slate-500 mt-0.5">Rate con &amp; POD storage</p>
                </div>
                <div>
                  <p className="font-bold text-slate-900 font-[family-name:var(--font-mono),monospace]">
                    Email + Audit
                  </p>
                  <p className="text-slate-500 mt-0.5">Invoices, payouts &amp; invites</p>
                </div>
              </div>
            </div>

            {/* Right Interactive Live Console Preview */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#1D4ED8] text-white text-xs font-bold font-[family-name:var(--font-mono),monospace]">
                    RB
                  </span>
                  <div>
                    <p className="text-xs font-bold text-slate-900">Midwest Freight Dispatch</p>
                    <p className="text-[11px] text-slate-500 font-[family-name:var(--font-mono),monospace]">
                      workspace_preview · dispatch + billing + team
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 rounded-xl bg-slate-200/70 p-1 text-[11px] font-semibold">
                  {(
                    [
                      ["board", "Dispatch Board"],
                      ["ocr", "Rate-Con OCR"],
                      ["billing", "Invoices & Mail"],
                      ["team", "Team & Quotas"],
                    ] as const
                  ).map(([tabId, label]) => (
                    <button
                      key={tabId}
                      type="button"
                      onClick={() => setActiveTab(tabId)}
                      className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                        activeTab === tabId
                          ? "bg-white text-slate-950 shadow-2xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {activeTab === "board" && (
                <div className="p-4 sm:p-5 space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3">
                      <p className="text-[11px] font-medium text-slate-500">Active Loads</p>
                      <p className="text-lg font-bold text-slate-900 mt-0.5 font-[family-name:var(--font-mono),monospace]">
                        18
                      </p>
                      <p className="text-[11px] text-emerald-700 font-medium">+4 today</p>
                    </div>
                    <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3">
                      <p className="text-[11px] font-medium text-slate-500">Gross Lane Volume</p>
                      <p className="text-lg font-bold text-slate-900 mt-0.5 font-[family-name:var(--font-mono),monospace]">
                        $34,820
                      </p>
                      <p className="text-[11px] text-slate-500">This billing cycle</p>
                    </div>
                    <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3">
                      <p className="text-[11px] font-medium text-slate-500">Pending Invoices</p>
                      <p className="text-lg font-bold text-slate-900 mt-0.5 font-[family-name:var(--font-mono),monospace]">
                        6
                      </p>
                      <p className="text-[11px] text-blue-700 font-medium">Ready to send</p>
                    </div>
                    <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3">
                      <p className="text-[11px] font-medium text-slate-500">Active Team Seats</p>
                      <p className="text-lg font-bold text-slate-900 mt-0.5 font-[family-name:var(--font-mono),monospace]">
                        3 / 5
                      </p>
                      <p className="text-[11px] text-slate-500">Agency tier</p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 overflow-hidden">
                    <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">Recent Dispatch Loads</span>
                      <span className="text-slate-500 font-[family-name:var(--font-mono),monospace]">
                        LIVE SAMPLE DATA
                      </span>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {SAMPLE_LOADS.map((load) => (
                        <div
                          key={load.id}
                          className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-900 font-[family-name:var(--font-mono),monospace]">
                                {load.id}
                              </span>
                              <span className="font-medium text-slate-800">{load.lane}</span>
                            </div>
                            <p className="text-[11px] text-slate-500">
                              {load.broker} · Driver: {load.driver}
                            </p>
                          </div>
                          <div className="flex items-center gap-2.5">
                            <span className="font-bold text-slate-900 font-[family-name:var(--font-mono),monospace]">
                              {load.rate}
                            </span>
                            <span className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[10px] font-semibold text-blue-800 font-[family-name:var(--font-mono),monospace]">
                              {load.stage}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "ocr" && (
                <div className="p-4 sm:p-5 space-y-4 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">
                      Extracted Rate Confirmation · RC-88412.pdf
                    </span>
                    <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                      99.2% Field Confidence
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                    <div>
                      <p className="text-[11px] text-slate-500">Origin &amp; Pickup</p>
                      <p className="font-semibold text-slate-900 mt-0.5">
                        Chicago, IL · Dec 11, 08:00 CST
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Destination &amp; Delivery</p>
                      <p className="font-semibold text-slate-900 mt-0.5">
                        Atlanta, GA · Dec 12, 16:00 EST
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Broker &amp; Reference</p>
                      <p className="font-semibold text-slate-900 mt-0.5">
                        Apex Logistics · Ref #APX-9042
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Linehaul + Fuel Surcharge</p>
                      <p className="font-semibold text-slate-900 mt-0.5 font-[family-name:var(--font-mono),monospace]">
                        $2,150.00 + $300.00 = $2,450.00
                      </p>
                    </div>
                  </div>
                  <p className="text-slate-600">
                    Review extracted fields and create a draft load in one step with full R2
                    document archiving.
                  </p>
                </div>
              )}

              {activeTab === "billing" && (
                <div className="p-4 sm:p-5 space-y-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">
                      Invoice &amp; Driver Settlement Dispatch
                    </span>
                    <span className="text-[11px] text-slate-500 font-[family-name:var(--font-mono),monospace]">
                      BREVO / SMTP READY
                    </span>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-3.5 space-y-2 bg-slate-50/50">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">
                        Broker Invoice #INV-4821 -&gt; billing@apexlogistics.test
                      </span>
                      <span className="text-emerald-700 font-semibold">DELIVERED</span>
                    </div>
                    <p className="text-slate-600">
                      Load LD-4821 (Chicago, IL -&gt; Atlanta, GA) · Total: $2,450.00 · Net 30 terms
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-3.5 space-y-2 bg-slate-50/50">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">
                        Driver Settlement #STL-4821 -&gt; tariq@driverfleet.test
                      </span>
                      <span className="text-blue-700 font-semibold">SENT</span>
                    </div>
                    <p className="text-slate-600">
                      80% split ($1,960.00) minus $25.00 deduction = $1,935.00 net payout
                    </p>
                  </div>
                </div>
              )}

              {activeTab === "team" && (
                <div className="p-4 sm:p-5 space-y-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">
                      Workspace Roles &amp; Seat Allocation
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-[family-name:var(--font-mono),monospace] text-slate-700">
                      3 / 5 SEATS USED
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                    <div className="px-3.5 py-2 flex items-center justify-between">
                      <span className="font-medium text-slate-900">Zain Shahid (Owner)</span>
                      <span className="text-slate-500">Full access + billing + invites</span>
                    </div>
                    <div className="px-3.5 py-2 flex items-center justify-between">
                      <span className="font-medium text-slate-900">Dispatcher Seat #2</span>
                      <span className="text-slate-500">Load board, rate cons, invoices</span>
                    </div>
                    <div className="px-3.5 py-2 flex items-center justify-between">
                      <span className="font-medium text-slate-900">Driver Seat #3</span>
                      <span className="text-slate-500">Assigned loads &amp; settlements</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 3-Step Getting Started Strip */}
        <section className="border-y border-slate-200 bg-white py-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="rounded-2xl border border-slate-200/90 bg-[#F4F6FA]/60 p-5">
                <p className="text-xs font-bold text-[#1D4ED8] font-[family-name:var(--font-mono),monospace]">
                  STEP 01 · INTAKE
                </p>
                <h2 className="text-base font-bold text-slate-900 mt-1">
                  Drop a rate confirmation or create a load
                </h2>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  Extract key rate and lane details automatically or enter a load directly with
                  built-in monthly quota checks.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/90 bg-[#F4F6FA]/60 p-5">
                <p className="text-xs font-bold text-[#1D4ED8] font-[family-name:var(--font-mono),monospace]">
                  STEP 02 · DISPATCH
                </p>
                <h2 className="text-base font-bold text-slate-900 mt-1">
                  Assign drivers and move loads through stages
                </h2>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  Keep brokers, lanes, drivers, and paperwork checklists organized without juggling
                  scattered spreadsheets.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/90 bg-[#F4F6FA]/60 p-5">
                <p className="text-xs font-bold text-[#1D4ED8] font-[family-name:var(--font-mono),monospace]">
                  STEP 03 · SETTLE
                </p>
                <h2 className="text-base font-bold text-slate-900 mt-1">
                  Send invoices &amp; driver settlements by email
                </h2>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  Calculate split percentages and deductions automatically, then dispatch clean
                  invoice and settlement emails with audit logs.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 6 Core Capabilities */}
        <section id="capabilities" className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
          <div className="max-w-2xl mb-8">
            <p className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8] font-[family-name:var(--font-mono),monospace]">
              Core Capabilities
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
              Built for everyday freight operations and multi-tenant control
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              {
                num: "01",
                title: "AI Rate Confirmation Extraction",
                body: "Parse PDF and image rate confirmations into structured load fields with retry resilience and human review before saving.",
                icon: FileText,
              },
              {
                num: "02",
                title: "Dispatch Board & Stage Tracking",
                body: "Track loads across dispatch stages, filter lanes and brokers, and verify BOL/POD paperwork checklists.",
                icon: Truck,
              },
              {
                num: "03",
                title: "Broker Invoices & Driver Settlements",
                body: "Compute driver split percentages, deductions, and net payouts accurately and send emails directly from Roadbook.",
                icon: Mail,
              },
              {
                num: "04",
                title: "Multi-Tenant Isolation & Roles",
                body: "Scope every workspace's loads, documents, audit logs, and team members cleanly with Owner, Admin, Dispatcher, and Driver roles.",
                icon: Users,
              },
              {
                num: "05",
                title: "Plan Quotas & Seat Enforcement",
                body: "Start on the 5-load Free tier or upgrade via Stripe for unlimited loads and larger team seat allocations.",
                icon: Layers,
              },
              {
                num: "06",
                title: "Session Hardening & GDPR Controls",
                body: "Enforce 48-hour session lifetimes, instant account suspension checks, audit trails, and GDPR export/erasure support.",
                icon: ShieldCheck,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.num}
                  className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2.5 shadow-2xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-400 font-[family-name:var(--font-mono),monospace]">
                      {item.num}
                    </span>
                    <Icon className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{item.body}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Execution Pipeline */}
        <section id="pipeline" className="border-y border-slate-200 bg-white py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8] font-[family-name:var(--font-mono),monospace]">
                Execution Pipeline
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
                How every load moves through Roadbook
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {PIPELINE_STAGES.map((st, idx) => (
                <button
                  key={st.step}
                  type="button"
                  onClick={() => setActiveStage(idx)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                    activeStage === idx
                      ? "bg-[#121B2E] text-white border-[#121B2E]"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {st.step}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 rounded-2xl border border-slate-200 bg-[#F4F6FA]/70 p-5 sm:p-6">
              <div className="lg:col-span-6 space-y-3">
                <h3 className="text-lg font-bold text-slate-900">
                  {PIPELINE_STAGES[activeStage].title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {PIPELINE_STAGES[activeStage].summary}
                </p>
                <ul className="space-y-2 pt-1">
                  {PIPELINE_STAGES[activeStage].bullets.map((b) => (
                    <li key={b} className="flex items-start gap-2 text-xs text-slate-700">
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="lg:col-span-6 rounded-xl bg-[#121B2E] text-slate-100 p-4 overflow-x-auto">
                <p className="text-[11px] text-slate-400 font-[family-name:var(--font-mono),monospace] mb-2">
                  application/{PIPELINE_STAGES[activeStage].step.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.ts
                </p>
                <pre className="text-xs leading-relaxed font-[family-name:var(--font-mono),monospace]">
                  <code>{PIPELINE_STAGES[activeStage].code}</code>
                </pre>
              </div>
            </div>
          </div>
        </section>

        {/* Workflows & Calculators Link */}
        <section id="channels" className="max-w-7xl mx-auto px-4 sm:px-6 py-14 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8] font-[family-name:var(--font-mono),monospace]">
                Operational Workflows
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
                Everything your dispatch desk needs from intake to payout
              </h2>
            </div>
            <Link
              href="/calculators"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800"
            >
              <Calculator className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
              <span>Open Rate &amp; Split Calculators</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
              <p className="text-[11px] font-bold uppercase text-blue-700 font-[family-name:var(--font-mono),monospace]">
                Documents &amp; AI
              </p>
              <h3 className="text-base font-bold text-slate-900">Rate Con &amp; POD Vault</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Store rate confirmations, BOLs, and proof-of-delivery files in Cloudflare R2 with
                presigned uploads and Gemini-powered extraction.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
              <p className="text-[11px] font-bold uppercase text-teal-700 font-[family-name:var(--font-mono),monospace]">
                Billing &amp; Email
              </p>
              <h3 className="text-base font-bold text-slate-900">Invoices &amp; Driver Settlements</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Calculate split percentages and deductions per load and email invoices or driver
                settlement summaries with audit logs.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
              <p className="text-[11px] font-bold uppercase text-indigo-700 font-[family-name:var(--font-mono),monospace]">
                Team &amp; Workspace
              </p>
              <h3 className="text-base font-bold text-slate-900">Roles, Invites &amp; Quota</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Invite team members according to your plan&apos;s seat limit and configure default split
                %, deductions, MC/DOT numbers, and payment terms.
              </p>
            </div>
          </div>
        </section>

        {/* Plans & Interactive Margin / Quota Estimator */}
        <section id="pricing" className="border-t border-slate-200 bg-white py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8] font-[family-name:var(--font-mono),monospace]">
                Plans &amp; Margin Estimator
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
                Start free with 5 loads/month, or scale with unlimited loads
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {(Object.keys(PLANS) as PlanKey[]).map((key) => {
                const p = PLANS[key];
                const isSelected = selectedPlan === key;
                return (
                  <div
                    key={key}
                    className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition ${
                      isSelected
                        ? "border-[#1D4ED8] bg-blue-50/30 shadow-xs"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <h3 className="text-base font-bold text-slate-900">{p.name}</h3>
                        <span className="text-[11px] font-semibold text-slate-600 font-[family-name:var(--font-mono),monospace]">
                          {p.seats} {p.seats === 1 ? "seat" : "seats"}
                        </span>
                      </div>
                      <div className="flex items-baseline gap-1">
                        <span className="text-2xl font-bold text-slate-900 font-[family-name:var(--font-mono),monospace]">
                          {p.price}
                        </span>
                        <span className="text-xs text-slate-500">{p.cadence}</span>
                      </div>
                      <p className="text-xs font-semibold text-[#1D4ED8]">{p.quotaLabel}</p>
                      <p className="text-xs text-slate-600 leading-relaxed">{p.description}</p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedPlan(key)}
                        className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                          isSelected
                            ? "bg-[#121B2E] text-white border-[#121B2E]"
                            : "bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {isSelected ? "Selected" : `Preview ${p.name}`}
                      </button>
                      <Link
                        href="/pricing"
                        className="py-2 px-3 rounded-xl text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50"
                      >
                        Plans
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Interactive Estimator */}
            <div className="rounded-2xl border border-slate-200 bg-[#F4F6FA]/75 p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Monthly Loads ({monthlyLoadsInput})</span>
                  <input
                    type="range"
                    min={1}
                    max={400}
                    value={monthlyLoadsInput}
                    onChange={(e) => setMonthlyLoadsInput(Number(e.target.value))}
                    className="w-full accent-[#1D4ED8]"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Avg Load Rate (${avgRateInput})</span>
                  <input
                    type="range"
                    min={500}
                    max={5000}
                    step={50}
                    value={avgRateInput}
                    onChange={(e) => setAvgRateInput(Number(e.target.value))}
                    className="w-full accent-[#1D4ED8]"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Driver Split ({splitPercentInput}%)</span>
                  <input
                    type="range"
                    min={50}
                    max={95}
                    value={splitPercentInput}
                    onChange={(e) => setSplitPercentInput(Number(e.target.value))}
                    className="w-full accent-[#1D4ED8]"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Deduction / Load (${deductionInput})</span>
                  <input
                    type="range"
                    min={0}
                    max={250}
                    step={5}
                    value={deductionInput}
                    onChange={(e) => setDeductionInput(Number(e.target.value))}
                    className="w-full accent-[#1D4ED8]"
                  />
                </label>
              </div>

              <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">
                    Estimator ({planInfo.name} Tier · {planInfo.seats} Seat
                    {planInfo.seats > 1 ? "s" : ""})
                  </span>
                  {freeExceeded ? (
                    <span className="rounded-full bg-amber-100 text-amber-900 px-2 py-0.5 text-[10px] font-semibold">
                      Exceeds 5-load Free cap
                    </span>
                  ) : (
                    <span className="rounded-full bg-emerald-100 text-emerald-900 px-2 py-0.5 text-[10px] font-semibold">
                      Within quota
                    </span>
                  )}
                </div>

                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-600">Gross Monthly Revenue</span>
                  <span className="font-bold text-slate-900 font-[family-name:var(--font-mono),monospace]">
                    ${grossRevenue.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-600">Driver Net Payout / Load</span>
                  <span className="font-bold text-slate-900 font-[family-name:var(--font-mono),monospace]">
                    ${driverNetPerLoad.toFixed(0)}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-600">Estimated Monthly Retained</span>
                  <span className="font-bold text-[#1D4ED8] font-[family-name:var(--font-mono),monospace]">
                    ${totalRetained.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </span>
                </div>

                <div className="pt-2">
                  <Link
                    href="/signup"
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white py-2 px-4 text-xs font-semibold transition"
                  >
                    <span>Start With {planInfo.name}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800 bg-[#121B2E] text-slate-300 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-4 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#1D4ED8] text-white flex items-center justify-center font-bold text-xs font-[family-name:var(--font-mono),monospace]">
                RB
              </div>
              <span className="font-bold text-base tracking-tight text-white">Roadbook</span>
            </div>
            <p className="text-slate-400 leading-relaxed max-w-sm">
              Multi-tenant freight dispatch, AI rate confirmation extraction, driver split
              settlements, and email billing for carriers and dispatch teams.
            </p>
            <p className="text-[11px] text-slate-400 font-[family-name:var(--font-mono),monospace]">
              London, United Kingdom · Fleet Dispatch &amp; Billing
            </p>
          </div>

          <div className="md:col-span-2 space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-[family-name:var(--font-mono),monospace]">
              Product
            </p>
            <ul className="space-y-2">
              <li>
                <a href="#capabilities" className="hover:text-white transition">
                  Capabilities
                </a>
              </li>
              <li>
                <a href="#pipeline" className="hover:text-white transition">
                  Dispatch Pipeline
                </a>
              </li>
              <li>
                <a href="#channels" className="hover:text-white transition">
                  Rate Cons &amp; Billing
                </a>
              </li>
              <li>
                <a href="#pricing" className="hover:text-white transition">
                  Plans &amp; Quotas
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-[family-name:var(--font-mono),monospace]">
              Workspace
            </p>
            <ul className="space-y-2">
              <li>
                <Link href="/dashboard" className="hover:text-white transition">
                  Live Dashboard
                </Link>
              </li>
              <li>
                <Link href="/calculators" className="hover:text-white transition">
                  Rate &amp; Split Calculators
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-white transition">
                  Sign In
                </Link>
              </li>
              <li>
                <Link href="/signup" className="hover:text-white transition">
                  Create Workspace
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-[family-name:var(--font-mono),monospace]">
              Governance
            </p>
            <ul className="space-y-2">
              <li>
                <Link href="/privacy" className="hover:text-white transition">
                  Privacy &amp; GDPR
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-white transition">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="hover:text-white transition">
                  Seat &amp; Load Quotas
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-[family-name:var(--font-mono),monospace]">
              Contact
            </p>
            <ul className="space-y-2 text-slate-400">
              <li>
                <a href="mailto:hello@roadbook.app" className="hover:text-white transition">
                  hello@roadbook.app
                </a>
              </li>
              <li>
                <a href="mailto:support@roadbook.app" className="hover:text-white transition">
                  support@roadbook.app
                </a>
              </li>
              <li className="text-[11px] font-[family-name:var(--font-mono),monospace] text-emerald-400">
                48h Session Guard Active
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-800/90">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px] text-slate-400">
            <span>© 2026 Roadbook. All rights reserved.</span>
            <span className="font-[family-name:var(--font-mono),monospace]">
              Free tier: 5 loads/month · Unlimited loads on paid plans
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
