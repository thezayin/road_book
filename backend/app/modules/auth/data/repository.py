import hashlib
import re
import uuid
from datetime import UTC, datetime

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database.models.identity import (
    AccountStatus,
    LoginEventModel,
    PlatformRole,
    TenantModel,
    TenantRole,
    UserModel,
)


def _slugify(value: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-") or "fleet"
    return f"{base[:48]}-{uuid.uuid4().hex[:6]}"


class AuthRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get_user_by_supabase_uid(self, supabase_uid: str) -> UserModel | None:
        result = await self.session.execute(
            select(UserModel)
            .options(selectinload(UserModel.tenant))
            .where(UserModel.supabase_uid == supabase_uid)
        )
        return result.scalar_one_or_none()

    async def provision_tenant_and_owner(
        self,
        *,
        supabase_uid: str,
        email: str,
        full_name: str,
        company_name: str,
    ) -> UserModel:
        tenant = TenantModel(
            name=company_name,
            slug=_slugify(company_name),
            status=AccountStatus.ACTIVE,
        )
        self.session.add(tenant)
        await self.session.flush()

        now = datetime.now(UTC)
        user = UserModel(
            supabase_uid=supabase_uid,
            tenant_id=tenant.id,
            email=email,
            full_name=full_name,
            tenant_role=TenantRole.OWNER,
            platform_role=PlatformRole.USER,
            status=AccountStatus.ACTIVE,
            last_login_at=now,
            last_seen_at=now,
        )
        self.session.add(user)
        await self.session.flush()
        user.tenant = tenant
        return user

    async def list_tenant_users(self, tenant_id: uuid.UUID) -> list[UserModel]:
        result = await self.session.execute(
            select(UserModel)
            .where(UserModel.tenant_id == tenant_id)
            .order_by(UserModel.created_at.asc())
        )
        return list(result.scalars().all())

    async def list_user_login_events(self, user_id: uuid.UUID) -> list[LoginEventModel]:
        result = await self.session.execute(
            select(LoginEventModel)
            .where(LoginEventModel.user_id == user_id)
            .order_by(LoginEventModel.created_at.desc())
        )
        return list(result.scalars().all())

    async def anonymize_user_for_gdpr(self, user: UserModel) -> None:
        anon_token = hashlib.sha256(f"{user.supabase_uid}:{user.id}".encode()).hexdigest()[:16]
        user.email = f"erased-{anon_token}@redacted.roadbook.invalid"
        user.full_name = "Erased User"
        user.supabase_uid = f"erased-{anon_token}"
        user.status = AccountStatus.BANNED
        user.suspended_reason = "GDPR Right to Erasure completed"
        user.suspended_at = datetime.now(UTC)
        await self.session.execute(
            update(LoginEventModel)
            .where(LoginEventModel.user_id == user.id)
            .values(email="erased@redacted.invalid", ip_address=None, user_agent=None)
        )
        await self.session.flush()
