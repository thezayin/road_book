import { apiFetch } from "@/core/api/httpClient";
import {
  ExtractionResultDto,
  PresignedUploadDto,
  RateConReviewForm,
} from "@/modules/documents/domain/documentModels";

export class DocumentsRepository {
  async uploadAndExtractRateCon(
    file: File,
    onProgress: (stage: "presigning" | "uploading_r2" | "extracting_ai") => void
  ): Promise<ExtractionResultDto> {
    onProgress("presigning");
    const contentType = file.type || "application/pdf";
    const presigned = await apiFetch<PresignedUploadDto>("/documents/presigned-upload", {
      method: "POST",
      body: JSON.stringify({
        file_name: file.name,
        content_type: contentType,
        file_size_bytes: file.size,
        document_type: "rate_confirmation",
      }),
    });

    onProgress("uploading_r2");
    const r2Res = await fetch(presigned.upload_url, {
      method: "PUT",
      headers: {
        "Content-Type": contentType,
      },
      body: file,
    });
    if (!r2Res.ok) {
      throw new Error(`Cloudflare R2 upload failed (HTTP ${r2Res.status}).`);
    }

    onProgress("extracting_ai");
    return apiFetch<ExtractionResultDto>(
      `/documents/${presigned.document_id}/extract-load`,
      { method: "POST" }
    );
  }

  async confirmReviewedLoad(form: RateConReviewForm): Promise<void> {
    await apiFetch(`/dispatch/loads/${form.loadId}`, {
      method: "PATCH",
      body: JSON.stringify({
        reference_number: form.referenceNumber.trim(),
        origin_city: form.originCity.trim(),
        origin_state: form.originState.trim().toUpperCase(),
        destination_city: form.destinationCity.trim(),
        destination_state: form.destinationState.trim().toUpperCase(),
        equipment_type: form.equipmentType.trim() || "dry_van",
        commodity: form.commodity.trim() || null,
        rate_amount: form.rateAmount || "0.00",
        fuel_surcharge: form.fuelSurcharge || "0.00",
        status: form.status,
        notes: form.notes.trim() || null,
      }),
    });
  }
}

export const documentsRepository = new DocumentsRepository();
