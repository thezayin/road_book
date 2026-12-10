"use client";

import { Check, Circle } from "lucide-react";
import { evaluatePassword } from "@/modules/auth/domain/passwordRules";

export function PasswordStrengthMeter({ password }: { password: string }) {
  const { minLength, hasUppercase, hasNumber, hasSpecial, score } =
    evaluatePassword(password);

  const label =
    score === 0
      ? "Required (0%)"
      : score === 1
      ? "Weak (25%)"
      : score === 2
      ? "Fair (50%)"
      : score === 3
      ? "Good (75%)"
      : "Strong (100%)";

  const labelColor =
    score === 4
      ? "text-emerald-700"
      : score >= 2
      ? "text-amber-700"
      : "text-slate-500";

  const barColor =
    score === 4
      ? "bg-emerald-500"
      : score === 3
      ? "bg-emerald-400"
      : score === 2
      ? "bg-amber-400"
      : "bg-red-400";

  const rules = [
    { met: minLength, text: "At least 8 characters" },
    { met: hasUppercase, text: "One uppercase letter (A–Z)" },
    { met: hasNumber, text: "One number (0–9)" },
    { met: hasSpecial, text: "One special character (!@#$...)" },
  ];

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-700">
          Password requirements ({score}/4)
        </span>
        <span className={`font-semibold ${labelColor}`}>{label}</span>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {[1, 2, 3, 4].map((step) => (
          <div
            key={step}
            className={`h-1.5 rounded-full transition-colors ${
              score >= step ? barColor : "bg-slate-200"
            }`}
          />
        ))}
      </div>

      <ul className="space-y-1.5 pt-0.5">
        {rules.map((rule) => (
          <li
            key={rule.text}
            className={`flex items-center gap-2 text-xs ${
              rule.met ? "text-emerald-700 font-medium" : "text-slate-500"
            }`}
          >
            {rule.met ? (
              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            ) : (
              <Circle className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            )}
            <span>{rule.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
