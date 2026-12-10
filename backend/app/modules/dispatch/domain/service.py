import uuid
from datetime import UTC, datetime

from fastapi import HTTPException, Request, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database.models.dispatch import (
    BrokerModel,
    DriverModel,
    DriverStatus,
    LoadModel,
    LoadStatus,
)
from app.core.database.models.identity import TenantModel
from app.core.exceptions.errors import NotFoundError
from app.core.security.audit import AuditService
from app.modules.dispatch.data.repository import DispatchRepository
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


def _to_broker_response(b: BrokerModel) -> BrokerResponse:
    return BrokerResponse(
        id=b.id,
        tenant_id=b.tenant_id,
        name=b.name,
        mc_number=b.mc_number,
        contact_name=b.contact_name,
        contact_email=b.contact_email,
        contact_phone=b.contact_phone,
        payment_terms_days=b.payment_terms_days,
        notes=b.notes,
        created_at=b.created_at,
    )


def _to_driver_response(d: DriverModel) -> DriverResponse:
    return DriverResponse(
        id=d.id,
        tenant_id=d.tenant_id,
        full_name=d.full_name,
        phone=d.phone,
        email=d.email,
        license_number=d.license_number,
        truck_number=d.truck_number,
        trailer_number=d.trailer_number,
        equipment_type=d.equipment_type,
        status=d.status,
        created_at=d.created_at,
    )


def _to_load_response(load: LoadModel) -> LoadResponse:
    return LoadResponse(
        id=load.id,
        tenant_id=load.tenant_id,
        broker_id=load.broker_id,
        broker_name=load.broker.name if load.broker else None,
        driver_id=load.driver_id,
        driver_name=load.driver.full_name if load.driver else None,
        reference_number=load.reference_number,
        status=load.status,
        board_position=load.board_position,
        origin_city=load.origin_city,
        origin_state=load.origin_state,
        origin_zip=load.origin_zip,
        pickup_at=load.pickup_at,
        destination_city=load.destination_city,
        destination_state=load.destination_state,
        destination_zip=load.destination_zip,
        delivery_at=load.delivery_at,
        equipment_type=load.equipment_type,
        commodity=load.commodity,
        weight_lbs=load.weight_lbs,
        loaded_miles=load.loaded_miles,
        rate_amount=load.rate_amount,
        fuel_surcharge=load.fuel_surcharge,
        total_revenue=load.rate_amount + load.fuel_surcharge,
        notes=load.notes,
        created_at=load.created_at,
    )


