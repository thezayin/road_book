"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, ShieldAlert, FileCheck2, Trash2 } from "lucide-react";
import { UiLoadRow } from "@/modules/dispatch/domain/loadModels";

interface WorkspaceSettingsViewProps {
  rows: UiLoadRow[];
  onBackToLoads: () => void;
  onNotify: (msg: string) => void;
  onAccountDeleted: () => void;
}

export function WorkspaceSettingsView({
  rows,
  onBackToLoads,
  onNotify,
  onAccountDeleted,
}: WorkspaceSettingsViewProps) {
  const [confirmStepArmed, setConfirmStepArmed] = useState(false);
  const [confirmPhrase, setConfirmPhrase] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  function handleExportJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      workspace: "roadbook-fleet-os",
      loadsCount: rows.length,
      loads: rows,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `roadbook-export-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotify(`Exported ${rows.length} load records as JSON.`);
  }

  async function handleConfirmDelete() {
    if (confirmPhrase.trim() !== "DELETE") {
      setDeleteError('Type "DELETE" to confirm permanent account removal.');
      return;
    }
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch("/api/v1/auth/account", {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setDeleteError(
          typeof data?.detail === "string"
            ? data.detail
            : `Account deletion returned status ${res.status}.`
        );
        setDeleting(false);
        return;
      }
      onAccountDeleted();
    } catch {
      setDeleteError("Network error while requesting account deletion.");
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-white/90 bg-white/80 backdrop-blur-xl p-6 shadow-[0_16px_40px_-14px_rgba(15,23,42,0.08)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Carrier Workspace Settings
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed mt-1">
              Multi-tenant isolation, 48-hour session enforcement, Cloudflare
              R2 rate-confirmation storage, and Brevo SMTP delivery are active
              on your workspace.
            </p>
          </div>
          <button
            type="button"
            onClick={onBackToLoads}
            className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 text-xs font-semibold transition cursor-pointer"
          >
            Back to Loads
          </button>
        </div>

        <div className="pt-2 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4 text-xs font-semibold text-emerald-800">
            <Link href="/privacy" className="inline-flex items-center gap-1.5 hover:underline">
              <FileCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Privacy Policy</span>
            </Link>
            <Link href="/terms" className="inline-flex items-center gap-1.5 hover:underline">
              <FileCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Terms of Service</span>
            </Link>
          </div>

          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-900 transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
            <span>Export data (JSON)</span>
          </button>
        </div>
      </div>

      <div className="rounded-3xl border border-red-200/90 bg-white/85 backdrop-blur-xl p-6 shadow-xs space-y-4">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900">
              Delete Account (GDPR Erasure)
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Permanently removes your user account and associated workspace
              access via <code className="font-mono">DELETE /api/v1/auth/account</code>.
              This action cannot be undone.
            </p>
          </div>
        </div>

        {!confirmStepArmed ? (
          <div>
            <button
              type="button"
              onClick={() => {
                setConfirmStepArmed(true);
                setDeleteError(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-red-50 hover:bg-red-100 px-4 py-2 text-xs font-semibold text-red-800 transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Request account deletion</span>
            </button>
          </div>
        ) : (
          <div className="rounded-2xl border border-red-200 bg-red-50/70 p-4 space-y-3">
            <p className="text-xs font-semibold text-red-900">
              Step 2 confirmation: type <span className="font-mono">DELETE</span> below to execute permanent account deletion.
            </p>
            <input
              type="text"
              value={confirmPhrase}
              onChange={(e) => setConfirmPhrase(e.target.value)}
              placeholder="Type DELETE to confirm"
              aria-label="Type DELETE to confirm account deletion"
              className="w-full max-w-xs rounded-xl border border-red-300 bg-white px-3 py-2 text-xs font-mono text-slate-900"
            />
            {deleteError && (
              <p className="text-xs font-medium text-red-700">{deleteError}</p>
            )}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-700 hover:bg-red-800 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{deleting ? "Deleting..." : "Permanently delete account"}</span>
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => {
                  setConfirmStepArmed(false);
                  setConfirmPhrase("");
                  setDeleteError(null);
                }}
                className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
