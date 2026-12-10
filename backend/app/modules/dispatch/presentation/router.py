import uuid

from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database.models.dispatch import DriverStatus, LoadStatus
from app.core.database.models.identity import TenantRole
from app.core.database.session import get_db_session
from app.core.security.auth import (
    AuthenticatedUser,
    get_current_user,
    require_tenant_roles,
)
from app.modules.dispatch.domain.service import DispatchService
from app.modules.dispatch.presentation.schemas import (
    BrokerCreateRequest,
    BrokerResponse,
    DriverCreateRequest,
    DriverResponse,
    LoadCreateRequest,
    LoadMoveBoardRequest,
    LoadResponse,
    LoadUpdateRequest,
)

router = APIRouter(prefix="/dispatch", tags=["Dispatch"])


# --- Brokers ---
@router.post("/brokers", response_model=BrokerResponse, status_code=status.HTTP_201_CREATED)
async def create_broker(
    payload: BrokerCreateRequest,
    request: Request,
    current_user: AuthenticatedUser = Depends(
        require_tenant_roles(TenantRole.OWNER, TenantRole.ADMIN, TenantRole.DISPATCHER)
    ),
    session: AsyncSession = Depends(get_db_session),
) -> BrokerResponse:
    service = DispatchService(session)
    return await service.create_broker(
        tenant_id=current_user.tenant_id,
        actor_id=current_user.id,
        payload=payload,
        request=request,
    )


@router.get("/brokers", response_model=list[BrokerResponse])
async def list_brokers(
    current_user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> list[BrokerResponse]:
    service = DispatchService(session)
    return await service.list_brokers(current_user.tenant_id)


# --- Drivers ---
@router.post("/drivers", response_model=DriverResponse, status_code=status.HTTP_201_CREATED)
async def create_driver(
    payload: DriverCreateRequest,
    request: Request,
    current_user: AuthenticatedUser = Depends(
        require_tenant_roles(TenantRole.OWNER, TenantRole.ADMIN, TenantRole.DISPATCHER)
    ),
    session: AsyncSession = Depends(get_db_session),
) -> DriverResponse:
    service = DispatchService(session)
    return await service.create_driver(
        tenant_id=current_user.tenant_id,
        actor_id=current_user.id,
        payload=payload,
        request=request,
    )


@router.get("/drivers", response_model=list[DriverResponse])
async def list_drivers(
    status_filter: DriverStatus | None = Query(default=None, alias="status"),
    current_user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> list[DriverResponse]:
    service = DispatchService(session)
    return await service.list_drivers(current_user.tenant_id, status=status_filter)


# --- Loads & Kanban Board ---
@router.post("/loads", response_model=LoadResponse, status_code=status.HTTP_201_CREATED)
async def create_load(
    payload: LoadCreateRequest,
    request: Request,
    current_user: AuthenticatedUser = Depends(
        require_tenant_roles(TenantRole.OWNER, TenantRole.ADMIN, TenantRole.DISPATCHER)
    ),
    session: AsyncSession = Depends(get_db_session),
) -> LoadResponse:
    service = DispatchService(session)
    return await service.create_load(
        tenant_id=current_user.tenant_id,
        actor_id=current_user.id,
        payload=payload,
        request=request,
    )


@router.get("/loads", response_model=list[LoadResponse])
async def list_loads(
    status_filter: LoadStatus | None = Query(default=None, alias="status"),
    current_user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> list[LoadResponse]:
    service = DispatchService(session)
    return await service.list_loads(current_user.tenant_id, status=status_filter)


@router.patch("/loads/{load_id}/board", response_model=LoadResponse)
async def move_load_on_board(
    load_id: uuid.UUID,
    payload: LoadMoveBoardRequest,
    request: Request,
    current_user: AuthenticatedUser = Depends(
        require_tenant_roles(TenantRole.OWNER, TenantRole.ADMIN, TenantRole.DISPATCHER)
    ),
    session: AsyncSession = Depends(get_db_session),
) -> LoadResponse:
    service = DispatchService(session)
    return await service.move_load_on_board(
        tenant_id=current_user.tenant_id,
        actor_id=current_user.id,
        load_id=load_id,
        payload=payload,
        request=request,
    )


@router.patch("/loads/{load_id}", response_model=LoadResponse)
async def update_load(
    load_id: uuid.UUID,
    payload: LoadUpdateRequest,
    request: Request,
    current_user: AuthenticatedUser = Depends(
        require_tenant_roles(TenantRole.OWNER, TenantRole.ADMIN, TenantRole.DISPATCHER)
    ),
    session: AsyncSession = Depends(get_db_session),
) -> LoadResponse:
    service = DispatchService(session)
    return await service.update_load(
        tenant_id=current_user.tenant_id,
        actor_id=current_user.id,
        load_id=load_id,
        payload=payload,
        request=request,
    )
