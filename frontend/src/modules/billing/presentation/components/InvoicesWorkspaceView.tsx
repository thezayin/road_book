"use client";

import { useMemo, useState } from "react";
import {
  Receipt,
  CheckCircle2,
  Printer,
  Search,
  X,
  FileText,
} from "lucide-react";
import { UiLoadRow } from "@/modules/dispatch/domain/loadModels";
import { WorkspaceTenantProfile } from "@/modules/settings/presentation/components/WorkspaceSettingsView";
import { apiFetch } from "@/core/api/httpClient";
import { DispatchIntent } from "@/modules/dispatch/presentation/mvi/dispatchContract";

type InvoiceFilter = "All" | "Ready" | "Awaiting" | "Paid";

function matchesFilter(row: UiLoadRow, filter: InvoiceFilter): boolean {
  if (filter === "All") return true;
  if (filter === "Ready") return row.status === "Ready to invoice";
  if (filter === "Awaiting") {
    return row.status === "Invoiced" || row.status === "Payment late";
  }
  return row.status === "Paid";
}

interface InvoicesWorkspaceViewProps {
  rows: UiLoadRow[];
  updatingLoad: boolean;
  tenant?: WorkspaceTenantProfile | null;
  dispatch: (intent: DispatchIntent) => void;
}

