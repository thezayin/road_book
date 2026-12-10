from datetime import UTC, datetime
from typing import ClassVar

from fastapi import HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database.models.identity import (
    AccountStatus,
    LoginOutcome,
    UserModel,
)
from app.core.database.redis import get_redis_client
from app.core.exceptions.errors import UnauthorizedError, UserSuspendedError
from app.core.security.audit import AuditService
from app.core.security.presence import PresenceAndStatusService
from app.core.services.mailer import MailDeliveryError, send_transactional_email
from app.core.strings.messages import ErrorMessages
from app.modules.auth.data.repository import AuthRepository
from app.modules.auth.presentation.schemas import (
    AuthSyncRequest,
    TeamInviteRequest,
    TeamMemberItem,
    TeamRosterResponse,
    TenantSummaryResponse,
    UserProfileResponse,
    WorkspaceSettingsUpdateRequest,
)


def _to_profile_response(user: UserModel) -> UserProfileResponse:
    return UserProfileResponse(
        id=user.id,
        supabase_uid=user.supabase_uid,
        email=user.email,
        full_name=user.full_name,
        tenant_role=user.tenant_role,
        platform_role=user.platform_role,
        status=user.status,
        last_login_at=user.last_login_at,
        last_seen_at=user.last_seen_at,
        tenant=TenantSummaryResponse(
            id=user.tenant.id,
            name=user.tenant.name,
            slug=user.tenant.slug,
            mc_number=user.tenant.mc_number,
            dot_number=user.tenant.dot_number,
            default_split_percent=user.tenant.default_split_percent,
            default_deduction_usd=user.tenant.default_deduction_usd,
            payment_terms_days=user.tenant.payment_terms_days,
            status=user.tenant.status,
        ),
    )


