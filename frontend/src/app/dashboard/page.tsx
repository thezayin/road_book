"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { useDispatchMvi } from "@/modules/dispatch/presentation/mvi/useDispatchMvi";
import { SidebarNav } from "@/modules/dispatch/presentation/components/SidebarNav";
import { KpiCards } from "@/modules/dispatch/presentation/components/KpiCards";
import { NeedsAttentionBanner } from "@/modules/dispatch/presentation/components/NeedsAttentionBanner";
import { LoadsTable } from "@/modules/dispatch/presentation/components/LoadsTable";
import { LoadDetailDrawer } from "@/modules/dispatch/presentation/components/LoadDetailDrawer";
import { useUploadMvi } from "@/modules/documents/presentation/mvi/useUploadMvi";
import { UploadRateConModal } from "@/modules/documents/presentation/components/UploadRateConModal";
import { useFleetMvi } from "@/modules/fleet/presentation/mvi/useFleetMvi";
import { FleetDirectoryView } from "@/modules/fleet/presentation/components/FleetDirectoryView";
import { InvoicesWorkspaceView } from "@/modules/billing/presentation/components/InvoicesWorkspaceView";
import { SettlementsWorkspaceView } from "@/modules/billing/presentation/components/SettlementsWorkspaceView";
import { apiFetch } from "@/core/api/httpClient";
import {
  WorkspaceSettingsView,
  WorkspaceUserProfile,
} from "@/modules/settings/presentation/components/WorkspaceSettingsView";

