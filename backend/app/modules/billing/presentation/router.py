import hashlib
import hmac
import json
import logging
import time
import uuid
from datetime import UTC, datetime

import httpx
from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config.settings import get_settings
from app.core.database.models.dispatch import LoadModel
from app.core.database.models.identity import TenantModel, TenantRole
from app.core.database.session import get_db_session
from app.core.security.audit import AuditService
from app.core.security.auth import AuthenticatedUser, get_current_user, require_tenant_roles
from app.core.services.mailer import MailDeliveryError, send_transactional_email

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/billing", tags=["Billing"])
settings = get_settings()

CURRENCY_SYMBOLS = {
    "usd": "$",
    "gbp": "£",
    "eur": "€",
}

PLAN_CATALOG = [
    {
        "id": "free",
        "name": "Free",
        "price_usd": 0,
        "currency": "usd",
        "formatted_price": "$0",
        "monthly_load_limit": 5,
        "max_users": 1,
        "features": [
            "Up to 5 loads per month",
            "AI rate confirmation extraction",
            "Printable carrier invoice snapshots",
        ],
    },
    {
        "id": "solo",
        "name": "Solo",
        "price_usd": 19,
        "currency": "usd",
        "formatted_price": "$19",
        "monthly_load_limit": None,
        "max_users": 1,
        "badge": "Most popular",
        "features": [
            "Unlimited loads",
            "RC / BOL / POD paperwork checklist",
            "Driver & carrier settlement statements",
        ],
    },
    {
        "id": "agency",
        "name": "Agency",
        "price_usd": 49,
        "currency": "usd",
        "formatted_price": "$49",
        "monthly_load_limit": None,
        "max_users": 5,
        "features": [
            "Up to 5 dispatchers / team members",
            "Multiple carriers & split-fee defaults",
            "Priority rate-con parsing",
        ],
    },
    {
        "id": "team",
        "name": "Team",
        "price_usd": 99,
        "currency": "usd",
        "formatted_price": "$99",
        "monthly_load_limit": None,
        "max_users": 15,
        "features": [
            "Up to 15 users",
            "Full GDPR JSON & audit log exports",
            "Priority onboarding & support",
        ],
    },
]

_PRICE_CACHE: dict[str, tuple[float, list[dict]]] = {}


def _format_minor_amount(unit_amount: int, currency: str) -> str:
    symbol = CURRENCY_SYMBOLS.get(currency.lower(), f"{currency.upper()} ")
    major = unit_amount / 100
    if unit_amount % 100 == 0:
        return f"{symbol}{int(major)}"
    return f"{symbol}{major:.2f}"


async def _resolve_live_plans() -> list[dict]:
    active_settings = settings if settings.STRIPE_SECRET_KEY else get_settings()
    price_map = {
        "solo": active_settings.STRIPE_PRICE_SOLO,
        "agency": active_settings.STRIPE_PRICE_AGENCY,
        "team": active_settings.STRIPE_PRICE_TEAM,
    }
    cache_key = f"{active_settings.STRIPE_SECRET_KEY[:12]}:{','.join(price_map.values())}"
    cached = _PRICE_CACHE.get(cache_key)
    if cached and (time.time() - cached[0]) < 60:
        return cached[1]

    plans = [dict(item) for item in PLAN_CATALOG]
    if not active_settings.STRIPE_SECRET_KEY or not any(price_map.values()):
        return plans

    detected_currency: str | None = None
    async with httpx.AsyncClient(timeout=8.0) as client:
        for plan in plans:
            price_id = price_map.get(str(plan["id"]))
            if not price_id:
                continue
            try:
                resp = await client.get(
                    f"https://api.stripe.com/v1/prices/{price_id}",
                    headers={"Authorization": f"Bearer {active_settings.STRIPE_SECRET_KEY}"},
                )
                if resp.status_code == 200:
                    data = resp.json()
                    unit_amount = data.get("unit_amount")
                    currency = str(data.get("currency") or "usd").lower()
                    if isinstance(unit_amount, int):
                        detected_currency = currency
                        plan["currency"] = currency
                        plan["unit_amount"] = unit_amount
                        plan["formatted_price"] = _format_minor_amount(unit_amount, currency)
            except Exception as exc:
                logger.warning("Failed to fetch Stripe price %s: %s", price_id, exc)

    if detected_currency:
        for plan in plans:
            if plan["id"] == "free":
                plan["currency"] = detected_currency
                plan["formatted_price"] = _format_minor_amount(0, detected_currency)

    _PRICE_CACHE[cache_key] = (time.time(), plans)
    return plans


