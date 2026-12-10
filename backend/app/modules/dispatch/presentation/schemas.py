import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field

from app.core.database.models.dispatch import DriverStatus, LoadStatus


# --- Brokers ---
class BrokerCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    mc_number: str | None = Field(default=None, max_length=64)
    contact_name: str | None = Field(default=None, max_length=255)
    contact_email: str | None = Field(default=None, max_length=320)
    contact_phone: str | None = Field(default=None, max_length=64)
    payment_terms_days: int = Field(default=30, ge=0, le=365)
    notes: str | None = None


class BrokerResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    name: str
    mc_number: str | None
    contact_name: str | None
    contact_email: str | None
    contact_phone: str | None
    payment_terms_days: int
    notes: str | None
    created_at: datetime


# --- Drivers ---
class DriverCreateRequest(BaseModel):
    full_name: str = Field(min_length=1, max_length=255)
    phone: str | None = Field(default=None, max_length=64)
    email: str | None = Field(default=None, max_length=320)
    license_number: str | None = Field(default=None, max_length=128)
    truck_number: str | None = Field(default=None, max_length=64)
    trailer_number: str | None = Field(default=None, max_length=64)
    equipment_type: str = Field(default="dry_van", max_length=64)
    status: DriverStatus = DriverStatus.AVAILABLE


class DriverResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    full_name: str
    phone: str | None
    email: str | None
    license_number: str | None
    truck_number: str | None
    trailer_number: str | None
    equipment_type: str
    status: DriverStatus
    created_at: datetime


# --- Loads & Kanban ---
class LoadCreateRequest(BaseModel):
    reference_number: str = Field(min_length=1, max_length=128)
    broker_id: uuid.UUID | None = None
    driver_id: uuid.UUID | None = None
    status: LoadStatus = LoadStatus.NEW
    origin_city: str = Field(min_length=1, max_length=128)
    origin_state: str = Field(min_length=2, max_length=32)
    origin_zip: str | None = Field(default=None, max_length=20)
    pickup_at: datetime | None = None
    destination_city: str = Field(min_length=1, max_length=128)
    destination_state: str = Field(min_length=2, max_length=32)
    destination_zip: str | None = Field(default=None, max_length=20)
    delivery_at: datetime | None = None
    equipment_type: str = Field(default="dry_van", max_length=64)
    commodity: str | None = Field(default=None, max_length=255)
    weight_lbs: int | None = Field(default=None, ge=0)
    loaded_miles: int | None = Field(default=None, ge=0)
    rate_amount: Decimal = Field(default=Decimal("0.00"), ge=0)
    fuel_surcharge: Decimal = Field(default=Decimal("0.00"), ge=0)
    has_rate_con: bool = True
    has_bol: bool = False
    has_pod: bool = False
    notes: str | None = None


class LoadMoveBoardRequest(BaseModel):
    status: LoadStatus
    board_position: int = Field(default=0, ge=0)
    driver_id: uuid.UUID | None = None


class LoadResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    broker_id: uuid.UUID | None
    broker_name: str | None
    driver_id: uuid.UUID | None
    driver_name: str | None
    reference_number: str
    status: LoadStatus
    board_position: int
    origin_city: str
    origin_state: str
    origin_zip: str | None
    pickup_at: datetime | None
    destination_city: str
    destination_state: str
    destination_zip: str | None
    delivery_at: datetime | None
    equipment_type: str
    commodity: str | None
    weight_lbs: int | None
    loaded_miles: int | None
    rate_amount: Decimal
    fuel_surcharge: Decimal
    total_revenue: Decimal
    has_rate_con: bool = True
    has_bol: bool = False
    has_pod: bool = False
    notes: str | None
    created_at: datetime


class LoadUpdateRequest(BaseModel):
    reference_number: str | None = Field(default=None, min_length=1, max_length=128)
    status: LoadStatus | None = None
    origin_city: str | None = Field(default=None, min_length=1, max_length=128)
    origin_state: str | None = Field(default=None, min_length=2, max_length=32)
    destination_city: str | None = Field(default=None, min_length=1, max_length=128)
    destination_state: str | None = Field(default=None, min_length=2, max_length=32)
    equipment_type: str | None = Field(default=None, max_length=64)
    commodity: str | None = Field(default=None, max_length=255)
    rate_amount: Decimal | None = Field(default=None, ge=0)
    fuel_surcharge: Decimal | None = Field(default=None, ge=0)
    has_rate_con: bool | None = None
    has_bol: bool | None = None
    has_pod: bool | None = None
    notes: str | None = None
