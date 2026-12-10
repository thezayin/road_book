import uuid
from datetime import datetime
from decimal import Decimal
from typing import Any

from pydantic import BaseModel, Field

from app.core.database.models.documents import DocumentType, ExtractionStatus


class PresignedUploadRequest(BaseModel):
    file_name: str = Field(min_length=1, max_length=255)
    content_type: str = Field(min_length=1, max_length=128)
    file_size_bytes: int = Field(default=0, ge=0, le=52_428_800)  # 50 MB max
    document_type: DocumentType = DocumentType.RATE_CONFIRMATION
    load_id: uuid.UUID | None = None


class PresignedUploadResponse(BaseModel):
    document_id: uuid.UUID
    upload_url: str
    r2_object_key: str
    expires_in_seconds: int


class ParsedRateConfirmation(BaseModel):
    reference_number: str | None = None
    broker_name: str | None = None
    broker_mc_number: str | None = None
    origin_city: str | None = None
    origin_state: str | None = None
    origin_zip: str | None = None
    pickup_at: datetime | None = None
    destination_city: str | None = None
    destination_state: str | None = None
    destination_zip: str | None = None
    delivery_at: datetime | None = None
    equipment_type: str | None = None
    commodity: str | None = None
    weight_lbs: int | None = None
    loaded_miles: int | None = None
    rate_amount: Decimal | None = None
    fuel_surcharge: Decimal | None = None
    notes: str | None = None


class DocumentResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    load_id: uuid.UUID | None
    document_type: DocumentType
    file_name: str
    content_type: str
    file_size_bytes: int
    r2_object_key: str
    download_url: str | None = None
    extraction_status: ExtractionStatus
    extracted_payload: dict[str, Any] | None
    extraction_error: str | None
    created_at: datetime
