import { createSupabaseClient } from "@/core/auth/supabaseClient";
import { apiFetch } from "@/core/api/httpClient";
import {
  stampLoginTimestamp,
  clearLoginTimestamp,
} from "@/core/session/sessionPolicy";

export type SignUpOutcome =
  | { status: "verification_sent" }
  | { status: "exists_unverified" }
  | { status: "exists_verified" };

export class AuthRepository {
  async signIn(email: string, password: string): Promise<void> {
    const supabase = createSupabaseClient();
    const cleanEmail = email.trim().toLowerCase();

    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error) {
      if (error.message.toLowerCase().includes("email not confirmed")) {
        throw Object.assign(
          new Error(
            "Your email is not verified yet. Please check your inbox and verify before signing in."
          ),
          { code: "EMAIL_UNVERIFIED", email: cleanEmail }
        );
      }
      throw error;
    }

    if (!data.user?.email_confirmed_at) {
      await supabase.auth.signOut().catch(() => {});
      throw Object.assign(
        new Error(
          "Email verification is required before entering Roadbook. Check your inbox or resend the link."
        ),
        { code: "EMAIL_UNVERIFIED", email: cleanEmail }
      );
    }

    stampLoginTimestamp(Date.now());
    await apiFetch("/auth/sync", {
      method: "POST",
      body: JSON.stringify({
        full_name:
          (data.user.user_metadata?.full_name as string | undefined) ||
          cleanEmail.split("@")[0],
        company_name:
          (data.user.user_metadata?.company_name as string | undefined) ||
          "Roadbook Fleet",
      }),
    });
  }

  async signUp(params: {
    fullName: string;
    companyName: string;
    email: string;
    password: string;
    redirectOrigin: string;
  }): Promise<SignUpOutcome> {
    const supabase = createSupabaseClient();
    const cleanEmail = params.email.trim().toLowerCase();

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password: params.password,
      options: {
        emailRedirectTo: `${params.redirectOrigin}/auth/callback`,
        data: {
          full_name: params.fullName.trim(),
          company_name: params.companyName.trim(),
        },
      },
    });

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("already registered") || msg.includes("already exists")) {
        return { status: "exists_verified" };
      }
      if (error.status === 504 || msg.includes("504") || msg.includes("timeout")) {
        return { status: "exists_unverified" };
      }
      throw error;
    }

    const identitiesCount = data.user?.identities?.length ?? 0;
    if (data.user && identitiesCount === 0) {
      return data.user.email_confirmed_at
        ? { status: "exists_verified" }
        : { status: "exists_unverified" };
    }

    await supabase.auth.signOut().catch(() => {});
    return { status: "verification_sent" };
  }

  async resendVerification(email: string, redirectOrigin: string): Promise<void> {
    const supabase = createSupabaseClient();
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: email.trim().toLowerCase(),
      options: {
        emailRedirectTo: `${redirectOrigin}/auth/callback`,
      },
    });
    if (error) throw error;
  }

  async sendPasswordReset(email: string, redirectOrigin: string): Promise<void> {
    const supabase = createSupabaseClient();
    const { error } = await supabase.auth.resetPasswordForEmail(
      email.trim().toLowerCase(),
      {
        redirectTo: `${redirectOrigin}/auth/callback?next=/reset-password`,
      }
    );
    if (error) throw error;
  }

  async updatePassword(newPassword: string): Promise<void> {
    const supabase = createSupabaseClient();
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
    clearLoginTimestamp();
    await supabase.auth.signOut().catch(() => {});
  }

  async completeAuthCallback(code: string | null, isRecovery: boolean): Promise<void> {
    const supabase = createSupabaseClient();
    if (code) {
      await supabase.auth.exchangeCodeForSession(code);
    }
    if (!isRecovery) {
      await supabase.auth.signOut().catch(() => {});
    }
  }
}

export const authRepository = new AuthRepository();
