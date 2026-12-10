import uuid
from typing import Any

from fastapi import Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database.models.identity import (
    AuditLogModel,
    LoginEventModel,
    LoginOutcome,
)


def extract_client_metadata(request: Request | None) -> tuple[str | None, str | None]:
    if request is None:
        return None, None
    forwarded_for = request.headers.get("x-forwarded-for")
    ip_address = (
        forwarded_for.split(",")[0].strip()
        if forwarded_for
        else (request.client.host if request.client else None)
    )
    user_agent = request.headers.get("user-agent")
    return ip_address, user_agent


class AuditService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def record_login_event(
        self,
        *,
        email: str,
        outcome: LoginOutcome,
        user_id: uuid.UUID | None = None,
        tenant_id: uuid.UUID | None = None,
        request: Request | None = None,
        device_type: str | None = None,
        failure_reason: str | None = None,
    ) -> LoginEventModel:
        ip_address, user_agent = extract_client_metadata(request)
        event = LoginEventModel(
            user_id=user_id,
            tenant_id=tenant_id,
            email=email,
            outcome=outcome,
            ip_address=ip_address,
            user_agent=user_agent,
            device_type=device_type,
            failure_reason=failure_reason,
        )
        self.session.add(event)
        await self.session.flush()
        return event

    async def record_audit_log(
        self,
        *,
        action: str,
        actor_id: uuid.UUID | None = None,
        tenant_id: uuid.UUID | None = None,
        target_type: str | None = None,
        target_id: str | None = None,
        request: Request | None = None,
        metadata: dict[str, Any] | None = None,
    ) -> AuditLogModel:
        ip_address, user_agent = extract_client_metadata(request)
        entry = AuditLogModel(
            tenant_id=tenant_id,
            actor_id=actor_id,
            action=action,
            target_type=target_type,
            target_id=target_id,
            ip_address=ip_address,
            user_agent=user_agent,
            metadata_json=metadata or {},
        )
        self.session.add(entry)
        await self.session.flush()
        return entry
