"use client";

import { useMemo, useState } from "react";
import {
  Wallet,
  Printer,
  Search,
  FileText,
  X,
  CheckCircle2,
} from "lucide-react";
import { UiLoadRow } from "@/modules/dispatch/domain/loadModels";
import { WorkspaceTenantProfile } from "@/modules/settings/presentation/components/WorkspaceSettingsView";
import { apiFetch } from "@/core/api/httpClient";
import { DispatchIntent } from "@/modules/dispatch/presentation/mvi/dispatchContract";

interface SettlementsWorkspaceViewProps {
  rows: UiLoadRow[];
  updatingLoad: boolean;
  tenant?: WorkspaceTenantProfile | null;
  defaultSplitPercent?: number;
  defaultDeductionUsd?: number;
  dispatch: (intent: DispatchIntent) => void;
}

export function SettlementsWorkspaceView({
  rows,
  updatingLoad,
  tenant = null,
  defaultSplitPercent = 80,
  defaultDeductionUsd = 25,
  dispatch,
}: SettlementsWorkspaceViewProps) {
  const [splitPercent, setSplitPercent] = useState<number>(defaultSplitPercent);
  const [deductionPerLoad, setDeductionPerLoad] = useState<number>(defaultDeductionUsd);
  const [statusFilter, setStatusFilter] = useState<"All" | "Ready" | "Settled">("All");
  const [query, setQuery] = useState("");
  const [settledIds, setSettledIds] = useState<Record<string, boolean>>({});
  const [statementRow, setStatementRow] = useState<UiLoadRow | null>(null);
  const [settlementEmail, setSettlementEmail] = useState("");
  const [sendingSettlementEmail, setSendingSettlementEmail] = useState(false);
  const [settlementEmailStatus, setSettlementEmailStatus] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);

  const isSettled = (row: UiLoadRow) =>
    Boolean(settledIds[row.id]) || row.status === "Paid";

  const computedRows = useMemo(() => {
    const rateRatio = Math.min(100, Math.max(0, splitPercent)) / 100;
    const ded = Math.max(0, deductionPerLoad);

    return rows.map((r) => {
      const splitAmount = Math.round(r.rateNum * rateRatio);
      const netPayout = Math.max(0, splitAmount - ded);
      const settled = isSettled(r);
      return {
        row: r,
        splitAmount,
        deduction: ded,
        netPayout,
        settled,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, splitPercent, deductionPerLoad, settledIds]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return computedRows.filter(({ row, settled }) => {
      if (statusFilter === "Ready" && settled) return false;
      if (statusFilter === "Settled" && !settled) return false;
      if (!q) return true;
      return (
        row.id.toLowerCase().includes(q) ||
        row.broker.toLowerCase().includes(q) ||
        row.from.toLowerCase().includes(q) ||
        row.to.toLowerCase().includes(q)
      );
    });
  }, [computedRows, statusFilter, query]);

  const totals = useMemo(() => {
    const gross = computedRows.reduce((acc, x) => acc + x.row.rateNum, 0);
    const deductions = computedRows.reduce((acc, x) => acc + x.deduction, 0);
    const net = computedRows.reduce((acc, x) => acc + x.netPayout, 0);
    const fmt = (n: number) => `$${n.toLocaleString("en-US")}`;
    return {
      gross: fmt(gross),
      deductions: fmt(deductions),
      net: fmt(net),
    };
  }, [computedRows]);

  const toggleSettled = (row: UiLoadRow) => {
    const nextSettled = !isSettled(row);
    setSettledIds((prev) => ({ ...prev, [row.id]: nextSettled }));
    if (nextSettled && row.rawId && row.status !== "Paid") {
      dispatch({
        type: "SAVE_LOAD_STATUS",
        loadId: row.rawId,
        status: "paid",
        nextActionLabel: `Settlement marked paid for load ${row.id}.`,
      });
    } else {
      dispatch({
        type: "TRIGGER_ROW_ACTION",
        label: nextSettled
          ? `Settlement marked settled for load ${row.id}.`
          : `Settlement reopened for load ${row.id}.`,
      });
    }
  };

  async function handleSendSettlementEmail() {
    if (!statementRow) return;
    if (!settlementEmail.trim()) {
      setSettlementEmailStatus({
        kind: "err",
        text: "Enter a driver or carrier email address first.",
      });
      return;
    }
    const cleanSplit = Math.min(100, Math.max(0, splitPercent));
    const cleanDed = Math.max(0, deductionPerLoad);
    const netNum = Math.max(0, Math.round(statementRow.rateNum * (cleanSplit / 100)) - cleanDed);

    setSendingSettlementEmail(true);
    setSettlementEmailStatus(null);
    try {
      await apiFetch("/billing/send-settlement", {
        method: "POST",
        body: JSON.stringify({
          recipient_email: settlementEmail.trim(),
          settlement_number: `STL-${statementRow.id}`,
          load_reference: statementRow.id,
          driver_or_carrier_name: statementRow.broker,
          route_summary: `${statementRow.from} -> ${statementRow.to}`,
          gross_amount: statementRow.rate,
          net_payout: `$${netNum.toLocaleString("en-US")}`,
        }),
      });
      setSettlementEmailStatus({
        kind: "ok",
        text: `Settlement STL-${statementRow.id} sent to ${settlementEmail.trim()}.`,
      });
    } catch (err) {
      setSettlementEmailStatus({
        kind: "err",
        text: err instanceof Error ? err.message : "Could not send settlement email.",
      });
    } finally {
      setSendingSettlementEmail(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-white/90 bg-white/80 backdrop-blur-xl p-4 shadow-xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Gross Load Volume
          </div>
          <div className="text-2xl font-mono font-bold text-slate-900 mt-1">
            {totals.gross}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            {computedRows.length} loads in statement pool
          </div>
        </div>

        <div className="rounded-2xl border border-white/90 bg-white/80 backdrop-blur-xl p-4 shadow-xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
            Total Deductions ({splitPercent}% split)
          </div>
          <div className="text-2xl font-mono font-bold text-slate-900 mt-1">
            {totals.deductions}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            ${Math.max(0, deductionPerLoad)} per load adjustment
          </div>
        </div>

        <div className="rounded-2xl border border-white/90 bg-white/80 backdrop-blur-xl p-4 shadow-xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-900">
            Net Driver / Carrier Payout
          </div>
          <div className="text-2xl font-mono font-bold text-indigo-700 mt-1">
            {totals.net}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            After split &amp; deductions
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-white/90 bg-white/80 backdrop-blur-xl shadow-[0_16px_40px_-14px_rgba(15,23,42,0.08)] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/80 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-indigo-600" aria-hidden="true" />
            <h2 className="text-sm font-bold text-slate-900">
              Driver &amp; Carrier Settlement Statements
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 h-9 font-medium text-slate-700">
              <span>Split %</span>
              <input
                type="number"
                min={0}
                max={100}
                value={splitPercent}
                onChange={(e) => setSplitPercent(Number(e.target.value || 0))}
                aria-label="Driver or carrier split percentage"
                className="w-12 text-right font-mono font-semibold text-slate-900 focus:outline-none"
              />
            </label>

            <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 h-9 font-medium text-slate-700">
              <span>Ded. ($)</span>
              <input
                type="number"
                min={0}
                value={deductionPerLoad}
                onChange={(e) => setDeductionPerLoad(Number(e.target.value || 0))}
                aria-label="Deduction amount per load in dollars"
                className="w-14 text-right font-mono font-semibold text-slate-900 focus:outline-none"
              />
            </label>

            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search load or carrier..."
                aria-label="Search settlements"
                className="h-9 pl-8 pr-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
              />
            </div>

            {(["All", "Ready", "Settled"] as const).map((pill) => {
              const active = statusFilter === pill;
              return (
                <button
                  key={pill}
                  type="button"
                  onClick={() => setStatusFilter(pill)}
                  className={`h-9 px-3 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    active
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
                  }`}
                >
                  {pill === "Ready" ? "Ready to settle" : pill}
                </button>
              );
            })}
          </div>
        </div>

        {filteredRows.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No settlement rows match the current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse">
              <thead>
                <tr className="border-b border-slate-200/70 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="text-left px-4 py-3">Settlement</th>
                  <th className="text-left px-4 py-3">Date &amp; Time</th>
                  <th className="text-left px-4 py-3">Partner / Broker</th>
                  <th className="text-right px-4 py-3">Gross</th>
                  <th className="text-right px-4 py-3">Split ({splitPercent}%)</th>
                  <th className="text-right px-4 py-3">Deduction</th>
                  <th className="text-right px-4 py-3">Net Payout</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-right px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                {filteredRows.map(({ row, splitAmount, deduction, netPayout, settled }) => (
                  <tr key={row.id} className="hover:bg-indigo-50/40">
                    <td className="px-4 py-3.5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      STL-{row.id}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-600 whitespace-nowrap">
                      {row.dateTime}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-800">
                      {row.broker}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-800 text-right whitespace-nowrap">
                      {row.rate}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-800 text-right whitespace-nowrap">
                      ${splitAmount.toLocaleString("en-US")}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-amber-800 text-right whitespace-nowrap">
                      -${deduction.toLocaleString("en-US")}
                    </td>
                    <td className="px-4 py-3.5 font-mono font-bold text-indigo-700 text-right whitespace-nowrap">
                      ${netPayout.toLocaleString("en-US")}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 font-semibold border ${
                          settled
                            ? "bg-indigo-100/90 text-indigo-900 border-emerald-200"
                            : "bg-amber-100/90 text-amber-900 border-amber-200"
                        }`}
                      >
                        {settled ? "Settled" : "Ready to settle"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setStatementRow(row)}
                          className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold transition cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                          <span>Statement</span>
                        </button>
                        <button
                          type="button"
                          disabled={updatingLoad}
                          onClick={() => toggleSettled(row)}
                          className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold transition cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-indigo-300" aria-hidden="true" />
                          <span>{settled ? "Reopen" : "Settle payout"}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {statementRow && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Settlement statement for ${statementRow.id}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-lg rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="bg-[#141a17] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-200">
                  Settlement Statement · STL-{statementRow.id}
                </div>
                <h3 className="text-base font-bold mt-0.5">
                  {statementRow.broker}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setStatementRow(null)}
                aria-label="Close settlement statement"
                className="p-2 rounded-xl text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-3 text-xs text-slate-700">
              {tenant && (
                <div className="rounded-2xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Issuing Carrier
                    </div>
                    <div className="font-semibold text-slate-900">
                      {tenant.name}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-[11px] text-slate-700">
                    {tenant.mc_number && <span>MC: {tenant.mc_number}</span>}
                    {tenant.dot_number && <span>USDOT: {tenant.dot_number}</span>}
                  </div>
                </div>
              )}
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Route &amp; Date</span>
                <span className="font-semibold text-slate-900">
                  {statementRow.from} → {statementRow.to} · {statementRow.dateTime}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Gross Rate Snapshot</span>
                <span className="font-mono font-semibold text-slate-900">
                  {statementRow.rate}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Partner Split ({splitPercent}%)</span>
                <span className="font-mono font-semibold text-slate-900">
                  ${Math.round(statementRow.rateNum * (Math.min(100, Math.max(0, splitPercent)) / 100)).toLocaleString("en-US")}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Deductions</span>
                <span className="font-mono font-semibold text-amber-800">
                  -${Math.max(0, deductionPerLoad).toLocaleString("en-US")}
                </span>
              </div>
              <div className="flex justify-between pt-2 text-sm">
                <span className="font-bold text-slate-900">Net Settlement Payout</span>
                <span className="font-mono font-bold text-indigo-700">
                  ${Math.max(
                    0,
                    Math.round(statementRow.rateNum * (Math.min(100, Math.max(0, splitPercent)) / 100)) -
                      Math.max(0, deductionPerLoad)
                  ).toLocaleString("en-US")}
                </span>
              </div>
            </div>

            <div className="px-6 py-3.5 bg-slate-50/70 border-t border-slate-200/80 space-y-2">
              <label
                htmlFor="settlement-recipient-email"
                className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
              >
                Send Settlement Statement by Email
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="settlement-recipient-email"
                  type="email"
                  value={settlementEmail}
                  onChange={(e) => setSettlementEmail(e.target.value)}
                  placeholder="driver-or-carrier@example.com"
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={sendingSettlementEmail}
                  onClick={handleSendSettlementEmail}
                  className="inline-flex items-center justify-center h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer shrink-0"
                >
                  {sendingSettlementEmail ? "Sending..." : "Send settlement"}
                </button>
              </div>
              {settlementEmailStatus && (
                <p
                  className={`text-xs font-medium ${
                    settlementEmailStatus.kind === "ok" ? "text-emerald-700" : "text-rose-700"
                  }`}
                >
                  {settlementEmailStatus.text}
                </p>
              )}
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200/80 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setStatementRow(null)}
                className="h-9 px-4 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-indigo-300" />
                <span>Print statement</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
