"use client";

import Link from "next/link";
import { Eye, EyeOff, ArrowRight, MailCheck, KeyRound } from "lucide-react";
import { AuthShell } from "@/modules/auth/presentation/components/AuthShell";
import { PasswordStrengthMeter } from "@/modules/auth/presentation/components/PasswordStrengthMeter";
import { useSignUpMvi } from "@/modules/auth/presentation/mvi/useAuthMvi";

export default function SignUpPage() {
  const { model, passwordCheck, passwordsMatch, dispatch } = useSignUpMvi();

  const glassCardClass =
    "rounded-3xl border border-white/90 bg-white/45 backdrop-blur-2xl backdrop-saturate-150 p-6 space-y-4 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.12),inset_0_1px_1px_rgba(255,255,255,0.95),inset_0_-1px_1px_rgba(15,23,42,0.04)] ring-1 ring-slate-900/[0.06]";

  return (
    <AuthShell
      badge="CARRIER ONBOARDING"
      headline="Run your dispatch operations without the chaos."
      subcopy="Roadbook replaces scattered spreadsheets and emails with one clean hub for loads, drivers, brokers, and rate confirmations."
      highlights={[
        "Track every active load across customizable dispatch stages",
        "Auto-fill load details directly from rate confirmation PDFs",
        "Keep drivers, equipment, and broker contacts organized",
      ]}
      bottomLinkText="Sign in →"
      bottomLinkHref="/login"
    >
      <div className="max-w-md w-full mx-auto">
        {model.accountState === "verification_sent" && (
          <div className={glassCardClass}>
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-emerald-100 text-emerald-700">
              <MailCheck className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">
              Verify your email to continue
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              We sent a verification link to{" "}
              <span className="font-semibold text-slate-900">
                {model.targetEmail}
              </span>
              . Click the link in your inbox (or spam folder), then sign in to
              access your dashboard.
            </p>
            {model.infoMsg && (
              <p className="text-xs font-medium text-emerald-800">
                {model.infoMsg}
              </p>
            )}
            {model.errorMsg && (
              <p className="text-xs font-medium text-red-700">
                {model.errorMsg}
              </p>
            )}
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={model.resending}
                onClick={() => dispatch({ type: "RESEND_VERIFICATION" })}
                className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-slate-800 transition"
              >
                {model.resending
                  ? "Resending..."
                  : "Resend verification email"}
              </button>
              <Link
                href="/login"
                className="rounded-xl bg-slate-900 hover:bg-slate-800 px-4 py-2 text-xs font-semibold text-white transition"
              >
                Go to Sign in
              </Link>
            </div>
          </div>
        )}

        {model.accountState === "exists_unverified" && (
          <div className={glassCardClass}>
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-amber-100 text-amber-800">
              <MailCheck className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">
              Account exists — verification pending
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              An account for{" "}
              <span className="font-semibold text-slate-900">
                {model.targetEmail}
              </span>{" "}
              already exists, but the email hasn&apos;t been verified yet. Check
              your inbox and verify it before signing in.
            </p>
            {model.infoMsg && (
              <p className="text-xs font-medium text-emerald-800">
                {model.infoMsg}
              </p>
            )}
            {model.errorMsg && (
              <p className="text-xs font-medium text-red-700">
                {model.errorMsg}
              </p>
            )}
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={model.resending}
                onClick={() => dispatch({ type: "RESEND_VERIFICATION" })}
                className="rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white transition"
              >
                {model.resending ? "Sending..." : "Resend verification email"}
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: "RESET_STATE" })}
                className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 transition"
              >
                Use another email
              </button>
            </div>
          </div>
        )}

        {model.accountState === "exists_verified" && (
          <div className={glassCardClass}>
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-slate-200 text-slate-800">
              <KeyRound className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">
              This email is already registered
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              An account with{" "}
              <span className="font-semibold text-slate-900">
                {model.targetEmail}
              </span>{" "}
              already exists. Sign in with your password or reset it if you
              don&apos;t remember it.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <Link
                href="/login"
                className="rounded-xl bg-slate-900 hover:bg-slate-800 px-4 py-2 text-xs font-semibold text-white transition"
              >
                Sign in instead
              </Link>
              <Link
                href="/forgot-password"
                className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 transition"
              >
                Reset password
              </Link>
              <button
                type="button"
                onClick={() => dispatch({ type: "RESET_STATE" })}
                className="text-xs text-slate-500 hover:text-slate-800 underline"
              >
                Try another email
              </button>
            </div>
          </div>
        )}

        {model.accountState === "idle" && (
          <>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Create account
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Set up your Roadbook carrier or dispatch account
            </p>

            {model.errorMsg && (
              <div className="mt-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
                {model.errorMsg}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                dispatch({ type: "SUBMIT" });
              }}
              className="mt-6 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Your name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Alex Morgan"
                    value={model.fullName}
                    onChange={(e) =>
                      dispatch({
                        type: "SET_FIELD",
                        field: "fullName",
                        value: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Carrier / Company
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Northside Freight"
                    value={model.companyName}
                    onChange={(e) =>
                      dispatch({
                        type: "SET_FIELD",
                        field: "companyName",
                        value: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Email address
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="name@carrier.com"
                  value={model.email}
                  onChange={(e) =>
                    dispatch({
                      type: "SET_FIELD",
                      field: "email",
                      value: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Set password
                  </label>
                  <div className="relative">
                    <input
                      type={model.showPassword ? "text" : "password"}
                      required
                      autoComplete="new-password"
                      placeholder="Create strong password"
                      value={model.password}
                      onChange={(e) =>
                        dispatch({
                          type: "SET_FIELD",
                          field: "password",
                          value: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white pl-3.5 pr-9 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => dispatch({ type: "TOGGLE_PASSWORD" })}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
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

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Confirm password
                  </label>
                  <div className="relative">
                    <input
                      type={model.showConfirmPassword ? "text" : "password"}
                      required
                      autoComplete="new-password"
                      placeholder="Re-enter password"
                      value={model.confirmPassword}
                      onChange={(e) =>
                        dispatch({
                          type: "SET_FIELD",
                          field: "confirmPassword",
                          value: e.target.value,
                        })
                      }
                      className={`w-full rounded-xl border bg-white pl-3.5 pr-9 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none ${
                        model.confirmPassword.length > 0 && !passwordsMatch
                          ? "border-red-400 focus:border-red-600"
                          : "border-slate-300 focus:border-slate-900"
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        dispatch({ type: "TOGGLE_CONFIRM_PASSWORD" })
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      aria-label="Toggle confirm password visibility"
                    >
                      {model.showConfirmPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <PasswordStrengthMeter password={model.password} />

              {model.confirmPassword.length > 0 && !passwordsMatch && (
                <p className="text-xs text-red-600">
                  Confirmation password does not match.
                </p>
              )}

              <button
                type="submit"
                disabled={
                  model.loading || !passwordCheck.isStrong || !passwordsMatch
                }
                className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-white py-2.5 px-4 text-sm font-medium flex items-center justify-center gap-2 transition"
              >
                <span>
                  {model.loading ? "Checking & creating..." : "Create account"}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Already have an account?</span>
              <Link
                href="/login"
                className="font-semibold text-slate-900 hover:underline"
              >
                Sign in
              </Link>
            </div>
          </>
        )}
      </div>
    </AuthShell>
  );
}
