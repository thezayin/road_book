"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseClient } from "@/core/auth/supabaseClient";
import { clearLoginTimestamp, isSessionExpired } from "@/core/session/sessionPolicy";

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    async function checkAuth() {
      const supabase = createSupabaseClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.user?.email_confirmed_at) {
        router.replace("/login");
        return;
      }

      if (isSessionExpired()) {
        clearLoginTimestamp();
        await supabase.auth.signOut().catch(() => {});
        router.replace("/login?reason=session_expired");
        return;
      }

      router.replace("/dashboard");
    }

    checkAuth();
  }, [router]);

  return null;
}
