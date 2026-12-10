import { apiFetch } from "@/core/api/httpClient";
import { createSupabaseClient } from "@/core/auth/supabaseClient";
import { clearLoginTimestamp } from "@/core/session/sessionPolicy";
import { ApiLoadDto } from "@/modules/dispatch/domain/loadModels";

export class DispatchRepository {
  async listLoads(): Promise<ApiLoadDto[]> {
    return apiFetch<ApiLoadDto[]>("/dispatch/loads");
  }

  async createSampleLoad(): Promise<string> {
    const ref = `RB-${Math.floor(10000 + Math.random() * 90000)}`;
    await apiFetch("/dispatch/loads", {
      method: "POST",
      body: JSON.stringify({
        reference_number: ref,
        origin_city: "Dallas",
        origin_state: "TX",
        destination_city: "Atlanta",
        destination_state: "GA",
        rate_amount: "2400.00",
        fuel_surcharge: "300.00",
      }),
    });
    return ref;
  }

  async updateLoadStatus(loadId: string, status: string): Promise<void> {
    await apiFetch(`/dispatch/loads/${loadId}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  }

  async updateLoadDocs(
    loadId: string,
    patch: { has_rate_con?: boolean; has_bol?: boolean; has_pod?: boolean }
  ): Promise<void> {
    await apiFetch(`/dispatch/loads/${loadId}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
  }

  async sendHeartbeat(): Promise<void> {
    await apiFetch("/auth/heartbeat", { method: "POST" });
  }

  async signOut(): Promise<void> {
    clearLoginTimestamp();
    const supabase = createSupabaseClient();
    await supabase.auth.signOut().catch(() => {});
  }
}

export const dispatchRepository = new DispatchRepository();