export function InvoicesWorkspaceView({
  rows,
  updatingLoad,
  tenant = null,
  dispatch,
}: InvoicesWorkspaceViewProps) {
  const [filter, setFilter] = useState<InvoiceFilter>("All");
  const [query, setQuery] = useState("");
  const [selectedInvoiceRow, setSelectedInvoiceRow] = useState<UiLoadRow | null>(
    null
  );
  const [recipientEmail, setRecipientEmail] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailStatus, setEmailStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const summary = useMemo(() => {
    const readyRows = rows.filter((r) => r.status === "Ready to invoice");
    const awaitingRows = rows.filter(
      (r) => r.status === "Invoiced" || r.status === "Payment late"
    );
    const paidRows = rows.filter((r) => r.status === "Paid");
    const sum = (list: UiLoadRow[]) =>
      `$${list.reduce((acc, item) => acc + item.rateNum, 0).toLocaleString("en-US")}`;

    return {
      readyTotal: sum(readyRows),
      readyCount: readyRows.length,
      awaitingTotal: sum(awaitingRows),
      awaitingCount: awaitingRows.length,
      paidTotal: sum(paidRows),
      paidCount: paidRows.length,
    };
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (!matchesFilter(r, filter)) return false;
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        r.broker.toLowerCase().includes(q) ||
        r.from.toLowerCase().includes(q) ||
        r.to.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q)
      );
    });
  }, [rows, filter, query]);

  async function handleSendInvoiceEmail() {
    if (!selectedInvoiceRow) return;
    if (!recipientEmail.trim()) {
      setEmailStatus({ kind: "err", text: "Enter a broker billing email address first." });
      return;
    }
    setSendingEmail(true);
    setEmailStatus(null);
    try {
      await apiFetch("/billing/send-invoice", {
        method: "POST",
        body: JSON.stringify({
          recipient_email: recipientEmail.trim(),
          invoice_number: `INV-${selectedInvoiceRow.id}`,
          load_reference: selectedInvoiceRow.id,
          broker_name: selectedInvoiceRow.broker,
          route_summary: `${selectedInvoiceRow.from} -> ${selectedInvoiceRow.to}`,
          total_amount: selectedInvoiceRow.rate,
          status_label: selectedInvoiceRow.status,
        }),
      });
      setEmailStatus({
        kind: "ok",
        text: `Invoice INV-${selectedInvoiceRow.id} sent to ${recipientEmail.trim()}.`,
      });
    } catch (err) {
      setEmailStatus({
        kind: "err",
        text: err instanceof Error ? err.message : "Could not send invoice email.",
      });
    } finally {
      setSendingEmail(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-white/90 bg-white/80 backdrop-blur-xl p-4 shadow-xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
            Ready to invoice
          </div>
          <div className="text-2xl font-mono font-bold text-slate-900 mt-1">
            {summary.readyTotal}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            {summary.readyCount} {summary.readyCount === 1 ? "load" : "loads"}
          </div>
        </div>

        <div className="rounded-2xl border border-white/90 bg-white/80 backdrop-blur-xl p-4 shadow-xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-900">
            Awaiting payment
          </div>
          <div className="text-2xl font-mono font-bold text-slate-900 mt-1">
            {summary.awaitingTotal}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            {summary.awaitingCount}{" "}
            {summary.awaitingCount === 1 ? "invoice" : "invoices"}
          </div>
        </div>

        <div className="rounded-2xl border border-white/90 bg-white/80 backdrop-blur-xl p-4 shadow-xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-900">
            Paid
          </div>
          <div className="text-2xl font-mono font-bold text-slate-900 mt-1">
            {summary.paidTotal}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            {summary.paidCount} {summary.paidCount === 1 ? "load" : "loads"}
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-white/90 bg-white/80 backdrop-blur-xl shadow-[0_16px_40px_-14px_rgba(15,23,42,0.08)] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">
              Invoices &amp; Broker Receivables
            </h2>
            <span className="text-xs text-slate-500">
              · {filteredRows.length} shown
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter load or broker..."
                aria-label="Filter invoices"
                className="h-9 pl-8 pr-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
              />
            </div>

            {(
              [
                { id: "All", label: "All" },
                { id: "Ready", label: "Ready" },
                { id: "Awaiting", label: "Awaiting payment" },
                { id: "Paid", label: "Paid" },
              ] as const
            ).map((pill) => {
              const active = filter === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setFilter(pill.id)}
                  className={`h-9 px-3 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    active
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
        </div>

        {filteredRows.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No invoices match the current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] border-collapse">
              <thead>
                <tr className="border-b border-slate-200/70 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="text-left px-4 py-3">Load</th>
                  <th className="text-left px-4 py-3">Date &amp; Time</th>
                  <th className="text-left px-4 py-3">Broker</th>
                  <th className="text-left px-4 py-3">Route</th>
                  <th className="text-right px-4 py-3">Amount</th>
                  <th className="text-left px-4 py-3">Billing Status</th>
                  <th className="text-right px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                {filteredRows.map((r) => {
                  const isPaid = r.status === "Paid";
                  const targetStatus = isPaid
                    ? "invoiced"
                    : r.status === "Invoiced" || r.status === "Payment late"
                    ? "paid"
                    : "invoiced";
                  const actionLabel = isPaid
                    ? "Mark unpaid"
                    : r.status === "Invoiced" || r.status === "Payment late"
                    ? "Mark paid"
                    : "Issue invoice";

                  return (
                    <tr key={r.id} className="hover:bg-indigo-50/40">
                      <td className="px-4 py-3.5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                        INV-{r.id}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-slate-600 whitespace-nowrap">
                        {r.dateTime}
                      </td>
                      <td className="px-4 py-3.5 font-medium text-slate-800">
                        {r.broker}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        {r.from} → {r.to}
                      </td>
                      <td className="px-4 py-3.5 font-mono font-semibold text-slate-900 text-right whitespace-nowrap">
                        {r.rate}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="inline-flex rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 font-semibold text-slate-800">
                          {r.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedInvoiceRow(r)}
                            className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold transition cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5 text-slate-500" />
                            <span>Statement</span>
                          </button>
                          <button
                            type="button"
                            disabled={updatingLoad}
                            onClick={() =>
                              dispatch({
                                type: "SAVE_LOAD_STATUS",
                                loadId: r.rawId || "",
                                status: targetStatus,
                                nextActionLabel: `${actionLabel} for load ${r.id}.`,
                              })
                            }
                            className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold transition cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-indigo-300" />
                            <span>{actionLabel}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedInvoiceRow && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Invoice statement for ${selectedInvoiceRow.id}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-lg rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="bg-[#141a17] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-200">
                  Invoice Snapshot · INV-{selectedInvoiceRow.id}
                </div>
                <h3 className="text-base font-bold mt-0.5">
                  {selectedInvoiceRow.broker}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInvoiceRow(null)}
                aria-label="Close invoice statement"
                className="p-2 rounded-xl text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs text-slate-700">
              {tenant && (
                <div className="rounded-2xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Remit To Carrier
                    </div>
                    <div className="font-semibold text-slate-900">
                      {tenant.name}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-slate-700">
                    {tenant.mc_number && <span>MC: {tenant.mc_number}</span>}
                    {tenant.dot_number && <span>USDOT: {tenant.dot_number}</span>}
                    <span>Net {tenant.payment_terms_days}</span>
                  </div>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3 rounded-2xl bg-slate-50 border border-slate-200/80 p-4">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Load Reference
                  </div>
                  <div className="font-mono font-semibold text-slate-900 mt-0.5">
                    {selectedInvoiceRow.id}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Date &amp; Time
                  </div>
                  <div className="font-mono font-semibold text-slate-900 mt-0.5">
                    {selectedInvoiceRow.dateTime}
                  </div>
                </div>
                <div className="col-span-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Route
                  </div>
                  <div className="font-semibold text-slate-900 mt-0.5">
                    {selectedInvoiceRow.from} → {selectedInvoiceRow.to}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-200 pt-4">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Recorded Rate Snapshot
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Status: <span className="font-semibold text-slate-800">{selectedInvoiceRow.status}</span>
                  </div>
                </div>
                <div className="text-2xl font-mono font-bold text-indigo-700">
                  {selectedInvoiceRow.rate}
                </div>
              </div>
            </div>

            <div className="px-6 py-3.5 bg-slate-50/70 border-t border-slate-200/80 space-y-2">
              <label
                htmlFor="invoice-recipient-email"
                className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
              >
                Send Invoice to Broker Email
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="invoice-recipient-email"
                  type="email"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  placeholder="billing@broker-company.com"
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={sendingEmail}
                  onClick={handleSendInvoiceEmail}
                  className="inline-flex items-center justify-center h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer shrink-0"
                >
                  {sendingEmail ? "Sending..." : "Send invoice"}
                </button>
              </div>
              {emailStatus && (
                <p
                  className={`text-xs font-medium ${
                    emailStatus.kind === "ok" ? "text-emerald-700" : "text-rose-700"
                  }`}
                >
                  {emailStatus.text}
                </p>
              )}
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200/80 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setSelectedInvoiceRow(null)}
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
                <span>Print invoice</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
