"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { authRepository } from "@/modules/auth/data/authRepository";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [message, setMessage] = useState("Verifying link...");

  useEffect(() => {
    let active = true;

    async function run() {
      const url = new URL(window.location.href);
      const code = url.searchParams.get("code");
      const nextPath = url.searchParams.get("next");
      const type = url.searchParams.get("type");
      const isRecovery =
        type === "recovery" ||
        nextPath === "/reset-password" ||
        window.location.hash.includes("type=recovery");

      try {
        await authRepository.completeAuthCallback(code, isRecovery);
        if (!active) return;
        if (isRecovery) {
          setMessage("Redirecting to set your new password...");
          router.replace("/reset-password");
        } else {
          setMessage("Email verified. Redirecting to sign in...");
          router.replace("/login?reason=verified");
        }
      } catch {
        if (active) {
          router.replace(isRecovery ? "/reset-password" : "/login?reason=verified");
        }
      }
    }

    run();
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <main className="min-h-screen bg-[#eef2f0] flex items-center justify-center p-6">
      <div className="rounded-2xl bg-white border border-slate-200 px-6 py-5 text-sm text-slate-700 shadow-sm">
        {message}
      </div>
    </main>
  );
}
