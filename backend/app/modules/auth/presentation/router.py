from fastapi import APIRouter, Depends, Request
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database.models.identity import TenantRole
from app.core.database.session import get_db_session
from app.core.exceptions.errors import UnauthorizedError
from app.core.security.auth import (
    AuthenticatedUser,
    bearer_scheme,
    decode_supabase_jwt,
    get_current_user,
    require_tenant_roles,
)
from app.core.strings.messages import ErrorMessages
from app.modules.auth.domain.service import AuthService
from app.modules.auth.presentation.schemas import (
    AuthSyncRequest,
    TeamInviteRequest,
    TeamRosterResponse,
    UserProfileResponse,
    WorkspaceSettingsUpdateRequest,
)

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/sync", response_model=UserProfileResponse)
async def sync_auth_session(
    payload: AuthSyncRequest,
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    session: AsyncSession = Depends(get_db_session),
) -> UserProfileResponse:
    if credentials is None or not credentials.credentials:
        raise UnauthorizedError(ErrorMessages.UNAUTHORIZED)
    claims = decode_supabase_jwt(credentials.credentials)
    service = AuthService(session)
    return await service.sync_session(claims=claims, payload=payload, request=request)


@router.get("/me", response_model=UserProfileResponse)
async def get_me(
    current_user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> UserProfileResponse:
    service = AuthService(session)
    return await service.get_profile(current_user.supabase_uid)


@router.post("/heartbeat")
async def heartbeat(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, str]:
    return {"status": "online", "user_id": str(current_user.id)}


@router.get("/export-data")
async def export_gdpr_data(
    current_user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> dict:
    service = AuthService(session)
    return await service.export_personal_data(current_user.supabase_uid)


@router.delete("/account")
async def delete_gdpr_account(
    request: Request,
    current_user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> dict[str, str]:
    service = AuthService(session)
    return await service.erase_account(
        supabase_uid=current_user.supabase_uid,
        request=request,
    )


@router.patch("/workspace", response_model=UserProfileResponse)
async def update_workspace_settings(
    payload: WorkspaceSettingsUpdateRequest,
    request: Request,
    current_user: AuthenticatedUser = Depends(
        require_tenant_roles(TenantRole.OWNER, TenantRole.ADMIN)
    ),
    session: AsyncSession = Depends(get_db_session),
) -> UserProfileResponse:
    service = AuthService(session)
    return await service.update_workspace_settings(
        supabase_uid=current_user.supabase_uid,
        payload=payload,
        request=request,
    )


@router.get("/team", response_model=TeamRosterResponse)
async def get_team_roster(
    current_user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> TeamRosterResponse:
    service = AuthService(session)
    return await service.get_team_roster(current_user.supabase_uid)


@router.post("/invite")
async def invite_team_member(
    payload: TeamInviteRequest,
    request: Request,
    current_user: AuthenticatedUser = Depends(
        require_tenant_roles(TenantRole.OWNER, TenantRole.ADMIN)
    ),
    session: AsyncSession = Depends(get_db_session),
) -> dict:
    service = AuthService(session)
    return await service.invite_team_member(
        supabase_uid=current_user.supabase_uid,
        payload=payload,
        request=request,
    )
