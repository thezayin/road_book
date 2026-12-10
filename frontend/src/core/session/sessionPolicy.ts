import { createSupabaseClient } from "@/core/auth/supabaseClient";

const LOGIN_AT_KEY = "roadbook_login_at_ms";
export const SESSION_MAX_AGE_MS = 2 * 24 * 60 * 60 * 1000; // 48 hours

export function stampLoginTimestamp(timestampMs: number = Date.now()): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LOGIN_AT_KEY, String(timestampMs));
}

export function clearLoginTimestamp(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(LOGIN_AT_KEY);
}

export function getLoginTimestamp(): number | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(LOGIN_AT_KEY);
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function isSessionExpired(nowMs: number = Date.now()): boolean {
  const loginAt = getLoginTimestamp();
  if (!loginAt) return false;
  return nowMs - loginAt >= SESSION_MAX_AGE_MS;
}

export async function enforceTwoDaySession(): Promise<boolean> {
  if (typeof window === "undefined") return true;
  if (!isSessionExpired()) return true;

  clearLoginTimestamp();
  const supabase = createSupabaseClient();
  await supabase.auth.signOut().catch(() => {});
  window.location.assign( "/login?reason=session_expired");
  return false;
}