class AuthService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = AuthRepository(session)
        self.audit = AuditService(session)
        self.presence = PresenceAndStatusService(get_redis_client())

    async def sync_session(
        self,
        *,
        claims: dict,
        payload: AuthSyncRequest,
        request: Request,
    ) -> UserProfileResponse:
        supabase_uid = claims.get("sub")
        email = claims.get("email")
        if not supabase_uid or not email:
            raise UnauthorizedError(ErrorMessages.UNAUTHORIZED)

        user_meta = claims.get("user_metadata") or {}
        full_name = payload.full_name or user_meta.get("full_name") or email.split("@")[0]
        company_name = (
            payload.company_name or user_meta.get("company_name") or f"{full_name}'s Fleet"
        )

        user = await self.repo.get_user_by_supabase_uid(supabase_uid)
        now = datetime.now(UTC)

        if user is None:
            user = await self.repo.provision_tenant_and_owner(
                supabase_uid=supabase_uid,
                email=email,
                full_name=full_name,
                company_name=company_name,
            )
            await self.audit.record_login_event(
                email=email,
                outcome=LoginOutcome.SUCCESS,
                user_id=user.id,
                tenant_id=user.tenant_id,
                request=request,
                device_type=payload.device_type,
            )
            await self.audit.record_audit_log(
                action="auth.account_provisioned",
                actor_id=user.id,
                tenant_id=user.tenant_id,
                target_type="user",
                target_id=str(user.id),
                request=request,
            )
            await self.session.commit()
            await self.presence.set_cached_status(user.id, AccountStatus.ACTIVE)
            await self.presence.mark_online(user.id)
            return _to_profile_response(user)

        if user.status == AccountStatus.BANNED:
            await self.audit.record_login_event(
                email=email,
                outcome=LoginOutcome.BLOCKED_BANNED,
                user_id=user.id,
                tenant_id=user.tenant_id,
                request=request,
                device_type=payload.device_type,
                failure_reason=user.suspended_reason,
            )
            await self.session.commit()
            await self.presence.remove_online(user.id)
            raise UserSuspendedError(
                message=ErrorMessages.USER_BANNED, reason=user.suspended_reason
            )

        if user.status == AccountStatus.SUSPENDED:
            await self.audit.record_login_event(
                email=email,
                outcome=LoginOutcome.BLOCKED_SUSPENDED,
                user_id=user.id,
                tenant_id=user.tenant_id,
                request=request,
                device_type=payload.device_type,
                failure_reason=user.suspended_reason,
            )
            await self.session.commit()
            await self.presence.remove_online(user.id)
            raise UserSuspendedError(
                message=ErrorMessages.USER_SUSPENDED, reason=user.suspended_reason
            )

        user.last_login_at = now
        user.last_seen_at = now
        await self.audit.record_login_event(
            email=email,
            outcome=LoginOutcome.SUCCESS,
            user_id=user.id,
            tenant_id=user.tenant_id,
            request=request,
            device_type=payload.device_type,
        )
        await self.session.commit()
        await self.presence.set_cached_status(user.id, AccountStatus.ACTIVE)
        await self.presence.mark_online(user.id)
        return _to_profile_response(user)

    async def get_profile(self, supabase_uid: str) -> UserProfileResponse:
        user = await self.repo.get_user_by_supabase_uid(supabase_uid)
        if user is None:
            raise UnauthorizedError("User profile has not been provisioned.")
        return _to_profile_response(user)

    async def update_workspace_settings(
        self,
        *,
        supabase_uid: str,
        payload: WorkspaceSettingsUpdateRequest,
        request: Request,
    ) -> UserProfileResponse:
        user = await self.repo.get_user_by_supabase_uid(supabase_uid)
        if user is None:
            raise UnauthorizedError("User profile has not been provisioned.")

        updates = payload.model_dump(exclude_unset=True)
        for field, value in updates.items():
            if isinstance(value, str):
                cleaned = value.strip()
                if field == "name":
                    if not cleaned:
                        continue
                    setattr(user.tenant, field, cleaned)
                else:
                    setattr(user.tenant, field, cleaned or None)
            elif value is not None:
                setattr(user.tenant, field, value)

        await self.audit.record_audit_log(
            action="tenant.workspace_updated",
            actor_id=user.id,
            tenant_id=user.tenant_id,
            target_type="tenant",
            target_id=str(user.tenant_id),
            request=request,
            metadata={"updated_fields": list(updates.keys())},
        )
        await self.session.commit()
        return _to_profile_response(user)

    async def export_personal_data(self, supabase_uid: str) -> dict:
        user = await self.repo.get_user_by_supabase_uid(supabase_uid)
        if user is None:
            raise UnauthorizedError("User profile has not been provisioned.")

        events = await self.repo.list_user_login_events(user.id)
        return {
            "exported_at": datetime.now(UTC).isoformat(),
            "legal_basis": "UK GDPR / EU GDPR Art. 15 & Art. 20 (Right of Access & Data Portability)",
            "user": {
                "id": str(user.id),
                "email": user.email,
                "full_name": user.full_name,
                "tenant_role": user.tenant_role.value,
                "platform_role": user.platform_role.value,
                "status": user.status.value,
                "created_at": user.created_at.isoformat() if user.created_at else None,
                "last_login_at": user.last_login_at.isoformat() if user.last_login_at else None,
            },
            "tenant": {
                "id": str(user.tenant.id),
                "name": user.tenant.name,
                "slug": user.tenant.slug,
            },
            "login_events": [
                {
                    "id": str(ev.id),
                    "outcome": ev.outcome.value,
                    "device_type": ev.device_type,
                    "created_at": ev.created_at.isoformat() if ev.created_at else None,
                }
                for ev in events
            ],
        }

    async def erase_account(
        self,
        *,
        supabase_uid: str,
        request: Request,
    ) -> dict[str, str]:
        user = await self.repo.get_user_by_supabase_uid(supabase_uid)
        if user is None:
            raise UnauthorizedError("User profile has not been provisioned.")

        user_id = user.id
        tenant_id = user.tenant_id
        await self.repo.anonymize_user_for_gdpr(user)
        await self.audit.record_audit_log(
            action="gdpr.account_erased",
            actor_id=user_id,
            tenant_id=tenant_id,
            target_type="user",
            target_id=str(user_id),
            request=request,
            metadata={"erasure": "completed"},
        )
        await self.session.commit()
        await self.presence.remove_online(user_id)
        return {"status": "erased", "user_id": str(user_id)}

    PLAN_SEAT_LIMITS: ClassVar[dict[str, int]] = {
        "free": 1,
        "solo": 1,
        "agency": 5,
        "team": 25,
    }

    async def get_team_roster(self, supabase_uid: str) -> TeamRosterResponse:
        user = await self.repo.get_user_by_supabase_uid(supabase_uid)
        if user is None:
            raise UnauthorizedError("User profile has not been provisioned.")

        members = await self.repo.list_tenant_users(user.tenant_id)
        plan_tier = (user.tenant.plan_tier or "free").lower()
        seat_limit = self.PLAN_SEAT_LIMITS.get(plan_tier, 1)
        return TeamRosterResponse(
            plan_tier=plan_tier,
            seat_limit=seat_limit,
            active_seats=len(members),
            members=[
                TeamMemberItem(
                    id=m.id,
                    email=m.email,
                    full_name=m.full_name,
                    tenant_role=m.tenant_role,
                    status=m.status,
                    last_seen_at=m.last_seen_at,
                )
                for m in members
            ],
        )

    async def invite_team_member(
        self,
        *,
        supabase_uid: str,
        payload: TeamInviteRequest,
        request: Request,
    ) -> dict:
        actor = await self.repo.get_user_by_supabase_uid(supabase_uid)
        if actor is None:
            raise UnauthorizedError("User profile has not been provisioned.")

        invite_email = payload.email.strip().lower()
        if "@" not in invite_email or "." not in invite_email.split("@")[-1]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Enter a valid team member email address.",
            )

        members = await self.repo.list_tenant_users(actor.tenant_id)
        plan_tier = (actor.tenant.plan_tier or "free").lower()
        seat_limit = self.PLAN_SEAT_LIMITS.get(plan_tier, 1)
        if len(members) >= seat_limit:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Your {plan_tier} plan includes {seat_limit} seat(s). Upgrade to Agency or Team to invite more members.",
            )

        subject = f"Invitation to join {actor.tenant.name} on Roadbook"
        text_body = (
            f"{actor.full_name} invited you to join {actor.tenant.name} as {payload.role.value} on Roadbook.\n"
            f"Sign in to accept access for your workspace.\n"
        )
        html_body = (
            f"<h2>You're invited to {actor.tenant.name}</h2>"
            f"<p><strong>{actor.full_name}</strong> invited <strong>{invite_email}</strong> "
            f"to join as <strong>{payload.role.value}</strong>.</p>"
        )

        try:
            provider = await send_transactional_email(
                recipient_email=invite_email,
                subject=subject,
                html_body=html_body,
                text_body=text_body,
            )
        except MailDeliveryError as exc:
            raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc

        await self.audit.record_audit_log(
            action="team.member_invited",
            actor_id=actor.id,
            tenant_id=actor.tenant_id,
            target_type="invitation",
            target_id=invite_email,
            request=request,
            metadata={"role": payload.role.value, "provider": provider},
        )
        await self.session.commit()
        return {
            "invited": True,
            "email": invite_email,
            "role": payload.role.value,
            "provider": provider,
        }
