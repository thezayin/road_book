export type DocumentType = "rate_confirmation" | "bol" | "pod" | "invoice" | "other";

export interface PresignedUploadDto {
  document_id: string;
  upload_url: string;
  r2_object_key: string;
  expires_in_seconds: number;
}

export interface DraftLoadDto {
  id: string;
  reference_number: string;
  broker_name: string | null;
  driver_name: string | null;
  status: string;
  origin_city: string;
  origin_state: string;
  destination_city: string;
  destination_state: string;
  equipment_type: string;
  commodity: string | null;
  rate_amount: string;
  fuel_surcharge: string;
  total_revenue: string;
  notes: string | null;
}

export interface ExtractionResultDto {
  document: {
    id: string;
    file_name: string;
    extraction_status: string;
    extraction_error: string | null;
  };
  draft_load: DraftLoadDto;
}

export interface RateConReviewForm {
  loadId: string;
  documentId: string;
  fileName: string;
  referenceNumber: string;
  brokerName: string;
  originCity: string;
  originState: string;
  destinationCity: string;
  destinationState: string;
  equipmentType: string;
  commodity: string;
  rateAmount: string;
  fuelSurcharge: string;
  status: string;
  notes: string;
}

export function mapExtractionToReviewForm(res: ExtractionResultDto): RateConReviewForm {
  const d = res.draft_load;
  return {
    loadId: d.id,
    documentId: res.document.id,
    fileName: res.document.file_name,
    referenceNumber: d.reference_number || "",
    brokerName: d.broker_name || "Direct / Parsed Broker",
    originCity: d.origin_city || "",
    originState: d.origin_state || "",
    destinationCity: d.destination_city || "",
    destinationState: d.destination_state || "",
    equipmentType: d.equipment_type || "dry_van",
    commodity: d.commodity || "",
    rateAmount: String(d.rate_amount ?? "0.00"),
    fuelSurcharge: String(d.fuel_surcharge ?? "0.00"),
    status: d.status === "new" ? "booked" : d.status || "booked",
    notes: d.notes || "",
  };
}
