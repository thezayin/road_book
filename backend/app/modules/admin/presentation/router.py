import uuid

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database.models.identity import AccountStatus, LoginOutcome
from app.core.database.session import get_db_session
from app.core.security.auth import AuthenticatedUser, require_super_admin
from app.modules.admin.domain.service import AdminService
from app.modules.admin.presentation.schemas import (
    AdminUserItemResponse,
    AuditLogItemResponse,
    LoginEventItemResponse,
    PlatformOverviewResponse,
    UpdateUserStatusRequest,
)

router = APIRouter(prefix="/admin", tags=["Super Admin"])


@router.get("/overview", response_model=PlatformOverviewResponse)
async def get_platform_overview(
    _: AuthenticatedUser = Depends(require_super_admin),
    session: AsyncSession = Depends(get_db_session),
) -> PlatformOverviewResponse:
    service = AdminService(session)
    return await service.get_overview()


@router.get("/users", response_model=list[AdminUserItemResponse])
async def list_platform_users(
    search: str | None = Query(default=None),
    status: AccountStatus | None = Query(default=None),
    online_only: bool = Query(default=False),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    _: AuthenticatedUser = Depends(require_super_admin),
    session: AsyncSession = Depends(get_db_session),
) -> list[AdminUserItemResponse]:
    service = AdminService(session)
    return await service.list_users(
        search=search,
        status=status,
        online_only=online_only,
        limit=limit,
        offset=offset,
    )


@router.patch("/users/{user_id}/status", response_model=AdminUserItemResponse)
async def update_platform_user_status(
    user_id: uuid.UUID,
    payload: UpdateUserStatusRequest,
    request: Request,
    admin_user: AuthenticatedUser = Depends(require_super_admin),
    session: AsyncSession = Depends(get_db_session),
) -> AdminUserItemResponse:
    service = AdminService(session)
    return await service.update_user_status(
        target_user_id=user_id,
        actor_id=admin_user.id,
        payload=payload,
        request=request,
    )


@router.get("/login-events", response_model=list[LoginEventItemResponse])
async def get_login_events(
    user_id: uuid.UUID | None = Query(default=None),
    outcome: LoginOutcome | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    _: AuthenticatedUser = Depends(require_super_admin),
    session: AsyncSession = Depends(get_db_session),
) -> list[LoginEventItemResponse]:
    service = AdminService(session)
    return await service.list_login_events(
        user_id=user_id,
        outcome=outcome,
        limit=limit,
        offset=offset,
    )


@router.get("/audit-logs", response_model=list[AuditLogItemResponse])
async def get_audit_logs(
    actor_id: uuid.UUID | None = Query(default=None),
    action: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    _: AuthenticatedUser = Depends(require_super_admin),
    session: AsyncSession = Depends(get_db_session),
) -> list[AuditLogItemResponse]:
    service = AdminService(session)
    return await service.list_audit_logs(
        actor_id=actor_id,
        action=action,
        limit=limit,
        offset=offset,
    )
