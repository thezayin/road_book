import uuid
from datetime import datetime

from pydantic import BaseModel, Field

from app.core.database.models.identity import (
    AccountStatus,
    PlatformRole,
    TenantRole,
)


class AuthSyncRequest(BaseModel):
    full_name: str | None = Field(default=None, max_length=255)
    company_name: str | None = Field(default=None, max_length=255)
    device_type: str | None = Field(default=None, max_length=64)


class WorkspaceSettingsUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=255)
    mc_number: str | None = Field(default=None, max_length=64)
    dot_number: str | None = Field(default=None, max_length=64)
    default_split_percent: int | None = Field(default=None, ge=0, le=100)
    default_deduction_usd: int | None = Field(default=None, ge=0, le=10000)
    payment_terms_days: int | None = Field(default=None, ge=0, le=365)


class TenantSummaryResponse(BaseModel):
    id: uuid.UUID
    name: str
    slug: str
    mc_number: str | None = None
    dot_number: str | None = None
    default_split_percent: int = 80
    default_deduction_usd: int = 25
    payment_terms_days: int = 30
    status: AccountStatus


class UserProfileResponse(BaseModel):
    id: uuid.UUID
    supabase_uid: str
    email: str
    full_name: str
    tenant_role: TenantRole
    platform_role: PlatformRole
    status: AccountStatus
    last_login_at: datetime | None
    last_seen_at: datetime | None
    tenant: TenantSummaryResponse


class TeamInviteRequest(BaseModel):
    email: str = Field(min_length=3, max_length=320)
    role: TenantRole = Field(default=TenantRole.DISPATCHER)


class TeamMemberItem(BaseModel):
    id: uuid.UUID
    email: str
    full_name: str
    tenant_role: TenantRole
    status: AccountStatus
    last_seen_at: datetime | None


class TeamRosterResponse(BaseModel):
    plan_tier: str
    seat_limit: int
    active_seats: int
    members: list[TeamMemberItem]
