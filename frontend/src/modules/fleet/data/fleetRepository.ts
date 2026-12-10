import { apiFetch } from "@/core/api/httpClient";
import {
  BrokerDto,
  DriverDto,
  NewBrokerInput,
  NewDriverInput,
  UpdateBrokerInput,
  UpdateDriverInput,
} from "@/modules/fleet/domain/fleetModels";

export class FleetRepository {
  async listDrivers(): Promise<DriverDto[]> {
    return apiFetch<DriverDto[]>("/dispatch/drivers");
  }

  async createDriver(input: NewDriverInput): Promise<DriverDto> {
    return apiFetch<DriverDto>("/dispatch/drivers", {
      method: "POST",
      body: JSON.stringify({
        full_name: input.full_name.trim(),
        phone: input.phone.trim() || null,
        truck_number: input.truck_number.trim() || null,
        trailer_number: input.trailer_number.trim() || null,
        equipment_type: input.equipment_type.trim() || "dry_van",
        status: "available",
      }),
    });
  }

  async updateDriver(id: string, input: UpdateDriverInput): Promise<DriverDto> {
    return apiFetch<DriverDto>(`/dispatch/drivers/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({
        full_name: input.full_name.trim(),
        phone: input.phone.trim() || null,
        truck_number: input.truck_number.trim() || null,
        trailer_number: input.trailer_number.trim() || null,
        equipment_type: input.equipment_type.trim() || "dry_van",
        status: input.status.trim() || "available",
      }),
    });
  }

  async deleteDriver(id: string): Promise<void> {
    await apiFetch<void>(`/dispatch/drivers/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  }

  async listBrokers(): Promise<BrokerDto[]> {
    return apiFetch<BrokerDto[]>("/dispatch/brokers");
  }

  async createBroker(input: NewBrokerInput): Promise<BrokerDto> {
    return apiFetch<BrokerDto>("/dispatch/brokers", {
      method: "POST",
      body: JSON.stringify({
        name: input.name.trim(),
        mc_number: input.mc_number.trim() || null,
        contact_email: input.contact_email.trim() || null,
        payment_terms_days: input.payment_terms_days || 30,
      }),
    });
  }

  async updateBroker(id: string, input: UpdateBrokerInput): Promise<BrokerDto> {
    return apiFetch<BrokerDto>(`/dispatch/brokers/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({
        name: input.name.trim(),
        mc_number: input.mc_number.trim() || null,
        contact_email: input.contact_email.trim() || null,
        payment_terms_days: input.payment_terms_days || 30,
      }),
    });
  }

  async deleteBroker(id: string): Promise<void> {
    await apiFetch<void>(`/dispatch/brokers/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  }
}

export const fleetRepository = new FleetRepository();