class CheckoutRequest(BaseModel):
    plan_id: str = Field(pattern="^(solo|agency|team)$")


@router.get("/plans")
async def list_public_plans() -> dict:
    plans = await _resolve_live_plans()
    return {"plans": plans}


@router.get("/subscription")
async def get_workspace_subscription(
    current_user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> dict:
    tenant_res = await session.execute(
        select(TenantModel).where(TenantModel.id == current_user.tenant_id)
    )
    tenant = tenant_res.scalar_one()

    now = datetime.now(UTC)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    count_res = await session.execute(
        select(func.count(LoadModel.id)).where(
            LoadModel.tenant_id == tenant.id,
            LoadModel.created_at >= month_start,
        )
    )
    loads_used = int(count_res.scalar_one() or 0)
    monthly_limit = 5 if tenant.plan_tier == "free" else None
    plans = await _resolve_live_plans()

    return {
        "plan_tier": tenant.plan_tier,
        "subscription_status": tenant.subscription_status,
        "loads_used_this_month": loads_used,
        "monthly_load_limit": monthly_limit,
        "stripe_configured": bool(settings.STRIPE_SECRET_KEY),
        "plans": plans,
    }


@router.post("/checkout")
async def create_stripe_checkout_session(
    payload: CheckoutRequest,
    request: Request,
    current_user: AuthenticatedUser = Depends(
        require_tenant_roles(TenantRole.OWNER, TenantRole.ADMIN)
    ),
    session: AsyncSession = Depends(get_db_session),
) -> dict:
    active_settings = settings if settings.STRIPE_SECRET_KEY else get_settings()
    price_map = {
        "solo": active_settings.STRIPE_PRICE_SOLO,
        "agency": active_settings.STRIPE_PRICE_AGENCY,
        "team": active_settings.STRIPE_PRICE_TEAM,
    }
    price_id = price_map.get(payload.plan_id, "")
    if not active_settings.STRIPE_SECRET_KEY or not price_id:
        return {
            "checkout_configured": False,
            "checkout_url": None,
            "message": "Stripe keys are not configured yet. Add STRIPE_SECRET_KEY and STRIPE_PRICE_* in backend/.env to enable live checkout.",
        }

    form_data = {
        "mode": "subscription",
        "success_url": f"{active_settings.FRONTEND_BASE_URL}/dashboard?billing=success&plan={payload.plan_id}",
        "cancel_url": f"{active_settings.FRONTEND_BASE_URL}/pricing?billing=canceled",
        "client_reference_id": str(current_user.tenant_id),
        "customer_email": current_user.email,
        "line_items[0][price]": price_id,
        "line_items[0][quantity]": "1",
        "metadata[tenant_id]": str(current_user.tenant_id),
        "metadata[plan_id]": payload.plan_id,
    }

    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.post(
            "https://api.stripe.com/v1/checkout/sessions",
            data=form_data,
            headers={"Authorization": f"Bearer {active_settings.STRIPE_SECRET_KEY}"},
        )

    if resp.status_code >= 400:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Stripe checkout session could not be created.",
        )

    data = resp.json()
    audit = AuditService(session)
    await audit.record_audit_log(
        action="billing.checkout_initiated",
        actor_id=current_user.id,
        tenant_id=current_user.tenant_id,
        target_type="tenant",
        target_id=str(current_user.tenant_id),
        request=request,
        metadata={"plan_id": payload.plan_id},
    )
    await session.commit()

    return {
        "checkout_configured": True,
        "checkout_url": data.get("url"),
    }


@router.post("/portal")
async def create_stripe_customer_portal_session(
    request: Request,
    current_user: AuthenticatedUser = Depends(
        require_tenant_roles(TenantRole.OWNER, TenantRole.ADMIN)
    ),
    session: AsyncSession = Depends(get_db_session),
) -> dict:
    active_settings = settings if settings.STRIPE_SECRET_KEY else get_settings()
    if not active_settings.STRIPE_SECRET_KEY:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Stripe is not configured yet.",
        )

    tenant_res = await session.execute(
        select(TenantModel).where(TenantModel.id == current_user.tenant_id)
    )
    tenant = tenant_res.scalar_one()
    if not tenant.stripe_customer_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No Stripe customer linked to this workspace yet.",
        )

    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.post(
            "https://api.stripe.com/v1/billing_portal/sessions",
            data={
                "customer": tenant.stripe_customer_id,
                "return_url": f"{active_settings.FRONTEND_BASE_URL}/dashboard",
            },
            headers={"Authorization": f"Bearer {active_settings.STRIPE_SECRET_KEY}"},
        )

    if resp.status_code >= 400:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Stripe billing portal session could not be created.",
        )

    data = resp.json()
    audit = AuditService(session)
    await audit.record_audit_log(
        action="billing.portal_opened",
        actor_id=current_user.id,
        tenant_id=current_user.tenant_id,
        target_type="tenant",
        target_id=str(current_user.tenant_id),
        request=request,
    )
    await session.commit()

    return {"portal_url": data.get("url")}


