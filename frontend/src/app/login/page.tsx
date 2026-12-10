"use client";

import { Suspense, useCallback } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, ArrowRight, MailCheck } from "lucide-react";
import { AuthShell } from "@/modules/auth/presentation/components/AuthShell";
import { useLoginMvi } from "@/modules/auth/presentation/mvi/useAuthMvi";

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const reason = searchParams.get("reason");
  const goDashboard = useCallback(() => router.push("/dashboard"), [router]);
  const { model, dispatch } = useLoginMvi(reason, goDashboard);

  return (
    <AuthShell
      headline="Keep every load moving on schedule."
      subcopy="Manage live freight boards, parse rate confirmations automatically, and coordinate drivers and brokers in one calm workspace."
      highlights={[
        "Visual Kanban board from booked to delivered",
        "Instant AI extraction from rate confirmation PDFs",
        "Centralized driver, truck, and broker directory",
      ]}
      bottomLinkText="Create carrier account →"
      bottomLinkHref="/signup"
    >
      <div className="max-w-md w-full mx-auto">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Sign in
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Access your Roadbook dispatch workspace
        </p>

        {model.infoMsg && (
          <div className="mt-4 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800">
            {model.infoMsg}
          </div>
        )}

        {model.errorMsg && (
          <div className="mt-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 space-y-2">
            <p>{model.errorMsg}</p>
            {model.unverifiedEmail && (
              <button
                type="button"
                disabled={model.resending}
                onClick={() => dispatch({ type: "RESEND_VERIFICATION" })}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 hover:bg-red-800 disabled:opacity-50 text-white px-3 py-1.5 font-medium transition"
              >
                <MailCheck className="w-3.5 h-3.5" />
                {model.resending ? "Sending..." : "Resend verification email"}
              </button>
            )}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            dispatch({ type: "SUBMIT" });
          }}
          className="mt-6 space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Email address
            </label>
            <input
              type="email"
              required
              autoComplete="email"
              placeholder="dispatcher@carrier.com"
              value={model.email}
              onChange={(e) =>
                dispatch({ type: "SET_EMAIL", value: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-medium text-slate-700">
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-slate-600 hover:text-slate-900 underline underline-offset-2"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                type={model.showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                placeholder="Enter password"
                value={model.password}
                onChange={(e) =>
                  dispatch({ type: "SET_PASSWORD", value: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 bg-white pl-3.5 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => dispatch({ type: "TOGGLE_PASSWORD" })}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                aria-label="Toggle password visibility"
              >
                {model.showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={model.loading}
            className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white py-2.5 px-4 text-sm font-medium flex items-center justify-center gap-2 transition"
          >
            <span>{model.loading ? "Signing in..." : "Sign in"}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-3">
            <Link href="/calculators" className="hover:text-slate-900 underline-offset-4 hover:underline">Free Calculators</Link>
            <span>·</span>
            <Link href="/pricing" className="hover:text-slate-900 underline-offset-4 hover:underline">Pricing</Link>
          </div>
          <Link
            href="/signup"
            className="font-semibold text-slate-900 hover:underline"
          >
            Create carrier account
          </Link>
        </div>
      </div>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginFormInner />
    </Suspense>
  );
}
