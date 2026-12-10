"use client";

import Link from "next/link";
import { ArrowLeft, Send, RotateCcw } from "lucide-react";
import { AuthShell } from "@/modules/auth/presentation/components/AuthShell";
import { useForgotPasswordMvi } from "@/modules/auth/presentation/mvi/useAuthMvi";

export default function ForgotPasswordPage() {
  const { model, dispatch } = useForgotPasswordMvi();

  return (
    <AuthShell
      badge="ACCOUNT RECOVERY"
      headline="Get back to your dispatch board quickly."
      subcopy="Enter the email address registered with your Roadbook fleet workspace and we will send you a secure reset link."
      highlights={[
        "One-click password reset link delivered to your inbox",
        "Set a new strong password for your carrier account",
        "Resume managing loads and drivers without losing data",
      ]}
      bottomLinkText="← Back to sign in"
      bottomLinkHref="/login"
    >
      <div className="max-w-md w-full mx-auto">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Reset password
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Enter your registered email address to receive a reset link
        </p>

        {model.sent ? (
          <div className="relative mt-6 overflow-hidden rounded-3xl border border-white/90 bg-white/45 backdrop-blur-2xl backdrop-saturate-150 p-6 space-y-3.5 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.12),inset_0_1px_1px_rgba(255,255,255,0.95),inset_0_-1px_1px_rgba(15,23,42,0.04)] ring-1 ring-slate-900/[0.06]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-10 -left-10 h-32 w-32 rounded-full bg-emerald-300/25 blur-2xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-10 -right-10 h-32 w-32 rounded-full bg-sky-300/20 blur-2xl"
            />
            <p className="relative text-sm font-semibold text-slate-900">
              Check your inbox
            </p>
            <p className="relative text-xs text-slate-600 leading-relaxed">
              If an account is registered for{" "}
              <span className="font-semibold text-slate-900">
                {model.email.trim().toLowerCase()}
              </span>
              , a password reset link has been sent. Check your spam folder if
              it does not appear within a minute.
            </p>
            <div className="relative pt-1 flex flex-wrap items-center gap-2.5">
              <Link
                href="/login"
                onClick={() => dispatch({ type: "RESET_STATE" })}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/60 hover:bg-white/85 backdrop-blur-xl border border-white/90 px-4 py-1.5 text-xs font-semibold text-slate-900 shadow-[0_4px_14px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,1)] ring-1 ring-slate-900/[0.05] transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Return to sign in
              </Link>
              <button
                type="button"
                onClick={() => dispatch({ type: "RESET_STATE" })}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/40 hover:bg-white/75 backdrop-blur-xl border border-white/80 px-3.5 py-1.5 text-xs font-medium text-slate-700 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Try another email
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              dispatch({ type: "SUBMIT" });
            }}
            className="mt-6 space-y-4"
          >
            {model.errorMsg && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
                {model.errorMsg}
              </div>
            )}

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

            <button
              type="submit"
              disabled={model.loading}
              className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white py-2.5 px-4 text-sm font-medium flex items-center justify-center gap-2 transition"
            >
              <Send className="w-4 h-4" />
              <span>{model.loading ? "Sending link..." : "Send reset link"}</span>
            </button>

            <div className="pt-2 text-center">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Return to sign in
              </Link>
            </div>
          </form>
        )}
      </div>
    </AuthShell>
  );
}