class SendInvoiceEmailRequest(BaseModel):
    recipient_email: str = Field(min_length=3, max_length=320)
    invoice_number: str = Field(min_length=1, max_length=128)
    load_reference: str = Field(min_length=1, max_length=128)
    broker_name: str = Field(min_length=1, max_length=255)
    route_summary: str = Field(min_length=1, max_length=255)
    total_amount: str = Field(min_length=1, max_length=64)
    status_label: str = Field(default="Invoiced", max_length=64)
    notes: str | None = Field(default=None, max_length=1000)


class SendSettlementEmailRequest(BaseModel):
    recipient_email: str = Field(min_length=3, max_length=320)
    settlement_number: str = Field(min_length=1, max_length=128)
    load_reference: str = Field(min_length=1, max_length=128)
    driver_or_carrier_name: str = Field(min_length=1, max_length=255)
    route_summary: str = Field(min_length=1, max_length=255)
    gross_amount: str = Field(min_length=1, max_length=64)
    net_payout: str = Field(min_length=1, max_length=64)
    notes: str | None = Field(default=None, max_length=1000)


@router.post("/send-invoice")
async def send_invoice_email(
    payload: SendInvoiceEmailRequest,
    request: Request,
    current_user: AuthenticatedUser = Depends(
        require_tenant_roles(TenantRole.OWNER, TenantRole.ADMIN, TenantRole.DISPATCHER)
    ),
    session: AsyncSession = Depends(get_db_session),
) -> dict:
    subject = f"Carrier Invoice {payload.invoice_number} · Load {payload.load_reference} ({payload.total_amount})"
    text_body = (
        f"Invoice: {payload.invoice_number}\n"
        f"Load Reference: {payload.load_reference}\n"
        f"Broker: {payload.broker_name}\n"
        f"Route: {payload.route_summary}\n"
        f"Status: {payload.status_label}\n"
        f"Total Amount: {payload.total_amount}\n"
        + (f"Notes: {payload.notes}\n" if payload.notes else "")
    )
    html_body = (
        f"<h2>Carrier Invoice {payload.invoice_number}</h2>"
        f"<p><strong>Load Reference:</strong> {payload.load_reference}</p>"
        f"<p><strong>Broker:</strong> {payload.broker_name}</p>"
        f"<p><strong>Route:</strong> {payload.route_summary}</p>"
        f"<p><strong>Status:</strong> {payload.status_label}</p>"
        f"<p><strong>Total Amount:</strong> {payload.total_amount}</p>"
        + (f"<p><strong>Notes:</strong> {payload.notes}</p>" if payload.notes else "")
    )

    try:
        provider = await send_transactional_email(
            recipient_email=payload.recipient_email,
            subject=subject,
            html_body=html_body,
            text_body=text_body,
        )
    except MailDeliveryError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc

    audit = AuditService(session)
    await audit.record_audit_log(
        action="billing.invoice_emailed",
        actor_id=current_user.id,
        tenant_id=current_user.tenant_id,
        target_type="invoice",
        target_id=payload.invoice_number,
        request=request,
        metadata={"recipient": payload.recipient_email, "provider": provider},
    )
    await session.commit()
    return {"sent": True, "provider": provider, "recipient": payload.recipient_email}


