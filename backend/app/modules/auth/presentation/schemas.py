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


class TenantSummaryResponse(BaseModel):
    id: uuid.UUID
    name: str
    slug: str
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
