import { createSupabaseClient } from "@/core/auth/supabaseClient";
import { enforceTwoDaySession } from "@/core/session/sessionPolicy";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000/api/v1";

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const ok = await enforceTwoDaySession();
  if (!ok) {
    throw new Error("Your 2-day session expired. Please sign in again.");
  }

  const supabase = createSupabaseClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const token = session?.access_token;

  const headers = new Headers(options.headers || {});
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (
    !headers.has("Content-Type") &&
    options.body &&
    !(options.body instanceof FormData)
  ) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(
      errBody?.error?.message || errBody?.detail || `HTTP ${res.status}`
    );
  }
  return res.json() as Promise<T>;
}
