"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createSupabaseClient } from "@/core/auth/supabaseClient";
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  DollarSign,
  Fuel,
  Gauge,
  Route,
  TrendingUp,
} from "lucide-react";

type CalcTab = "rpm" | "deadhead" | "profit";

export default function FreightCalculatorsPage() {
  const [activeTab, setActiveTab] = useState<CalcTab>("rpm");
  const [isSignedIn, setIsSignedIn] = useState(false);

  useEffect(() => {
    let active = true;
    createSupabaseClient()
      .auth.getSession()
      .then(({ data: { session } }) => {
        if (active && session?.user?.email_confirmed_at) {
          setIsSignedIn(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  // 1. Rate per Mile inputs
  const [rpmRate, setRpmRate] = useState<number>(2150);
  const [rpmLoadedMiles, setRpmLoadedMiles] = useState<number>(820);
  const [rpmDeadheadMiles, setRpmDeadheadMiles] = useState<number>(65);
  const [rpmTarget, setRpmTarget] = useState<number>(2.4);

  // 2. Deadhead Cost inputs
  const [dhMiles, setDhMiles] = useState<number>(95);
  const [dhLoadedMiles, setDhLoadedMiles] = useState<number>(650);
  const [dhMpg, setDhMpg] = useState<number>(6.8);
  const [dhFuelPrice, setDhFuelPrice] = useState<number>(3.85);
  const [dhFixedCpm, setDhFixedCpm] = useState<number>(0.72);

  // 3. Profit per Load inputs
  const [pfGrossRate, setPfGrossRate] = useState<number>(2450);
  const [pfLoadedMiles, setPfLoadedMiles] = useState<number>(780);
  const [pfDeadheadMiles, setPfDeadheadMiles] = useState<number>(50);
  const [pfMpg, setPfMpg] = useState<number>(6.8);
  const [pfFuelPrice, setPfFuelPrice] = useState<number>(3.85);
  const [pfDispatchPct, setPfDispatchPct] = useState<number>(8);
  const [pfDriverCpm, setPfDriverCpm] = useState<number>(0.65);
  const [pfOtherCosts, setPfOtherCosts] = useState<number>(85);

  const rpmStats = useMemo(() => {
    const loaded = Math.max(1, rpmLoadedMiles);
    const totalMiles = Math.max(1, loaded + Math.max(0, rpmDeadheadMiles));
    const grossRpm = rpmRate / loaded;
    const allInRpm = rpmRate / totalMiles;
    const meetsTarget = allInRpm >= rpmTarget;
    return {
      grossRpm,
      allInRpm,
      totalMiles,
      meetsTarget,
      diffFromTarget: allInRpm - rpmTarget,
    };
  }, [rpmRate, rpmLoadedMiles, rpmDeadheadMiles, rpmTarget]);

  const dhStats = useMemo(() => {
    const empty = Math.max(0, dhMiles);
    const loaded = Math.max(1, dhLoadedMiles);
    const total = empty + loaded;
    const mpg = Math.max(0.1, dhMpg);
    const gallonsBurned = empty / mpg;
    const fuelCost = gallonsBurned * Math.max(0, dhFuelPrice);
    const wearCost = empty * Math.max(0, dhFixedCpm);
    const totalDhCost = fuelCost + wearCost;
    const dhPercent = (empty / total) * 100;
    return {
      gallonsBurned,
      fuelCost,
      wearCost,
      totalDhCost,
      dhPercent,
      totalMiles: total,
    };
  }, [dhMiles, dhLoadedMiles, dhMpg, dhFuelPrice, dhFixedCpm]);

  const profitStats = useMemo(() => {
    const gross = Math.max(0, pfGrossRate);
    const totalMiles = Math.max(
      1,
      Math.max(0, pfLoadedMiles) + Math.max(0, pfDeadheadMiles)
    );
    const fuelExpense =
      (totalMiles / Math.max(0.1, pfMpg)) * Math.max(0, pfFuelPrice);
    const dispatchFee = gross * (Math.max(0, pfDispatchPct) / 100);
    const driverPay = totalMiles * Math.max(0, pfDriverCpm);
    const other = Math.max(0, pfOtherCosts);
    const totalExpenses = fuelExpense + dispatchFee + driverPay + other;
    const netProfit = gross - totalExpenses;
    const marginPct = gross > 0 ? (netProfit / gross) * 100 : 0;
    const netPerMile = netProfit / totalMiles;
    return {
      totalMiles,
      fuelExpense,
      dispatchFee,
      driverPay,
      totalExpenses,
      netProfit,
      marginPct,
      netPerMile,
    };
  }, [
    pfGrossRate,
    pfLoadedMiles,
    pfDeadheadMiles,
    pfMpg,
    pfFuelPrice,
    pfDispatchPct,
    pfDriverCpm,
    pfOtherCosts,
  ]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/40 text-slate-900">
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <Link href={isSignedIn ? "/dashboard" : "/login"} className="inline-flex items-center gap-2.5">
            <span className="h-8 w-8 rounded-xl bg-[#141a17] text-emerald-400 font-mono font-bold text-sm flex items-center justify-center">
              RB
            </span>
            <span className="font-bold tracking-tight text-slate-900">
              Roadbook
            </span>
            <span className="hidden sm:inline-flex rounded-full bg-indigo-50 border border-indigo-100 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800">
              Free Dispatch Tools
            </span>
          </Link>

          <div className="flex items-center gap-4">
            <Link
              href="/pricing"
              className="text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              Pricing
            </Link>
            {isSignedIn ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 text-xs font-semibold shadow-xs transition"
              >
                <span>Back to Dashboard</span>
                <ArrowRight className="w-3.5 h-3.5 text-emerald-400" />
              </Link>
            ) : (
              <>
                <Link
                  href={isSignedIn ? "/dashboard" : "/signup"}
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  Sign in
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 text-xs font-semibold shadow-xs transition"
                >
                  <span>Start free (5 loads/mo)</span>
                  <ArrowRight className="w-3.5 h-3.5 text-emerald-400" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-5 py-10 space-y-8">
        <div className="max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full bg-white border border-slate-200/90 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
            <Calculator className="w-3.5 h-3.5 text-indigo-600" />
            Owner-Operator &amp; Freight Dispatcher Calculators
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
            Check true load profit before you book the rate con.
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Instant, no-signup calculators for Rate per Mile (RPM), Deadhead Cost, and Net Profit per Load—built for small carriers and independent dispatchers.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "rpm", label: "Rate per Mile (RPM)", icon: Gauge },
              { id: "deadhead", label: "Deadhead Cost", icon: Route },
              { id: "profit", label: "Profit per Load", icon: TrendingUp },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-semibold transition cursor-pointer ${
                  active
                    ? "bg-slate-900 text-white shadow-sm"
                    : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                <Icon className="w-4 h-4 text-emerald-400" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {activeTab === "rpm" && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs space-y-4">
              <h2 className="text-base font-bold text-slate-900">
                Rate per Mile (Loaded vs. All-In RPM)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">
                    Total Linehaul + FSC ($)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={rpmRate}
                    onChange={(e) => setRpmRate(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">
                    Loaded Miles
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={rpmLoadedMiles}
                    onChange={(e) => setRpmLoadedMiles(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">
                    Deadhead (Empty) Miles
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={rpmDeadheadMiles}
                    onChange={(e) => setRpmDeadheadMiles(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">
                    Your Target All-In RPM ($)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min={0}
                    value={rpmTarget}
                    onChange={(e) => setRpmTarget(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono text-slate-900"
                  />
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-3xl bg-[#141a17] text-white p-6 shadow-lg flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                  RPM Breakdown ({rpmStats.totalMiles} total miles)
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
                    <div className="text-[11px] text-slate-300">Loaded RPM</div>
                    <div className="text-2xl font-mono font-bold text-white mt-1">
                      ${rpmStats.grossRpm.toFixed(2)}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-white/10 border border-emerald-400/30 p-4">
                    <div className="text-[11px] text-emerald-200">All-In RPM</div>
                    <div className="text-2xl font-mono font-bold text-emerald-300 mt-1">
                      ${rpmStats.allInRpm.toFixed(2)}
                    </div>
                  </div>
                </div>
                <div className="rounded-2xl bg-white/5 border border-white/10 px-4 py-3 text-xs text-slate-200">
                  {rpmStats.meetsTarget ? (
                    <span className="text-emerald-300 font-semibold">
                      +${rpmStats.diffFromTarget.toFixed(2)}/mi above your ${rpmTarget.toFixed(2)} target.
                    </span>
                  ) : (
                    <span className="text-amber-300 font-semibold">
                      ${Math.abs(rpmStats.diffFromTarget).toFixed(2)}/mi below your ${rpmTarget.toFixed(2)} target — counter at $
                      {Math.ceil(rpmTarget * rpmStats.totalMiles).toLocaleString("en-US")}.
                    </span>
                  )}
                </div>
              </div>
              <Link
                href={isSignedIn ? "/dashboard" : "/signup"}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs py-3 px-4 transition"
              >
                <span>Extract rate cons &amp; invoice in 5 mins</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </section>
        )}

        {activeTab === "deadhead" && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs space-y-4">
              <h2 className="text-base font-bold text-slate-900">
                Deadhead Cost &amp; Empty-Mile Impact
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">
                    Deadhead (Empty) Miles
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={dhMiles}
                    onChange={(e) => setDhMiles(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">
                    Next Load Miles
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={dhLoadedMiles}
                    onChange={(e) => setDhLoadedMiles(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">
                    Truck Average MPG
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min={1}
                    value={dhMpg}
                    onChange={(e) => setDhMpg(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">
                    Diesel Price ($/gal)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min={0}
                    value={dhFuelPrice}
                    onChange={(e) => setDhFuelPrice(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono text-slate-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1.5">
                    Maintenance, Tire &amp; Fixed Cost per Mile ($/mi)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min={0}
                    value={dhFixedCpm}
                    onChange={(e) => setDhFixedCpm(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono text-slate-900"
                  />
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-3xl bg-[#141a17] text-white p-6 shadow-lg flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                  <Fuel className="w-3.5 h-3.5" />
                  Deadhead Ratio: {dhStats.dhPercent.toFixed(1)}% empty miles
                </div>
                <div className="rounded-2xl bg-white/10 border border-white/10 p-4">
                  <div className="text-[11px] text-slate-300">
                    Total Deadhead Cost to Recover
                  </div>
                  <div className="text-3xl font-mono font-bold text-amber-300 mt-1">
                    ${dhStats.totalDhCost.toFixed(2)}
                  </div>
                  <div className="text-xs text-slate-300 mt-2">
                    Fuel: ${dhStats.fuelCost.toFixed(2)} ({dhStats.gallonsBurned.toFixed(1)} gal) · Wear &amp; fixed: ${dhStats.wearCost.toFixed(2)}
                  </div>
                </div>
              </div>
              <Link
                href={isSignedIn ? "/dashboard" : "/signup"}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs py-3 px-4 transition"
              >
                <span>Track every load &amp; settlement in Roadbook</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </section>
        )}

        {activeTab === "profit" && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs space-y-4">
              <h2 className="text-base font-bold text-slate-900">
                Net Profit per Load Calculator
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">
                    Gross Load Rate ($)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={pfGrossRate}
                    onChange={(e) => setPfGrossRate(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">
                    Loaded Miles
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={pfLoadedMiles}
                    onChange={(e) => setPfLoadedMiles(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">
                    Deadhead Miles
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={pfDeadheadMiles}
                    onChange={(e) => setPfDeadheadMiles(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">
                    Dispatch Fee (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={pfDispatchPct}
                    onChange={(e) => setPfDispatchPct(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">
                    Truck MPG
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min={1}
                    value={pfMpg}
                    onChange={(e) => setPfMpg(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">
                    Diesel ($/gal)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min={0}
                    value={pfFuelPrice}
                    onChange={(e) => setPfFuelPrice(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">
                    Driver / Operating Pay ($/mi)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min={0}
                    value={pfDriverCpm}
                    onChange={(e) => setPfDriverCpm(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">
                    Tolls, Scale &amp; Lumper ($)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={pfOtherCosts}
                    onChange={(e) => setPfOtherCosts(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono text-slate-900"
                  />
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-3xl bg-[#141a17] text-white p-6 shadow-lg flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                  <DollarSign className="w-3.5 h-3.5" />
                  Load Margin: {profitStats.marginPct.toFixed(1)}% · ${profitStats.netPerMile.toFixed(2)}/mi net
                </div>
                <div className="rounded-2xl bg-white/10 border border-emerald-400/30 p-4">
                  <div className="text-[11px] text-emerald-200">
                    Estimated Net Load Profit
                  </div>
                  <div className="text-3xl font-mono font-bold text-emerald-300 mt-1">
                    ${profitStats.netProfit.toFixed(2)}
                  </div>
                </div>
                <div className="space-y-1.5 text-xs text-slate-300">
                  <div className="flex justify-between">
                    <span>Fuel ({profitStats.totalMiles} total mi)</span>
                    <span className="font-mono">-${profitStats.fuelExpense.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Dispatch fee ({pfDispatchPct}%)</span>
                    <span className="font-mono">-${profitStats.dispatchFee.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Driver / operating pay</span>
                    <span className="font-mono">-${profitStats.driverPay.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Tolls &amp; trip expenses</span>
                    <span className="font-mono">-${Math.max(0, pfOtherCosts).toFixed(2)}</span>
                  </div>
                </div>
              </div>
              <Link
                href={isSignedIn ? "/dashboard" : "/signup"}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs py-3 px-4 transition"
              >
                <span>Turn rate con PDFs into invoices free</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </section>
        )}

        <div className="rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Rate confirmation in → Paid invoice &amp; settlement out</span>
            </div>
            <h3 className="text-lg font-bold text-slate-900">
              Stop retyping rate confirmations into spreadsheets.
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Upload any broker rate confirmation PDF, review the extracted stops and rate, track RC/BOL/POD paperwork, and issue carrier invoices &amp; driver settlements in under 5 minutes. Free for up to 5 loads a month.
            </p>
          </div>
          <Link
            href={isSignedIn ? "/dashboard" : "/signup"}
            className="shrink-0 inline-flex items-center gap-2 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white px-5 py-3 text-xs font-semibold shadow-sm transition"
          >
            <span>Create free Roadbook account</span>
            <ArrowRight className="w-4 h-4 text-emerald-400" />
          </Link>
        </div>
      </main>
    </div>
  );
}