@router.post("/send-settlement")
async def send_settlement_email(
    payload: SendSettlementEmailRequest,
    request: Request,
    current_user: AuthenticatedUser = Depends(
        require_tenant_roles(TenantRole.OWNER, TenantRole.ADMIN, TenantRole.DISPATCHER)
    ),
    session: AsyncSession = Depends(get_db_session),
) -> dict:
    subject = f"Settlement Statement {payload.settlement_number} · Load {payload.load_reference} (Net {payload.net_payout})"
    text_body = (
        f"Settlement: {payload.settlement_number}\n"
        f"Load Reference: {payload.load_reference}\n"
        f"Recipient: {payload.driver_or_carrier_name}\n"
        f"Route: {payload.route_summary}\n"
        f"Gross Rate: {payload.gross_amount}\n"
        f"Net Settlement Payout: {payload.net_payout}\n"
        + (f"Notes: {payload.notes}\n" if payload.notes else "")
    )
    html_body = (
        f"<h2>Settlement Statement {payload.settlement_number}</h2>"
        f"<p><strong>Load Reference:</strong> {payload.load_reference}</p>"
        f"<p><strong>Recipient:</strong> {payload.driver_or_carrier_name}</p>"
        f"<p><strong>Route:</strong> {payload.route_summary}</p>"
        f"<p><strong>Gross Rate:</strong> {payload.gross_amount}</p>"
        f"<p><strong>Net Settlement Payout:</strong> {payload.net_payout}</p>"
        + (f"<p><strong>Notes:</strong> {payload.notes}</p>" if payload.notes else "")
    )

    try:
        provider = await send_transactional_email(
            recipient_email=payload.recipient_email,
            subject=subject,
            html_body=html_body,
            text_body=text_body,
        )
    except MailDeliveryError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc

    audit = AuditService(session)
    await audit.record_audit_log(
        action="billing.settlement_emailed",
        actor_id=current_user.id,
        tenant_id=current_user.tenant_id,
        target_type="settlement",
        target_id=payload.settlement_number,
        request=request,
        metadata={"recipient": payload.recipient_email, "provider": provider},
    )
    await session.commit()
    return {"sent": True, "provider": provider, "recipient": payload.recipient_email}


def _verify_stripe_signature(payload_bytes: bytes, sig_header: str, secret: str) -> bool:
    parts = dict(item.split("=", 1) for item in sig_header.split(",") if "=" in item)
    timestamp = parts.get("t")
    signature = parts.get("v1")
    if not timestamp or not signature:
        return False
    if abs(time.time() - int(timestamp)) > 300:
        return False
    signed_payload = f"{timestamp}.".encode() + payload_bytes
    expected = hmac.new(secret.encode(), signed_payload, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


@router.post("/webhook")
async def stripe_webhook(
    request: Request,
    stripe_signature: str | None = Header(default=None, alias="Stripe-Signature"),
    session: AsyncSession = Depends(get_db_session),
) -> dict:
    raw_body = await request.body()
    if settings.STRIPE_WEBHOOK_SECRET and (
        not stripe_signature
        or not _verify_stripe_signature(raw_body, stripe_signature, settings.STRIPE_WEBHOOK_SECRET)
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid Stripe webhook signature.",
        )

    event = json.loads(raw_body.decode("utf-8"))
    event_type = event.get("type", "")
    obj = event.get("data", {}).get("object", {})
    metadata = obj.get("metadata") or {}
    tenant_id_str = metadata.get("tenant_id") or obj.get("client_reference_id")

    if tenant_id_str:
        try:
            tenant_uuid = uuid.UUID(tenant_id_str)
        except ValueError:
            return {"received": True}

        res = await session.execute(select(TenantModel).where(TenantModel.id == tenant_uuid))
        tenant = res.scalar_one_or_none()
        if tenant is not None:
            if event_type == "checkout.session.completed":
                plan_id = metadata.get("plan_id", "solo")
                if plan_id in {"solo", "agency", "team"}:
                    tenant.plan_tier = plan_id
                tenant.subscription_status = "active"
                if obj.get("customer"):
                    tenant.stripe_customer_id = str(obj["customer"])
                if obj.get("subscription"):
                    tenant.stripe_subscription_id = str(obj["subscription"])
            elif event_type == "customer.subscription.updated":
                sub_status = str(obj.get("status") or "active")
                tenant.subscription_status = sub_status
                price_id = (obj.get("items") or {}).get("data", [{}])[0].get("price", {}).get("id")
                reverse_plan_map = {
                    v: k
                    for k, v in {
                        "solo": settings.STRIPE_PRICE_SOLO,
                        "agency": settings.STRIPE_PRICE_AGENCY,
                        "team": settings.STRIPE_PRICE_TEAM,
                    }.items()
                    if v
                }
                if price_id in reverse_plan_map:
                    tenant.plan_tier = reverse_plan_map[price_id]
                if sub_status in {"canceled", "unpaid"}:
                    tenant.plan_tier = "free"
            elif event_type == "customer.subscription.deleted":
                tenant.plan_tier = "free"
                tenant.subscription_status = "canceled"

            audit = AuditService(session)
            await audit.record_audit_log(
                action=f"billing.{event_type}",
                tenant_id=tenant.id,
                target_type="tenant",
                target_id=str(tenant.id),
                request=request,
                metadata={"plan_tier": tenant.plan_tier},
            )
            await session.commit()

    return {"received": True}
