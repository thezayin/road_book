"use client";

import { useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, ArrowRight } from "lucide-react";
import { AuthShell } from "@/modules/auth/presentation/components/AuthShell";
import { PasswordStrengthMeter } from "@/modules/auth/presentation/components/PasswordStrengthMeter";
import { useResetPasswordMvi } from "@/modules/auth/presentation/mvi/useAuthMvi";

export default function ResetPasswordPage() {
  const router = useRouter();
  const onSuccess = useCallback(
    () => router.replace("/login?reason=password_updated"),
    [router]
  );
  const { model, passwordCheck, passwordsMatch, dispatch } =
    useResetPasswordMvi(onSuccess);

  return (
    <AuthShell
      badge="PASSWORD UPDATE"
      headline="Secure your Roadbook dispatch account."
      subcopy="Choose a strong new password to protect your fleet loads, driver records, and rate confirmations."
      highlights={[
        "Minimum 8 characters with uppercase, number, and symbol",
        "Immediate access back to your active dispatch board",
        "All fleet data and documents remain intact",
      ]}
      bottomLinkText="← Back to sign in"
      bottomLinkHref="/login"
    >
      <div className="max-w-md w-full mx-auto">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Set new password
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Create a strong password for your Roadbook account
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
                New password
              </label>
              <div className="relative">
                <input
                  type={model.showPassword ? "text" : "password"}
                  required
                  autoComplete="new-password"
                  placeholder="Create strong password"
                  value={model.password}
                  onChange={(e) =>
                    dispatch({ type: "SET_PASSWORD", value: e.target.value })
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
                      type: "SET_CONFIRM_PASSWORD",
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
                  onClick={() => dispatch({ type: "TOGGLE_CONFIRM_PASSWORD" })}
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
              {model.loading ? "Updating password..." : "Update password"}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <div className="pt-2 text-center">
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-slate-600 hover:text-slate-900 underline"
            >
              Need a new reset link?
            </Link>
          </div>
        </form>
      </div>
    </AuthShell>
  );
}
