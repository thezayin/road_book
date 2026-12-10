import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database.models.dispatch import (
    BrokerModel,
    DriverModel,
    DriverStatus,
    LoadModel,
    LoadStatus,
)


class DispatchRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    # --- Brokers ---
    async def create_broker(self, broker: BrokerModel) -> BrokerModel:
        self.session.add(broker)
        await self.session.flush()
        return broker

    async def list_brokers(self, tenant_id: uuid.UUID) -> list[BrokerModel]:
        result = await self.session.execute(
            select(BrokerModel)
            .where(BrokerModel.tenant_id == tenant_id)
            .order_by(BrokerModel.name.asc())
        )
        return list(result.scalars().all())

    async def get_broker(self, tenant_id: uuid.UUID, broker_id: uuid.UUID) -> BrokerModel | None:
        result = await self.session.execute(
            select(BrokerModel).where(
                BrokerModel.tenant_id == tenant_id,
                BrokerModel.id == broker_id,
            )
        )
        return result.scalar_one_or_none()

    # --- Drivers ---
    async def create_driver(self, driver: DriverModel) -> DriverModel:
        self.session.add(driver)
        await self.session.flush()
        return driver

    async def list_drivers(
        self, tenant_id: uuid.UUID, status: DriverStatus | None = None
    ) -> list[DriverModel]:
        stmt = (
            select(DriverModel)
            .where(DriverModel.tenant_id == tenant_id)
            .order_by(DriverModel.full_name.asc())
        )
        if status is not None:
            stmt = stmt.where(DriverModel.status == status)
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def get_driver(self, tenant_id: uuid.UUID, driver_id: uuid.UUID) -> DriverModel | None:
        result = await self.session.execute(
            select(DriverModel).where(
                DriverModel.tenant_id == tenant_id,
                DriverModel.id == driver_id,
            )
        )
        return result.scalar_one_or_none()

    # --- Loads ---
    async def next_board_position(self, tenant_id: uuid.UUID, status: LoadStatus) -> int:
        result = await self.session.execute(
            select(func.coalesce(func.max(LoadModel.board_position), -1)).where(
                LoadModel.tenant_id == tenant_id,
                LoadModel.status == status,
            )
        )
        return int(result.scalar_one()) + 1

    async def create_load(self, load: LoadModel) -> LoadModel:
        self.session.add(load)
        await self.session.flush()
        return await self.get_load(load.tenant_id, load.id)  # type: ignore[return-value]

    async def get_load(self, tenant_id: uuid.UUID, load_id: uuid.UUID) -> LoadModel | None:
        result = await self.session.execute(
            select(LoadModel)
            .options(selectinload(LoadModel.broker), selectinload(LoadModel.driver))
            .execution_options(populate_existing=True)
            .where(
                LoadModel.tenant_id == tenant_id,
                LoadModel.id == load_id,
            )
        )
        return result.scalar_one_or_none()

    async def list_loads(
        self, tenant_id: uuid.UUID, status: LoadStatus | None = None
    ) -> list[LoadModel]:
        stmt = (
            select(LoadModel)
            .options(selectinload(LoadModel.broker), selectinload(LoadModel.driver))
            .where(LoadModel.tenant_id == tenant_id)
            .order_by(
                LoadModel.status.asc(), LoadModel.board_position.asc(), LoadModel.created_at.desc()
            )
        )
        if status is not None:
            stmt = stmt.where(LoadModel.status == status)
        result = await self.session.execute(stmt)
        return list(result.scalars().all())
