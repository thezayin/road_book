import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field

from app.core.database.models.identity import (
    AccountStatus,
    LoginOutcome,
    PlatformRole,
    TenantRole,
)


class PlatformOverviewResponse(BaseModel):
    total_tenants: int
    total_users: int
    online_users_count: int
    active_users_count: int
    suspended_users_count: int
    banned_users_count: int


class AdminUserItemResponse(BaseModel):
    id: uuid.UUID
    supabase_uid: str
    email: str
    full_name: str
    tenant_id: uuid.UUID
    tenant_name: str
    tenant_role: TenantRole
    platform_role: PlatformRole
    status: AccountStatus
    suspended_reason: str | None
    suspended_at: datetime | None
    is_online: bool
    last_login_at: datetime | None
    last_seen_at: datetime | None
    created_at: datetime


class UpdateUserStatusRequest(BaseModel):
    status: AccountStatus
    reason: str | None = Field(default=None, max_length=500)


class LoginEventItemResponse(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID | None
    tenant_id: uuid.UUID | None
    email: str
    outcome: LoginOutcome
    ip_address: str | None
    user_agent: str | None
    device_type: str | None
    failure_reason: str | None
    created_at: datetime


class AuditLogItemResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID | None
    actor_id: uuid.UUID | None
    action: str
    target_type: str | None
    target_id: str | None
    ip_address: str | None
    metadata_json: dict[str, Any]
    created_at: datetime