class DispatchService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = DispatchRepository(session)
        self.audit = AuditService(session)

    # --- Brokers ---
    async def create_broker(
        self,
        *,
        tenant_id: uuid.UUID,
        actor_id: uuid.UUID,
        payload: BrokerCreateRequest,
        request: Request,
    ) -> BrokerResponse:
        broker = BrokerModel(
            tenant_id=tenant_id,
            name=payload.name,
            mc_number=payload.mc_number,
            contact_name=payload.contact_name,
            contact_email=payload.contact_email,
            contact_phone=payload.contact_phone,
            payment_terms_days=payload.payment_terms_days,
            notes=payload.notes,
        )
        created = await self.repo.create_broker(broker)
        await self.audit.record_audit_log(
            action="dispatch.broker_created",
            actor_id=actor_id,
            tenant_id=tenant_id,
            target_type="broker",
            target_id=str(created.id),
            request=request,
        )
        await self.session.commit()
        return _to_broker_response(created)

    async def list_brokers(self, tenant_id: uuid.UUID) -> list[BrokerResponse]:
        brokers = await self.repo.list_brokers(tenant_id)
        return [_to_broker_response(b) for b in brokers]

    # --- Drivers ---
    async def create_driver(
        self,
        *,
        tenant_id: uuid.UUID,
        actor_id: uuid.UUID,
        payload: DriverCreateRequest,
        request: Request,
    ) -> DriverResponse:
        driver = DriverModel(
            tenant_id=tenant_id,
            full_name=payload.full_name,
            phone=payload.phone,
            email=payload.email,
            license_number=payload.license_number,
            truck_number=payload.truck_number,
            trailer_number=payload.trailer_number,
            equipment_type=payload.equipment_type,
            status=payload.status,
        )
        created = await self.repo.create_driver(driver)
        await self.audit.record_audit_log(
            action="dispatch.driver_created",
            actor_id=actor_id,
            tenant_id=tenant_id,
            target_type="driver",
            target_id=str(created.id),
            request=request,
        )
        await self.session.commit()
        return _to_driver_response(created)

    async def list_drivers(
        self, tenant_id: uuid.UUID, status: DriverStatus | None = None
    ) -> list[DriverResponse]:
        drivers = await self.repo.list_drivers(tenant_id, status=status)
        return [_to_driver_response(d) for d in drivers]

    # --- Loads ---
    async def create_load(
        self,
        *,
        tenant_id: uuid.UUID,
        actor_id: uuid.UUID,
        payload: LoadCreateRequest,
        request: Request,
    ) -> LoadResponse:
        tenant_res = await self.session.execute(
            select(TenantModel).where(TenantModel.id == tenant_id)
        )
        tenant = tenant_res.scalar_one_or_none()
        if tenant is not None and tenant.plan_tier == "free":
            now = datetime.now(UTC)
            month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
            count_res = await self.session.execute(
                select(func.count(LoadModel.id)).where(
                    LoadModel.tenant_id == tenant_id,
                    LoadModel.created_at >= month_start,
                )
            )
            monthly_count = int(count_res.scalar_one() or 0)
            if monthly_count >= 5:
                raise HTTPException(
                    status_code=status.HTTP_402_PAYMENT_REQUIRED,
                    detail="Free plan includes up to 5 loads per month. Upgrade to Solo ($19/mo) for unlimited loads.",
                )

        if payload.broker_id is not None:
            broker = await self.repo.get_broker(tenant_id, payload.broker_id)
            if broker is None:
                raise NotFoundError("Selected broker does not belong to your organization.")

        if payload.driver_id is not None:
            driver = await self.repo.get_driver(tenant_id, payload.driver_id)
            if driver is None:
                raise NotFoundError("Selected driver does not belong to your organization.")

        position = await self.repo.next_board_position(tenant_id, payload.status)
        load = LoadModel(
            tenant_id=tenant_id,
            broker_id=payload.broker_id,
            driver_id=payload.driver_id,
            created_by=actor_id,
            reference_number=payload.reference_number,
            status=payload.status,
            board_position=position,
            origin_city=payload.origin_city,
            origin_state=payload.origin_state,
            origin_zip=payload.origin_zip,
            pickup_at=payload.pickup_at,
            destination_city=payload.destination_city,
            destination_state=payload.destination_state,
            destination_zip=payload.destination_zip,
            delivery_at=payload.delivery_at,
            equipment_type=payload.equipment_type,
            commodity=payload.commodity,
            weight_lbs=payload.weight_lbs,
            loaded_miles=payload.loaded_miles,
            rate_amount=payload.rate_amount,
            fuel_surcharge=payload.fuel_surcharge,
            has_rate_con=payload.has_rate_con,
            has_bol=payload.has_bol,
            has_pod=payload.has_pod,
            notes=payload.notes,
        )
        created = await self.repo.create_load(load)
        await self.audit.record_audit_log(
            action="dispatch.load_created",
            actor_id=actor_id,
            tenant_id=tenant_id,
            target_type="load",
            target_id=str(created.id),
            request=request,
            metadata={"reference_number": created.reference_number},
        )
        await self.session.commit()
        return _to_load_response(created)

    async def list_loads(
        self, tenant_id: uuid.UUID, status: LoadStatus | None = None
    ) -> list[LoadResponse]:
        loads = await self.repo.list_loads(tenant_id, status=status)
        return [_to_load_response(item) for item in loads]

    async def move_load_on_board(
        self,
        *,
        tenant_id: uuid.UUID,
        actor_id: uuid.UUID,
        load_id: uuid.UUID,
        payload: LoadMoveBoardRequest,
        request: Request,
    ) -> LoadResponse:
        load = await self.repo.get_load(tenant_id, load_id)
        if load is None:
            raise NotFoundError("Load not found.")

        if payload.driver_id is not None:
            driver = await self.repo.get_driver(tenant_id, payload.driver_id)
            if driver is None:
                raise NotFoundError("Selected driver does not belong to your organization.")
            load.driver_id = payload.driver_id

        previous_status = load.status
        load.status = payload.status
        load.board_position = payload.board_position

        await self.audit.record_audit_log(
            action="dispatch.load_moved",
            actor_id=actor_id,
            tenant_id=tenant_id,
            target_type="load",
            target_id=str(load.id),
            request=request,
            metadata={
                "from_status": previous_status.value,
                "to_status": payload.status.value,
                "board_position": payload.board_position,
            },
        )
        await self.session.commit()
        refreshed = await self.repo.get_load(tenant_id, load.id)
        return _to_load_response(refreshed)  # type: ignore[arg-type]

    async def update_load(
        self,
        *,
        tenant_id: uuid.UUID,
        actor_id: uuid.UUID,
        load_id: uuid.UUID,
        payload: LoadUpdateRequest,
        request: Request,
    ) -> LoadResponse:
        load = await self.repo.get_load(tenant_id, load_id)
        if load is None:
            raise NotFoundError("Load not found.")

        updates = payload.model_dump(exclude_unset=True)
        for field, value in updates.items():
            setattr(load, field, value)

        await self.audit.record_audit_log(
            action="dispatch.load_updated",
            actor_id=actor_id,
            tenant_id=tenant_id,
            target_type="load",
            target_id=str(load.id),
            request=request,
            metadata={"updated_fields": list(updates.keys())},
        )
        await self.session.commit()
        refreshed = await self.repo.get_load(tenant_id, load.id)
        return _to_load_response(refreshed)  # type: ignore[arg-type]
