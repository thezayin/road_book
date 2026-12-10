"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Download,
  FileCheck2,
  Save,
  ShieldAlert,
  Sliders,
  Trash2,
} from "lucide-react";
import { apiFetch } from "@/core/api/httpClient";
import { UiLoadRow } from "@/modules/dispatch/domain/loadModels";

export interface WorkspaceTenantProfile {
  id: string;
  name: string;
  slug: string;
  mc_number: string | null;
  dot_number: string | null;
  default_split_percent: number;
  default_deduction_usd: number;
  payment_terms_days: number;
  status: string;
}

export interface WorkspaceUserProfile {
  id: string;
  email: string;
  full_name: string;
  tenant_role: string;
  platform_role: string;
  tenant: WorkspaceTenantProfile;
}

interface WorkspaceSettingsViewProps {
  rows: UiLoadRow[];
  liveCount: number;
  profile: WorkspaceUserProfile | null;
  onProfileUpdated: (updated: WorkspaceUserProfile) => void;
  onBackToLoads: () => void;
  onNotify: (msg: string) => void;
  onAccountDeleted: () => void;
}

export function WorkspaceSettingsView({
  rows,
  liveCount,
  profile,
  onProfileUpdated,
  onBackToLoads,
  onNotify,
  onAccountDeleted,
}: WorkspaceSettingsViewProps) {
  const [companyName, setCompanyName] = useState(profile?.tenant.name ?? "");
  const [mcNumber, setMcNumber] = useState(profile?.tenant.mc_number ?? "");
  const [dotNumber, setDotNumber] = useState(profile?.tenant.dot_number ?? "");
  const [splitPercent, setSplitPercent] = useState<number>(
    profile?.tenant.default_split_percent ?? 80
  );
  const [deductionUsd, setDeductionUsd] = useState<number>(
    profile?.tenant.default_deduction_usd ?? 25
  );
  const [paymentTermsDays, setPaymentTermsDays] = useState<number>(
    profile?.tenant.payment_terms_days ?? 30
  );

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [openingPortal, setOpeningPortal] = useState(false);
  const [teamRoster, setTeamRoster] = useState<{
    plan_tier: string;
    seat_limit: number;
    active_seats: number;
    members: Array<{
      id: string;
      email: string;
      full_name: string;
      tenant_role: string;
      status: string;
      last_seen_at: string | null;
    }>;
  } | null>(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"dispatcher" | "driver" | "admin">("dispatcher");
  const [invitingMember, setInvitingMember] = useState(false);
  const [inviteFeedback, setInviteFeedback] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);

  const [subscription, setSubscription] = useState<{
    plan_tier: string;
    subscription_status: string;
    loads_used_this_month: number;
    monthly_load_limit: number | null;
  } | null>(null);

  const [confirmStepArmed, setConfirmStepArmed] = useState(false);
  const [confirmPhrase, setConfirmPhrase] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [hydratedTenantId, setHydratedTenantId] = useState<string | null>(null);
  if (profile && profile.tenant.id !== hydratedTenantId) {
    setHydratedTenantId(profile.tenant.id);
    setCompanyName(profile.tenant.name);
    setMcNumber(profile.tenant.mc_number ?? "");
    setDotNumber(profile.tenant.dot_number ?? "");
    setSplitPercent(profile.tenant.default_split_percent);
    setDeductionUsd(profile.tenant.default_deduction_usd);
    setPaymentTermsDays(profile.tenant.payment_terms_days);
  }

  useEffect(() => {
    let active = true;
    apiFetch<{
      plan_tier: string;
      subscription_status: string;
      loads_used_this_month: number;
      monthly_load_limit: number | null;
    }>("/billing/subscription")
      .then((res) => {
        if (active) setSubscription(res);
      })
      .catch(() => {
        // Fallback to local count if billing endpoint is unreachable
      });
    apiFetch<{
      plan_tier: string;
      seat_limit: number;
      active_seats: number;
      members: Array<{
        id: string;
        email: string;
        full_name: string;
        tenant_role: string;
        status: string;
        last_seen_at: string | null;
      }>;
    }>("/auth/team")
      .then((res) => {
        if (active) setTeamRoster(res);
      })
      .catch(() => {
        // Ignore if team endpoint is unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  const canEditWorkspace =
    !profile ||
    profile.tenant_role === "owner" ||
    profile.tenant_role === "admin";

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!companyName.trim()) {
      setSaveError("Carrier or company name is required.");
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const updated = await apiFetch<WorkspaceUserProfile>("/auth/workspace", {
        method: "PATCH",
        body: JSON.stringify({
          name: companyName.trim(),
          mc_number: mcNumber.trim() || null,
          dot_number: dotNumber.trim() || null,
          default_split_percent: Math.min(100, Math.max(0, Number(splitPercent) || 0)),
          default_deduction_usd: Math.max(0, Number(deductionUsd) || 0),
          payment_terms_days: Math.min(365, Math.max(0, Number(paymentTermsDays) || 0)),
        }),
      });
      onProfileUpdated(updated);
      onNotify("Carrier workspace settings saved.");
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Could not save workspace settings."
      );
    } finally {
      setSaving(false);
    }
  }


  async function handleManagePlan() {
    setOpeningPortal(true);
    try {
      const res = await apiFetch<{ portal_url: string | null }>("/billing/portal", {
        method: "POST",
      });
      if (res.portal_url) {
        window.location.href = res.portal_url;
        return;
      }
    } catch {
      // Fallback to /pricing when workspace has no Stripe customer yet
    } finally {
      setOpeningPortal(false);
    }
    window.location.href = "/pricing";
  }


  async function handleInviteMember(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteEmail.trim()) {
      setInviteFeedback({ kind: "err", text: "Enter an email address to invite." });
      return;
    }
    setInvitingMember(true);
    setInviteFeedback(null);
    try {
      await apiFetch("/auth/invite", {
        method: "POST",
        body: JSON.stringify({
          email: inviteEmail.trim(),
          role: inviteRole,
        }),
      });
      setInviteFeedback({
        kind: "ok",
        text: `Invitation sent to ${inviteEmail.trim()} as ${inviteRole}.`,
      });
      setInviteEmail("");
      const refreshed = await apiFetch<{
        plan_tier: string;
        seat_limit: number;
        active_seats: number;
        members: Array<{
          id: string;
          email: string;
          full_name: string;
          tenant_role: string;
          status: string;
          last_seen_at: string | null;
        }>;
      }>("/auth/team");
      setTeamRoster(refreshed);
    } catch (err) {
      setInviteFeedback({
        kind: "err",
        text: err instanceof Error ? err.message : "Could not send team invite.",
      });
    } finally {
      setInvitingMember(false);
    }
  }

  async function handleExportJson() {
    setExporting(true);
    try {
      const serverExport = await apiFetch<Record<string, unknown>>("/auth/export-data");
      const payload = {
        ...serverExport,
        loads_count: rows.length,
        loads: rows,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `roadbook-gdpr-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onNotify("Exported complete workspace and GDPR profile archive as JSON.");
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : "Could not export workspace data."
      );
    } finally {
      setExporting(false);
    }
  }

  async function handleConfirmDelete() {
    if (confirmPhrase.trim() !== "DELETE") {
      setDeleteError('Type "DELETE" to confirm permanent account removal.');
      return;
    }
    setDeleting(true);
    setDeleteError(null);
    try {
      await apiFetch<{ status: string }>("/auth/account", {
        method: "DELETE",
      });
      onAccountDeleted();
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : "Could not complete account deletion."
      );
      setDeleting(false);
    }
  }

  const planTier = subscription?.plan_tier ?? "free";
  const planLabel = planTier.charAt(0).toUpperCase() + planTier.slice(1);
  const monthlyLimit = subscription ? subscription.monthly_load_limit : 5;
  const loadsUsed = subscription ? subscription.loads_used_this_month : liveCount;
  const usagePct =
    monthlyLimit && monthlyLimit > 0
      ? Math.min(100, Math.round((loadsUsed / monthlyLimit) * 100))
      : 0;

  return (
    <div className="space-y-6">
      <form onSubmit={handleSaveSettings} className="space-y-6">
        <div className="rounded-3xl border border-white/90 bg-white/80 backdrop-blur-xl p-6 shadow-[0_16px_40px_-14px_rgba(15,23,42,0.08)] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center shrink-0">
                <Building2 className="w-4 h-4 text-indigo-700" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Carrier &amp; Authority Profile
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Operating authority details used across invoices, rate-confirmation matching, and settlement statements.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onBackToLoads}
              className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 px-3.5 py-2 text-xs font-semibold transition cursor-pointer"
            >
              Back to Loads
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="carrier-name"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Carrier / Company Name
              </label>
              <input
                id="carrier-name"
                type="text"
                disabled={!canEditWorkspace || saving}
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Roadbook Logistics LLC"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="mc-number"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                MC Number
              </label>
              <input
                id="mc-number"
                type="text"
                disabled={!canEditWorkspace || saving}
                value={mcNumber}
                onChange={(e) => setMcNumber(e.target.value)}
                placeholder="MC-123456"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono text-slate-900 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="dot-number"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                USDOT Number
              </label>
              <input
                id="dot-number"
                type="text"
                disabled={!canEditWorkspace || saving}
                value={dotNumber}
                onChange={(e) => setDotNumber(e.target.value)}
                placeholder="3948102"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono text-slate-900 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
              />
            </div>
          </div>

          {profile && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-2xl bg-slate-50/90 border border-slate-200/80 px-4 py-3 text-xs">
              <div>
                <span className="text-slate-500 block">Signed-in User</span>
                <span className="font-semibold text-slate-900">{profile.email}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Workspace Role</span>
                <span className="font-semibold uppercase text-slate-900">
                  {profile.tenant_role}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Tenant Slug</span>
                <span className="font-mono text-slate-800">{profile.tenant.slug}</span>
              </div>
            </div>
          )}
        </div>

        <div className="rounded-3xl border border-white/90 bg-white/80 backdrop-blur-xl p-6 shadow-[0_16px_40px_-14px_rgba(15,23,42,0.08)] space-y-5">
          <div className="flex items-start gap-3">
            <div className="h-9 w-9 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center shrink-0">
              <Sliders className="w-4 h-4 text-emerald-700" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Settlement &amp; Billing Defaults
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Default payout split, per-load deduction, and broker payment terms applied across Settlements and Invoices.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="default-split"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Default Carrier / Driver Split (%)
              </label>
              <input
                id="default-split"
                type="number"
                min={0}
                max={100}
                disabled={!canEditWorkspace || saving}
                value={splitPercent}
                onChange={(e) => setSplitPercent(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="default-deduction"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Default Deduction per Load ($)
              </label>
              <input
                id="default-deduction"
                type="number"
                min={0}
                max={10000}
                disabled={!canEditWorkspace || saving}
                value={deductionUsd}
                onChange={(e) => setDeductionUsd(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="payment-terms"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Default Invoice Payment Terms (Days)
              </label>
              <input
                id="payment-terms"
                type="number"
                min={0}
                max={365}
                disabled={!canEditWorkspace || saving}
                value={paymentTermsDays}
                onChange={(e) => setPaymentTermsDays(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
              />
            </div>
          </div>

          {saveError && (
            <p className="text-xs font-medium text-red-700">{saveError}</p>
          )}

          {canEditWorkspace && (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white px-5 py-2.5 text-xs font-semibold shadow-sm transition cursor-pointer"
              >
                <Save className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                <span>{saving ? "Saving settings..." : "Save workspace settings"}</span>
              </button>
            </div>
          )}
        </div>
      </form>

      <div className="rounded-3xl border border-white/90 bg-white/80 backdrop-blur-xl p-6 shadow-[0_16px_40px_-14px_rgba(15,23,42,0.08)] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 flex-1 min-w-[240px]">
            <div className="inline-flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                Plan, Security &amp; Data Portability
              </h3>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-900 px-2.5 py-0.5 text-[11px] font-semibold">
                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                {planLabel} plan ·{" "}
                {monthlyLimit
                  ? `${loadsUsed} of ${monthlyLimit} loads used this month`
                  : `${loadsUsed} loads this month (Unlimited)`}
              </span>
            </div>

            {monthlyLimit && (
              <div className="max-w-md space-y-1">
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      loadsUsed >= monthlyLimit ? "bg-amber-500" : "bg-emerald-500"
                    }`}
                    style={{ width: `${usagePct}%` }}
                  />
                </div>
              </div>
            )}

            <p className="text-xs text-slate-600 leading-relaxed">
              Multi-tenant row isolation, 48-hour session enforcement, Cloudflare R2 document storage, and Brevo SMTP delivery are active.
            </p>
          </div>

          {planTier === "free" ? (
            <Link
              href="/pricing"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 text-xs font-semibold shadow-xs transition shrink-0"
            >
              <span>Upgrade plan</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            </Link>
          ) : (
            <button
              type="button"
              disabled={openingPortal}
              onClick={handleManagePlan}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white px-4 py-2 text-xs font-semibold shadow-xs transition shrink-0 cursor-pointer"
            >
              <span>{openingPortal ? "Opening portal..." : "Manage plan"}</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="pt-4 border-t border-slate-200/80 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Team Members &amp; Invitations
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                {teamRoster
                  ? `${teamRoster.active_seats} of ${teamRoster.seat_limit} seat(s) active on ${teamRoster.plan_tier} plan`
                  : "Manage workspace roles and invite dispatchers or drivers."}
              </p>
            </div>
          </div>

          {teamRoster && teamRoster.members.length > 0 && (
            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-white/70">
              {teamRoster.members.map((m) => (
                <div
                  key={m.id}
                  className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-semibold text-slate-900">{m.full_name}</span>
                    <span className="text-slate-500 ml-2">{m.email}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-slate-700">
                      {m.tenant_role}
                    </span>
                    <span className="text-[11px] font-medium text-emerald-700 capitalize">
                      {m.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {canEditWorkspace && (
            <form onSubmit={handleInviteMember} className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="teammate@company.com"
                aria-label="Invite member email"
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
              />
              <select
                value={inviteRole}
                onChange={(e) =>
                  setInviteRole(e.target.value as "dispatcher" | "driver" | "admin")
                }
                aria-label="Invite member role"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-slate-900 focus:outline-none"
              >
                <option value="dispatcher">Dispatcher</option>
                <option value="driver">Driver</option>
                <option value="admin">Admin</option>
              </select>
              <button
                type="submit"
                disabled={invitingMember}
                className="h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer shrink-0"
              >
                {invitingMember ? "Sending invite..." : "Send invite"}
              </button>
            </form>
          )}

          {inviteFeedback && (
            <p
              className={`text-xs font-medium ${
                inviteFeedback.kind === "ok" ? "text-emerald-700" : "text-rose-700"
              }`}
            >
              {inviteFeedback.text}
            </p>
          )}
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
            disabled={exporting}
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-slate-900 transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
            <span>{exporting ? "Exporting..." : "Export full workspace data (JSON)"}</span>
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
              Permanently anonymizes your user record and revokes workspace access via{" "}
              <code className="font-mono">DELETE /api/v1/auth/account</code>. This action cannot be undone.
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
