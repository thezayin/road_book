import uuid
from datetime import datetime
from decimal import Decimal
from enum import StrEnum

from sqlalchemy import (
    Boolean,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    func,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database.session import Base


class LoadStatus(StrEnum):
    NEW = "new"
    BOOKED = "booked"
    DISPATCHED = "dispatched"
    IN_TRANSIT = "in_transit"
    DELIVERED = "delivered"
    INVOICED = "invoiced"
    PAID = "paid"
    CANCELLED = "cancelled"


class DriverStatus(StrEnum):
    AVAILABLE = "available"
    ON_LOAD = "on_load"
    OFF_DUTY = "off_duty"
    INACTIVE = "inactive"


class BrokerModel(Base):
    __tablename__ = "brokers"
    __table_args__ = (Index("ix_brokers_tenant_name", "tenant_id", "name"),)

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("tenants.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    mc_number: Mapped[str | None] = mapped_column(String(64), nullable=True)
    contact_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    contact_email: Mapped[str | None] = mapped_column(String(320), nullable=True)
    contact_phone: Mapped[str | None] = mapped_column(String(64), nullable=True)
    payment_terms_days: Mapped[int] = mapped_column(Integer, default=30, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    loads: Mapped[list["LoadModel"]] = relationship(back_populates="broker")


class DriverModel(Base):
    __tablename__ = "drivers"
    __table_args__ = (Index("ix_drivers_tenant_status", "tenant_id", "status"),)

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("tenants.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    phone: Mapped[str | None] = mapped_column(String(64), nullable=True)
    email: Mapped[str | None] = mapped_column(String(320), nullable=True)
    license_number: Mapped[str | None] = mapped_column(String(128), nullable=True)
    truck_number: Mapped[str | None] = mapped_column(String(64), nullable=True)
    trailer_number: Mapped[str | None] = mapped_column(String(64), nullable=True)
    equipment_type: Mapped[str] = mapped_column(String(64), default="dry_van", nullable=False)
    status: Mapped[DriverStatus] = mapped_column(
        Enum(DriverStatus, name="driver_status"),
        default=DriverStatus.AVAILABLE,
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    loads: Mapped[list["LoadModel"]] = relationship(back_populates="driver")


class LoadModel(Base):
    __tablename__ = "loads"
    __table_args__ = (
        Index("ix_loads_tenant_status_pos", "tenant_id", "status", "board_position"),
        Index("ix_loads_tenant_ref", "tenant_id", "reference_number"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("tenants.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    broker_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("brokers.id", ondelete="SET NULL"),
        nullable=True,
    )
    driver_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("drivers.id", ondelete="SET NULL"),
        nullable=True,
    )
    created_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    reference_number: Mapped[str] = mapped_column(String(128), nullable=False)
    status: Mapped[LoadStatus] = mapped_column(
        Enum(LoadStatus, name="load_status"),
        default=LoadStatus.NEW,
        nullable=False,
    )
    board_position: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    # Route & Schedule
    origin_city: Mapped[str] = mapped_column(String(128), nullable=False)
    origin_state: Mapped[str] = mapped_column(String(32), nullable=False)
    origin_zip: Mapped[str | None] = mapped_column(String(20), nullable=True)
    pickup_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    destination_city: Mapped[str] = mapped_column(String(128), nullable=False)
    destination_state: Mapped[str] = mapped_column(String(32), nullable=False)
    destination_zip: Mapped[str | None] = mapped_column(String(20), nullable=True)
    delivery_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # Freight & Financials
    equipment_type: Mapped[str] = mapped_column(String(64), default="dry_van", nullable=False)
    commodity: Mapped[str | None] = mapped_column(String(255), nullable=True)
    weight_lbs: Mapped[int | None] = mapped_column(Integer, nullable=True)
    loaded_miles: Mapped[int | None] = mapped_column(Integer, nullable=True)
    rate_amount: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), default=Decimal("0.00"), nullable=False
    )
    fuel_surcharge: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), default=Decimal("0.00"), nullable=False
    )
    has_rate_con: Mapped[bool] = mapped_column(
        Boolean, default=True, server_default="true", nullable=False
    )
    has_bol: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default="false", nullable=False
    )
    has_pod: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default="false", nullable=False
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    broker: Mapped["BrokerModel | None"] = relationship(back_populates="loads")
    driver: Mapped["DriverModel | None"] = relationship(back_populates="loads")
