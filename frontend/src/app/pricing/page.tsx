"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import { apiFetch } from "@/core/api/httpClient";
import { createSupabaseClient } from "@/core/auth/supabaseClient";

interface PlanItem {
  id: "free" | "solo" | "agency" | "team";
  name: string;
  price_usd: number;
  formatted_price?: string;
  monthly_load_limit: number | null;
  max_users: number;
  features: string[];
  badge?: string;
}

const DEFAULT_PLANS: PlanItem[] = [
  {
    id: "free",
    name: "Free",
    price_usd: 0,
    monthly_load_limit: 5,
    max_users: 1,
    features: [
      "Up to 5 loads per month",
      "AI rate confirmation extraction",
      "Printable carrier invoice snapshots",
    ],
  },
  {
    id: "solo",
    name: "Solo",
    price_usd: 19,
    monthly_load_limit: null,
    max_users: 1,
    badge: "Most popular",
    features: [
      "Unlimited loads",
      "RC / BOL / POD paperwork checklist",
      "Driver & carrier settlement statements",
    ],
  },
  {
    id: "agency",
    name: "Agency",
    price_usd: 49,
    monthly_load_limit: null,
    max_users: 5,
    features: [
      "Up to 5 dispatchers / team members",
      "Multiple carriers & split-fee defaults",
      "Priority rate-con parsing",
    ],
  },
  {
    id: "team",
    name: "Team",
    price_usd: 99,
    monthly_load_limit: null,
    max_users: 15,
    features: [
      "Up to 15 users",
      "Full GDPR JSON & audit log exports",
      "Priority onboarding & support",
    ],
  },
];

