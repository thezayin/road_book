"use client";

import { useEffect, useState } from "react";
import { X, FileText, CheckCircle2 } from "lucide-react";
import { UiLoadRow } from "@/modules/dispatch/domain/loadModels";
import { DispatchIntent } from "@/modules/dispatch/presentation/mvi/dispatchContract";

function defaultNextStatus(statusLabel: string): string {
  const label = statusLabel.toLowerCase();
  if (label.includes("ready to invoice") || label.includes("delivered")) {
    return "invoiced";
  }
  if (label.includes("invoiced")) {
    return "paid";
  }
  if (label.includes("transit")) {
    return "delivered";
  }
  return "in_transit";
}

interface LoadDetailDrawerProps {
  row: UiLoadRow | null;
  updating: boolean;
  dispatch: (intent: DispatchIntent) => void;
}

export function LoadDetailDrawer({
  row,
  updating,
  dispatch,
}: LoadDetailDrawerProps) {
  if (!row) return null;

  return (
    <LoadDetailDrawerContent
      key={row.id}
      row={row}
      updating={updating}
      dispatch={dispatch}
    />
  );
}

function LoadDetailDrawerContent({
  row,
  updating,
  dispatch,
}: {
  row: UiLoadRow;
  updating: boolean;
  dispatch: (intent: DispatchIntent) => void;
}) {
  const [nextStatus, setNextStatus] = useState(() =>
    defaultNextStatus(row.status)
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        dispatch({ type: "CLOSE_ROW_DRAWER" });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dispatch]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Load ${row.id} details`}
      onClick={() => dispatch({ type: "CLOSE_ROW_DRAWER" })}
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-gradient-to-b from-white via-[#f8faf9] to-indigo-50/40 h-full shadow-2xl flex flex-col justify-between overflow-y-auto border-l border-white/80"
      >
        <div>
          <div className="relative overflow-hidden bg-[#141a17] px-6 py-5 flex items-center justify-between text-white">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 h-40 w-40 rounded-full bg-indigo-400/25 blur-2xl"
            />
            <div className="relative z-10">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-200">
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-300" />
                Load Record · {row.id}
              </div>
              <h2 className="text-xl font-bold tracking-tight text-white mt-1">
                {row.from} → {row.to}
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">{row.dateTime}</p>
            </div>
            <button
              type="button"
              onClick={() => dispatch({ type: "CLOSE_ROW_DRAWER" })}
              className="relative z-10 p-2 rounded-xl text-slate-300 hover:bg-white/10 hover:text-white transition cursor-pointer"
              aria-label="Close drawer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 space-y-5">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white/85 border border-slate-200/80 p-3.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Broker
                </div>
                <div className="text-sm font-semibold text-slate-900 mt-1">
                  {row.broker}
                </div>
              </div>
              <div className="rounded-2xl bg-white/85 border border-slate-200/80 p-3.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Total Rate
                </div>
                <div className="text-base font-mono font-bold text-indigo-700 mt-1">
                  {row.rate}
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Paperwork Packet (RC / BOL / POD)
                </span>
                <span className="text-[11px] text-slate-400">Click to toggle</span>
              </div>
              <div className="flex gap-2">
                {row.docs.map((d) => {
                  const isOk = d.state === "ok";
                  return (
                    <button
                      key={d.k}
                      type="button"
                      disabled={updating}
                      onClick={() =>
                        dispatch({
                          type: "TOGGLE_LOAD_DOC",
                          loadId: row.rawId || "",
                          docKey: d.k,
                          nextValue: !isOk,
                        })
                      }
                      className={`flex-1 rounded-2xl border p-3 flex flex-col gap-1 text-left transition cursor-pointer disabled:opacity-50 ${
                        isOk
                          ? "border-emerald-300 bg-emerald-50/70 hover:bg-emerald-50"
                          : d.state === "miss"
                          ? "border-amber-300 bg-amber-50/70 hover:bg-amber-50"
                          : "border-slate-200/80 bg-white/85 hover:bg-slate-50"
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-slate-900">
                        <FileText className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
                        {d.k}
                      </span>
                      <span
                        className={`text-[11px] font-semibold ${
                          isOk
                            ? "text-emerald-800"
                            : d.state === "miss"
                            ? "text-amber-800"
                            : "text-slate-500"
                        }`}
                      >
                        {isOk
                          ? "✓ On file"
                          : d.state === "miss"
                          ? "! Missing"
                          : "– Pending"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Advance load stage
              </label>
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
              >
                <option value="new">New / Quoted</option>
                <option value="booked">Booked</option>
                <option value="dispatched">Dispatched</option>
                <option value="in_transit">In Transit</option>
                <option value="delivered">Delivered (Ready to invoice)</option>
                <option value="invoiced">Invoiced</option>
                <option value="paid">Paid</option>
              </select>
            </div>

            {!row.rawId && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-900">
                Sample row preview — add a live load to persist status updates to your backend.
              </div>
            )}
          </div>
        </div>

        <div className="p-5 border-t border-slate-200/80 flex items-center justify-end gap-3 bg-white/75 backdrop-blur-md">
          <button
            type="button"
            onClick={() => dispatch({ type: "CLOSE_ROW_DRAWER" })}
            className="min-h-[40px] px-4 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            disabled={updating}
            onClick={() =>
              dispatch({
                type: "SAVE_LOAD_STATUS",
                loadId: row.rawId || "",
                status: nextStatus,
                nextActionLabel: `Updated ${row.id} to ${nextStatus.replace("_", " ")}.`,
              })
            }
            className="inline-flex items-center gap-2 min-h-[40px] px-5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold transition cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4 text-indigo-300" aria-hidden="true" />
            <span>{updating ? "Updating..." : "Save stage"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