export default function DashboardPage() {
  const router = useRouter();
  const goLogin = useCallback(() => router.push("/login"), [router]);
  const { model, dispatch } = useDispatchMvi(goLogin);
  const { model: fleetModel, dispatch: dispatchFleet } = useFleetMvi();

  const handleRateConSaved = useCallback(
    async (refNumber: string) => {
      await dispatch({ type: "REFRESH_LOADS" });
      await dispatch({
        type: "TRIGGER_ROW_ACTION",
        label: `Load ${refNumber} confirmed from Rate Confirmation and added to your board.`,
      });
    },
    [dispatch]
  );

  const { model: uploadModel, dispatch: dispatchUpload } =
    useUploadMvi(handleRateConSaved);

  const [todayFormatted, setTodayFormatted] = useState<string>("");
  const [workspaceProfile, setWorkspaceProfile] = useState<WorkspaceUserProfile | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTodayFormatted(
      new Intl.DateTimeFormat("en-GB", {
        weekday: "short",
        day: "numeric",
        month: "short",
      }).format(new Date())
    );
    apiFetch<WorkspaceUserProfile>("/auth/me")
      .then((p) => setWorkspaceProfile(p))
      .catch(() => {});
  }, []);

  const pageTitle =
    model.activeNav === "Drivers and carriers"
      ? "Drivers & Carriers"
      : model.activeNav === "Invoices"
      ? "Invoices"
      : model.activeNav === "Settlements"
      ? "Settlements"
      : model.activeNav === "Settings"
      ? "Settings"
      : "Loads";

  return (
    <div className="min-h-screen bg-[#f3f5f4] flex flex-col lg:flex-row text-slate-900">
      <SidebarNav
        activeNav={model.activeNav}
        loadsCount={model.allRows.length}
        onSelectNav={(nav) => {
          if (nav === "Upload") {
            dispatchUpload({ type: "OPEN_MODAL" });
          } else {
            dispatch({ type: "SELECT_NAV", nav });
          }
        }}
        onSignOut={() => dispatch({ type: "SIGN_OUT" })}
      />

      <main className="relative overflow-hidden flex-1 min-w-0 px-5 sm:px-9 pt-7 pb-12 flex flex-col gap-6 bg-gradient-to-br from-slate-50/90 via-white to-indigo-50/40">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 right-12 h-64 w-64 rounded-full bg-indigo-200/35 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-10 left-16 h-56 w-56 rounded-full bg-teal-100/40 blur-3xl"
        />

        {model.toastMsg && (
          <div className="relative z-10 rounded-2xl bg-[#141a17] text-white border border-emerald-900/60 px-4 py-3 text-xs font-medium shadow-md flex items-center justify-between">
            <span className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              {model.toastMsg}
            </span>
            <button
              type="button"
              onClick={() => dispatch({ type: "DISMISS_TOAST" })}
              className="text-emerald-300 hover:underline ml-4 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="relative z-10 flex flex-wrap gap-5 items-end justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/80 border border-slate-200/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {todayFormatted} ·{" "}
              {model.usingSampleData
                ? "sample data"
                : `${model.liveCount} live loads`}
            </div>
            <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              {pageTitle}
            </h1>
          </div>

          <div className="flex flex-wrap gap-3 items-center">
            {model.activeNav === "Loads" && (
              <>
                <label htmlFor="q" className="sr-only">
                  Search loads
                </label>
                <input
                  id="q"
                  type="search"
                  value={model.searchQuery}
                  onChange={(e) =>
                    dispatch({ type: "SEARCH_CHANGED", query: e.target.value })
                  }
                  placeholder="Search load, broker or city"
                  className="min-h-[42px] w-[250px] max-w-full px-3.5 border border-slate-300 rounded-xl text-sm bg-white text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />

                {model.usingSampleData && (
                  <button
                    type="button"
                    disabled={model.creating}
                    onClick={() => dispatch({ type: "CREATE_SAMPLE_LOAD" })}
                    className="min-h-[42px] px-4 rounded-xl border border-slate-300 bg-white/85 hover:bg-white text-xs font-semibold text-slate-800 transition disabled:opacity-50 cursor-pointer"
                  >
                    {model.creating ? "Adding..." : "+ Add live load"}
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={() => dispatchUpload({ type: "OPEN_MODAL" })}
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium shadow-sm transition cursor-pointer"
            >
              <span>Upload rate con</span>
              <ArrowRight className="w-4 h-4 text-emerald-400" />
            </button>
          </div>
        </div>

        <div className="relative z-10 space-y-6">
          <KpiCards kpis={model.kpis} />

          {model.activeNav === "Drivers and carriers" ? (
            <FleetDirectoryView
              model={fleetModel}
              dispatch={dispatchFleet}
              onNotify={(msg) =>
                dispatch({ type: "TRIGGER_ROW_ACTION", label: msg })
              }
            />
          ) : model.activeNav === "Invoices" ? (
            <InvoicesWorkspaceView
              rows={model.allRows}
              updatingLoad={model.updatingLoad}
              tenant={workspaceProfile?.tenant ?? null}
              dispatch={dispatch}
            />
          ) : model.activeNav === "Settlements" ? (
            <SettlementsWorkspaceView
              rows={model.allRows}
              updatingLoad={model.updatingLoad}
              tenant={workspaceProfile?.tenant ?? null}
              defaultSplitPercent={workspaceProfile?.tenant.default_split_percent ?? 80}
              defaultDeductionUsd={workspaceProfile?.tenant.default_deduction_usd ?? 25}
              dispatch={dispatch}
            />
          ) : model.activeNav === "Settings" ? (
            <WorkspaceSettingsView
              rows={model.allRows}
              liveCount={model.liveCount}
              profile={workspaceProfile}
              onProfileUpdated={(updated) => setWorkspaceProfile(updated)}
              onBackToLoads={() => dispatch({ type: "SELECT_NAV", nav: "Loads" })}
              onNotify={(msg) =>
                dispatch({ type: "TRIGGER_ROW_ACTION", label: msg })
              }
              onAccountDeleted={goLogin}
            />
          ) : (
            <>
              <NeedsAttentionBanner
                todos={model.todos}
                onAction={(label) =>
                  dispatch({ type: "TRIGGER_ROW_ACTION", label })
                }
              />

              <LoadsTable
                loading={model.loading}
                activeTab={model.activeTab}
                rows={model.filteredRows}
                onSelectTab={(tab) => dispatch({ type: "SELECT_TAB", tab })}
                onOpenRow={(row) => dispatch({ type: "OPEN_ROW_DRAWER", row })}
              />
            </>
          )}
        </div>
      </main>

      <LoadDetailDrawer
        row={model.selectedRow}
        updating={model.updatingLoad}
        dispatch={dispatch}
      />
      <UploadRateConModal model={uploadModel} dispatch={dispatchUpload} />
    </div>
  );
}
