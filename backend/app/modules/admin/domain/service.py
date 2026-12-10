import uuid
from datetime import UTC, datetime

from fastapi import Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database.models.identity import (
    AccountStatus,
    LoginOutcome,
    UserModel,
)
from app.core.database.redis import get_redis_client
from app.core.exceptions.errors import ForbiddenError, NotFoundError
from app.core.security.audit import AuditService
from app.core.security.presence import PresenceAndStatusService
from app.modules.admin.data.repository import AdminRepository
from app.modules.admin.presentation.schemas import (
    AdminUserItemResponse,
    AuditLogItemResponse,
    LoginEventItemResponse,
    PlatformOverviewResponse,
    UpdateUserStatusRequest,
)


def _to_admin_user(user: UserModel, online_set: set[uuid.UUID]) -> AdminUserItemResponse:
    return AdminUserItemResponse(
        id=user.id,
        supabase_uid=user.supabase_uid,
        email=user.email,
        full_name=user.full_name,
        tenant_id=user.tenant_id,
        tenant_name=user.tenant.name,
        tenant_role=user.tenant_role,
        platform_role=user.platform_role,
        status=user.status,
        suspended_reason=user.suspended_reason,
        suspended_at=user.suspended_at,
        is_online=user.id in online_set,
        last_login_at=user.last_login_at,
        last_seen_at=user.last_seen_at,
        created_at=user.created_at,
    )


class AdminService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = AdminRepository(session)
        self.audit = AuditService(session)
        self.presence = PresenceAndStatusService(get_redis_client())

    async def get_overview(self) -> PlatformOverviewResponse:
        counts = await self.repo.get_counts()
        online_count = await self.presence.count_online_users()
        return PlatformOverviewResponse(
            online_users_count=online_count,
            **counts,
        )

    async def list_users(
        self,
        *,
        search: str | None = None,
        status: AccountStatus | None = None,
        online_only: bool = False,
        limit: int = 50,
        offset: int = 0,
    ) -> list[AdminUserItemResponse]:
        online_ids = await self.presence.get_online_user_ids()
        online_set = set(online_ids)
        users = await self.repo.list_users(
            search=search,
            status=status,
            online_ids=online_ids if online_only else None,
            limit=limit,
            offset=offset,
        )
        return [_to_admin_user(user, online_set) for user in users]

    async def update_user_status(
        self,
        *,
        target_user_id: uuid.UUID,
        actor_id: uuid.UUID,
        payload: UpdateUserStatusRequest,
        request: Request,
    ) -> AdminUserItemResponse:
        if target_user_id == actor_id:
            raise ForbiddenError("You cannot modify your own account status.")

        user = await self.repo.get_user_by_id(target_user_id)
        if user is None:
            raise NotFoundError("Target user not found.")

        previous_status = user.status
        user.status = payload.status

        if payload.status in (AccountStatus.SUSPENDED, AccountStatus.BANNED):
            user.suspended_reason = payload.reason
            user.suspended_at = datetime.now(UTC)
            user.suspended_by = actor_id
        else:
            user.suspended_reason = None
            user.suspended_at = None
            user.suspended_by = None

        await self.audit.record_audit_log(
            action=f"admin.user_status_{payload.status.value}",
            actor_id=actor_id,
            tenant_id=user.tenant_id,
            target_type="user",
            target_id=str(user.id),
            request=request,
            metadata={
                "previous_status": previous_status.value,
                "new_status": payload.status.value,
                "reason": payload.reason,
            },
        )
        await self.session.commit()

        await self.presence.set_cached_status(
            user.id,
            payload.status,
            payload.reason,
        )
        if payload.status in (AccountStatus.SUSPENDED, AccountStatus.BANNED):
            await self.presence.remove_online(user.id)

        online_set = set(await self.presence.get_online_user_ids())
        return _to_admin_user(user, online_set)

    async def list_login_events(
        self,
        *,
        user_id: uuid.UUID | None = None,
        outcome: LoginOutcome | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> list[LoginEventItemResponse]:
        events = await self.repo.list_login_events(
            user_id=user_id,
            outcome=outcome,
            limit=limit,
            offset=offset,
        )
        return [
            LoginEventItemResponse(
                id=e.id,
                user_id=e.user_id,
                tenant_id=e.tenant_id,
                email=e.email,
                outcome=e.outcome,
                ip_address=e.ip_address,
                user_agent=e.user_agent,
                device_type=e.device_type,
                failure_reason=e.failure_reason,
                created_at=e.created_at,
            )
            for e in events
        ]

    async def list_audit_logs(
        self,
        *,
        actor_id: uuid.UUID | None = None,
        action: str | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> list[AuditLogItemResponse]:
        logs = await self.repo.list_audit_logs(
            actor_id=actor_id,
            action=action,
            limit=limit,
            offset=offset,
        )
        return [
            AuditLogItemResponse(
                id=item.id,
                tenant_id=item.tenant_id,
                actor_id=item.actor_id,
                action=item.action,
                target_type=item.target_type,
                target_id=item.target_id,
                ip_address=item.ip_address,
                metadata_json=item.metadata_json,
                created_at=item.created_at,
            )
            for item in logs
        ]