export default function PricingPage() {
  const [plans, setPlans] = useState<PlanItem[]>(DEFAULT_PLANS);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [currentTier, setCurrentTier] = useState<string | null>(null);
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadSessionAndPlan() {
      try {
        const publicPlans = await apiFetch<{ plans: PlanItem[] }>("/billing/plans");
        if (active && Array.isArray(publicPlans.plans) && publicPlans.plans.length > 0) {
          setPlans(publicPlans.plans);
        }
      } catch {
        // Fallback to DEFAULT_PLANS if backend is unreachable
      }

      const supabase = createSupabaseClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!active || !session?.user?.email_confirmed_at) return;
      setIsSignedIn(true);
      try {
        const sub = await apiFetch<{ plan_tier: string }>(
          "/billing/subscription"
        );
        if (active) setCurrentTier(sub.plan_tier);
      } catch {
        // Ignore if workspace subscription cannot be loaded
      }
    }
    loadSessionAndPlan();
    return () => {
      active = false;
    };
  }, []);

  async function handleSelectPlan(planId: PlanItem["id"]) {
    if (planId === "free") return;
    setLoadingPlan(planId);
    setBannerMsg(null);
    try {
      const res = await apiFetch<{
        checkout_configured: boolean;
        checkout_url: string | null;
        message?: string;
      }>("/billing/checkout", {
        method: "POST",
        body: JSON.stringify({ plan_id: planId }),
      });
      if (res.checkout_configured && res.checkout_url) {
        window.location.assign(res.checkout_url);
        return;
      }
      setBannerMsg(
        res.message ||
          "Stripe keys are not configured yet. Add STRIPE_SECRET_KEY and STRIPE_PRICE_* in backend/.env."
      );
    } catch (err) {
      setBannerMsg(
        err instanceof Error
          ? err.message
          : "Could not start Stripe checkout right now."
      );
    } finally {
      setLoadingPlan(null);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/40 text-slate-900">
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <Link href={isSignedIn ? "/dashboard" : "/login"} className="inline-flex items-center gap-2.5">
            <span className="h-8 w-8 rounded-xl bg-[#141a17] text-emerald-400 font-mono font-bold text-sm flex items-center justify-center">
              RB
            </span>
            <span className="font-bold tracking-tight text-slate-900">
              Roadbook
            </span>
          </Link>

          <div className="flex items-center gap-4 text-xs font-semibold">
            <Link
              href="/calculators"
              className="text-slate-600 hover:text-slate-900"
            >
              Free Calculators
            </Link>
            <Link
              href={isSignedIn ? "/dashboard" : "/login"}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 transition"
            >
              <span>{isSignedIn ? "Back to Dashboard" : "Sign in"}</span>
              <ArrowRight className="w-3.5 h-3.5 text-emerald-400" />
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-5 py-12 space-y-10">
        <div className="max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full bg-white border border-slate-200/90 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
            <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
            Simple, predictable dispatch pricing
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
            Start free. Upgrade when your board scales.
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Every plan includes AI rate confirmation extraction, RC/BOL/POD paperwork tracking, and printable carrier invoices. No credit card required for your first 5 loads every month.
          </p>
        </div>

        {bannerMsg && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
            {bannerMsg}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {plans.map((plan) => {
            const isCurrent = currentTier === plan.id;
            const highlight = plan.id === "solo";
            return (
              <div
                key={plan.id}
                className={`rounded-3xl p-6 flex flex-col justify-between transition ${
                  highlight
                    ? "bg-[#141a17] text-white shadow-xl ring-2 ring-emerald-400/60"
                    : "bg-white border border-slate-200/90 text-slate-900 shadow-xs"
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold">{plan.name}</span>
                    {plan.badge && (
                      <span className="rounded-full bg-emerald-400/20 border border-emerald-400/40 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                        {plan.badge}
                      </span>
                    )}
                    {isCurrent && (
                      <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                        Current
                      </span>
                    )}
                  </div>

                  <div>
                    <span className="text-3xl font-mono font-bold">
                      {plan.formatted_price ?? `$${plan.price_usd}`}
                    </span>
                    <span
                      className={`text-xs ml-1 ${
                        highlight ? "text-slate-300" : "text-slate-500"
                      }`}
                    >
                      / month
                    </span>
                    <div
                      className={`text-xs mt-1 ${
                        highlight ? "text-emerald-300" : "text-slate-500"
                      }`}
                    >
                      {plan.monthly_load_limit
                        ? `${plan.monthly_load_limit} loads / mo · ${plan.max_users} user`
                        : `Unlimited loads · up to ${plan.max_users} ${
                            plan.max_users === 1 ? "user" : "users"
                          }`}
                    </div>
                  </div>

                  <ul className="space-y-2.5 pt-2 text-xs">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            highlight ? "text-emerald-400" : "text-emerald-600"
                          }`}
                        />
                        <span
                          className={
                            highlight ? "text-slate-200" : "text-slate-600"
                          }
                        >
                          {feat}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-6">
                  {!isSignedIn ? (
                    <Link
                      href="/signup"
                      className={`w-full inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-4 text-xs font-bold transition ${
                        highlight
                          ? "bg-emerald-400 hover:bg-emerald-300 text-slate-950"
                          : "bg-slate-900 hover:bg-slate-800 text-white"
                      }`}
                    >
                      <span>
                        {plan.id === "free"
                          ? "Start free"
                          : `Get started with ${plan.name}`}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  ) : plan.id === "free" ? (
                    <Link
                      href="/dashboard"
                      className="w-full inline-flex items-center justify-center rounded-xl border border-slate-300 py-2.5 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {isCurrent ? "Current plan" : "Open workspace"}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      disabled={isCurrent || loadingPlan === plan.id}
                      onClick={() => handleSelectPlan(plan.id)}
                      className={`w-full inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-4 text-xs font-bold transition cursor-pointer disabled:opacity-50 ${
                        highlight
                          ? "bg-emerald-400 hover:bg-emerald-300 text-slate-950"
                          : "bg-slate-900 hover:bg-slate-800 text-white"
                      }`}
                    >
                      <span>
                        {isCurrent
                          ? "Current plan"
                          : loadingPlan === plan.id
                          ? "Opening checkout..."
                          : `Upgrade to ${plan.name}`}
                      </span>
                      {!isCurrent && <ArrowRight className="w-3.5 h-3.5" />}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
