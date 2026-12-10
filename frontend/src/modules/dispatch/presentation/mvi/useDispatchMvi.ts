"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { dispatchRepository } from "@/modules/dispatch/data/dispatchRepository";
import {
  FilterTab,
  SAMPLE_LOAD_ROWS,
  UiLoadRow,
  computeKpis,
  computeTodoAlerts,
  mapApiLoadToDomain,
} from "@/modules/dispatch/domain/loadModels";
import { DispatchIntent, DispatchModel } from "./dispatchContract";

export function useDispatchMvi(onUnauthenticated: () => void) {
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [updatingLoad, setUpdatingLoad] = useState(false);
  const [activeNav, setActiveNav] = useState("Loads");
  const [activeTab, setActiveTab] = useState<FilterTab>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [liveRows, setLiveRows] = useState<UiLoadRow[]>([]);
  const [selectedRow, setSelectedRow] = useState<UiLoadRow | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const refreshLoads = useCallback(async (): Promise<UiLoadRow[]> => {
    try {
      const dtos = await dispatchRepository.listLoads();
      const mapped = dtos.map(mapApiLoadToDomain);
      setLiveRows(mapped);
      return mapped;
    } catch {
      onUnauthenticated();
      return [];
    } finally {
      setLoading(false);
    }
  }, [onUnauthenticated]);

  useEffect(() => {
    let active = true;
    dispatchRepository
      .listLoads()
      .then((dtos) => {
        if (active) setLiveRows(dtos.map(mapApiLoadToDomain));
      })
      .catch(() => {
        if (active) onUnauthenticated();
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const timer = setInterval(() => {
      dispatchRepository.sendHeartbeat().catch(() => {});
    }, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [onUnauthenticated]);

  const usingSampleData = liveRows.length === 0;
  const allRows = usingSampleData ? SAMPLE_LOAD_ROWS : liveRows;

  const filteredRows = useMemo(() => {
    return allRows.filter((r) => {
      const matchesTab =
        activeTab === "All" ||
        r.tabCategory === activeTab ||
        (activeTab === "Delivered" && r.status === "Ready to invoice");
      if (!matchesTab) return false;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        r.broker.toLowerCase().includes(q) ||
        r.from.toLowerCase().includes(q) ||
        r.to.toLowerCase().includes(q)
      );
    });
  }, [allRows, activeTab, searchQuery]);

  const kpis = useMemo(
    () => computeKpis(allRows, usingSampleData),
    [allRows, usingSampleData]
  );

  const dispatch = useCallback(
    async (intent: DispatchIntent) => {
      switch (intent.type) {
        case "REFRESH_LOADS":
          await refreshLoads();
          return;
        case "SELECT_NAV":
          setActiveNav(intent.nav);
          return;
        case "SELECT_TAB":
          setActiveTab(intent.tab);
          return;
        case "SEARCH_CHANGED":
          setSearchQuery(intent.query);
          return;
        case "CREATE_SAMPLE_LOAD": {
          setCreating(true);
          try {
            const ref = await dispatchRepository.createSampleLoad();
            await refreshLoads();
            showToast(`Created live load ${ref} in your workspace.`);
          } catch {
            showToast("Could not create sample load right now.");
          } finally {
            setCreating(false);
          }
          return;
        }
        case "OPEN_ROW_DRAWER":
          setSelectedRow(intent.row);
          if (intent.actionLabel) {
            showToast(intent.actionLabel);
          }
          return;
        case "CLOSE_ROW_DRAWER":
          setSelectedRow(null);
          return;
        case "SAVE_LOAD_STATUS": {
          if (!intent.loadId) {
            showToast(
              "Sample rows are read-only — add a live load to persist status changes."
            );
            setSelectedRow(null);
            return;
          }
          setUpdatingLoad(true);
          try {
            await dispatchRepository.updateLoadStatus(intent.loadId, intent.status);
            await refreshLoads();
            setSelectedRow(null);
            showToast(intent.nextActionLabel);
          } catch {
            showToast("Could not update load status.");
          } finally {
            setUpdatingLoad(false);
          }
          return;
        }
        case "TOGGLE_LOAD_DOC": {
          if (!intent.loadId) {
            showToast("Sample rows are read-only — add a live load to save paperwork.");
            return;
          }
          setUpdatingLoad(true);
          try {
            const fieldMap = {
              RC: "has_rate_con",
              BOL: "has_bol",
              POD: "has_pod",
            } as const;
            await dispatchRepository.updateLoadDocs(intent.loadId, {
              [fieldMap[intent.docKey]]: intent.nextValue,
            });
            const updatedRows = await refreshLoads();
            setSelectedRow((prev) =>
              prev ? updatedRows.find((r) => r.rawId === intent.loadId) ?? prev : null
            );
            showToast(
              `${intent.docKey} marked as ${intent.nextValue ? "on file" : "missing"}.`
            );
          } catch (err) {
            const detail = err instanceof Error && err.message ? err.message : "";
            showToast(
              detail
                ? `Could not update ${intent.docKey}: ${detail}`
                : `Could not update ${intent.docKey} status.`
            );
          } finally {
            setUpdatingLoad(false);
          }
          return;
        }
        case "TRIGGER_ROW_ACTION":
          showToast(intent.label);
          return;
        case "OPEN_UPLOAD_RATE_CON":
          showToast(
            "Rate confirmation PDF upload & Gemini AI extraction is open."
          );
          return;
        case "DISMISS_TOAST":
          setToastMsg(null);
          return;
        case "SIGN_OUT":
          await dispatchRepository.signOut();
          onUnauthenticated();
      }
    },
    [refreshLoads, showToast, onUnauthenticated]
  );

  const model: DispatchModel = {
    loading,
    creating,
    updatingLoad,
    usingSampleData,
    liveCount: liveRows.length,
    activeNav,
    activeTab,
    searchQuery,
    allRows,
    filteredRows,
    kpis,
    todos: computeTodoAlerts(allRows, usingSampleData),
    selectedRow,
    toastMsg,
  };

  return { model, dispatch };
}
