import uuid

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database.models.identity import (
    AccountStatus,
    AuditLogModel,
    LoginEventModel,
    LoginOutcome,
    TenantModel,
    UserModel,
)


class AdminRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get_counts(self) -> dict[str, int]:
        total_tenants = int(
            (await self.session.execute(select(func.count(TenantModel.id)))).scalar_one()
        )
        total_users = int(
            (await self.session.execute(select(func.count(UserModel.id)))).scalar_one()
        )
        active_users = int(
            (
                await self.session.execute(
                    select(func.count(UserModel.id)).where(UserModel.status == AccountStatus.ACTIVE)
                )
            ).scalar_one()
        )
        suspended_users = int(
            (
                await self.session.execute(
                    select(func.count(UserModel.id)).where(
                        UserModel.status == AccountStatus.SUSPENDED
                    )
                )
            ).scalar_one()
        )
        banned_users = int(
            (
                await self.session.execute(
                    select(func.count(UserModel.id)).where(UserModel.status == AccountStatus.BANNED)
                )
            ).scalar_one()
        )
        return {
            "total_tenants": total_tenants,
            "total_users": total_users,
            "active_users_count": active_users,
            "suspended_users_count": suspended_users,
            "banned_users_count": banned_users,
        }

    async def list_users(
        self,
        *,
        search: str | None = None,
        status: AccountStatus | None = None,
        online_ids: list[uuid.UUID] | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> list[UserModel]:
        stmt = (
            select(UserModel)
            .options(selectinload(UserModel.tenant))
            .order_by(UserModel.created_at.desc())
            .limit(limit)
            .offset(offset)
        )
        if status is not None:
            stmt = stmt.where(UserModel.status == status)
        if online_ids is not None:
            if not online_ids:
                return []
            stmt = stmt.where(UserModel.id.in_(online_ids))
        if search:
            pattern = f"%{search.strip()}%"
            stmt = stmt.where(
                or_(
                    UserModel.email.ilike(pattern),
                    UserModel.full_name.ilike(pattern),
                )
            )
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def get_user_by_id(self, user_id: uuid.UUID) -> UserModel | None:
        result = await self.session.execute(
            select(UserModel).options(selectinload(UserModel.tenant)).where(UserModel.id == user_id)
        )
        return result.scalar_one_or_none()

    async def list_login_events(
        self,
        *,
        user_id: uuid.UUID | None = None,
        outcome: LoginOutcome | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> list[LoginEventModel]:
        stmt = (
            select(LoginEventModel)
            .order_by(LoginEventModel.created_at.desc())
            .limit(limit)
            .offset(offset)
        )
        if user_id is not None:
            stmt = stmt.where(LoginEventModel.user_id == user_id)
        if outcome is not None:
            stmt = stmt.where(LoginEventModel.outcome == outcome)
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def list_audit_logs(
        self,
        *,
        actor_id: uuid.UUID | None = None,
        action: str | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> list[AuditLogModel]:
        stmt = (
            select(AuditLogModel)
            .order_by(AuditLogModel.created_at.desc())
            .limit(limit)
            .offset(offset)
        )
        if actor_id is not None:
            stmt = stmt.where(AuditLogModel.actor_id == actor_id)
        if action:
            stmt = stmt.where(AuditLogModel.action.ilike(f"%{action.strip()}%"))
        result = await self.session.execute(stmt)
        return list(result.scalars().all())
