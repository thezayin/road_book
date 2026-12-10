import hashlib
import hmac
import json
import time
import uuid

import jwt
import pytest
from httpx import ASGITransport, AsyncClient

from app.core.config.settings import get_settings
from app.main import app

settings = get_settings()
TEST_JWT_SECRET = "roadbook-test-secret-key-with-32-bytes-minimum"
TEST_WEBHOOK_SECRET = "whsec_test_roadbook_secret_123456"


def _make_token(sub: str, email: str) -> str:
    now = int(time.time())
    payload = {
        "sub": sub,
        "email": email,
        "aud": "authenticated",
        "iat": now,
        "exp": now + 3600,
    }
    return jwt.encode(payload, TEST_JWT_SECRET, algorithm="HS256")


def _sign_stripe_payload(raw_bytes: bytes, secret: str) -> str:
    ts = int(time.time())
    signed = f"{ts}.".encode() + raw_bytes
    sig = hmac.new(secret.encode(), signed, hashlib.sha256).hexdigest()
    return f"t={ts},v1={sig}"


@pytest.mark.asyncio
async def test_billing_plans_free_quota_and_stripe_webhook(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "SUPABASE_JWT_SECRET", TEST_JWT_SECRET)
    monkeypatch.setattr("app.core.security.auth.settings.SUPABASE_JWT_SECRET", TEST_JWT_SECRET)
    monkeypatch.setattr(
        "app.modules.billing.presentation.router.settings.STRIPE_WEBHOOK_SECRET",
        TEST_WEBHOOK_SECRET,
    )

    sub = f"supa-bill-{uuid.uuid4().hex[:8]}"
    email = f"billing-{uuid.uuid4().hex[:6]}@roadbook.test"
    token = _make_token(sub, email)
    headers = {"Authorization": f"Bearer {token}"}

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # 1. Public plans catalog
        plans_res = await client.get("/api/v1/billing/plans")
        assert plans_res.status_code == 200
        plans = plans_res.json()["plans"]
        assert [p["id"] for p in plans] == ["free", "solo", "agency", "team"]
        assert [p["price_usd"] for p in plans] == [0, 19, 49, 99]

        # 2. Sync new Free-tier tenant
        sync_res = await client.post(
            "/api/v1/auth/sync",
            json={"full_name": "Billing Tester", "company_name": "Solo Freight LLC"},
            headers=headers,
        )
        assert sync_res.status_code == 200
        tenant_id = sync_res.json()["tenant"]["id"]

        sub_res = await client.get("/api/v1/billing/subscription", headers=headers)
        assert sub_res.status_code == 200
        assert sub_res.json()["plan_tier"] == "free"
        assert sub_res.json()["monthly_load_limit"] == 5

        # 3. Create 5 loads on Free tier (all succeed), 6th returns HTTP 402
        for idx in range(5):
            r = await client.post(
                "/api/v1/dispatch/loads",
                json={
                    "reference_number": f"FREE-{idx}-{uuid.uuid4().hex[:4]}",
                    "origin_city": "Dallas",
                    "origin_state": "TX",
                    "destination_city": "Austin",
                    "destination_state": "TX",
                    "rate_amount": "900.00",
                    "fuel_surcharge": "100.00",
                },
                headers=headers,
            )
            assert r.status_code == 201

        blocked_res = await client.post(
            "/api/v1/dispatch/loads",
            json={
                "reference_number": f"FREE-6-{uuid.uuid4().hex[:4]}",
                "origin_city": "Dallas",
                "origin_state": "TX",
                "destination_city": "Austin",
                "destination_state": "TX",
                "rate_amount": "900.00",
                "fuel_surcharge": "100.00",
            },
            headers=headers,
        )
        assert blocked_res.status_code == 402
        assert "5 loads per month" in blocked_res.json()["detail"]

        # 4. Reject forged Stripe webhook signature
        checkout_event = {
            "type": "checkout.session.completed",
            "data": {
                "object": {
                    "client_reference_id": tenant_id,
                    "customer": "cus_test_123",
                    "subscription": "sub_test_123",
                    "metadata": {"tenant_id": tenant_id, "plan_id": "solo"},
                }
            },
        }
        raw_payload = json.dumps(checkout_event).encode("utf-8")

        bad_wh = await client.post(
            "/api/v1/billing/webhook",
            content=raw_payload,
            headers={"Stripe-Signature": "t=1700000000,v1=invalid"},
        )
        assert bad_wh.status_code == 400

        # 5. Valid HMAC webhook upgrades tenant to Solo and unlocks 6th load
        valid_sig = _sign_stripe_payload(raw_payload, TEST_WEBHOOK_SECRET)
        ok_wh = await client.post(
            "/api/v1/billing/webhook",
            content=raw_payload,
            headers={"Stripe-Signature": valid_sig},
        )
        assert ok_wh.status_code == 200

        sub_after = await client.get("/api/v1/billing/subscription", headers=headers)
        assert sub_after.status_code == 200
        assert sub_after.json()["plan_tier"] == "solo"
        assert sub_after.json()["monthly_load_limit"] is None

        sixth_load = await client.post(
            "/api/v1/dispatch/loads",
            json={
                "reference_number": f"SOLO-6-{uuid.uuid4().hex[:4]}",
                "origin_city": "Dallas",
                "origin_state": "TX",
                "destination_city": "Houston",
                "destination_state": "TX",
                "rate_amount": "1200.00",
                "fuel_surcharge": "150.00",
            },
            headers=headers,
        )
        assert sixth_load.status_code == 201


@pytest.mark.asyncio
async def test_invoice_settlement_emails_and_team_invites(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "SUPABASE_JWT_SECRET", TEST_JWT_SECRET)
    monkeypatch.setattr("app.core.security.auth.settings.SUPABASE_JWT_SECRET", TEST_JWT_SECRET)
    monkeypatch.setattr(
        "app.modules.billing.presentation.router.settings.STRIPE_WEBHOOK_SECRET",
        TEST_WEBHOOK_SECRET,
    )

    sub = f"supa-team-{uuid.uuid4().hex[:8]}"
    email = f"team-{uuid.uuid4().hex[:6]}@roadbook.test"
    token = _make_token(sub, email)
    headers = {"Authorization": f"Bearer {token}"}

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        sync_res = await client.post(
            "/api/v1/auth/sync",
            json={"full_name": "Ops Lead", "company_name": "Agency Fleet LLC"},
            headers=headers,
        )
        assert sync_res.status_code == 200
        tenant_id = sync_res.json()["tenant"]["id"]

        # Unconfigured mailer returns 503
        unconfigured_inv = await client.post(
            "/api/v1/billing/send-invoice",
            json={
                "recipient_email": "broker@freight.test",
                "invoice_number": "INV-1001",
                "load_reference": "LD-1001",
                "broker_name": "Apex Broker",
                "route_summary": "Chicago, IL -> Atlanta, GA",
                "total_amount": "$2,400",
            },
            headers=headers,
        )
        assert unconfigured_inv.status_code == 503

        async def _fake_send(**kwargs: object) -> str:
            return "brevo"

        monkeypatch.setattr(
            "app.modules.billing.presentation.router.send_transactional_email",
            _fake_send,
        )
        monkeypatch.setattr(
            "app.modules.auth.domain.service.send_transactional_email",
            _fake_send,
        )

        sent_inv = await client.post(
            "/api/v1/billing/send-invoice",
            json={
                "recipient_email": "broker@freight.test",
                "invoice_number": "INV-1001",
                "load_reference": "LD-1001",
                "broker_name": "Apex Broker",
                "route_summary": "Chicago, IL -> Atlanta, GA",
                "total_amount": "$2,400",
            },
            headers=headers,
        )
        assert sent_inv.status_code == 200
        assert sent_inv.json()["sent"] is True

        sent_stl = await client.post(
            "/api/v1/billing/send-settlement",
            json={
                "recipient_email": "driver@freight.test",
                "settlement_number": "STL-1001",
                "load_reference": "LD-1001",
                "driver_or_carrier_name": "John Driver",
                "route_summary": "Chicago, IL -> Atlanta, GA",
                "gross_amount": "$2,400",
                "net_payout": "$1,895",
            },
            headers=headers,
        )
        assert sent_stl.status_code == 200
        assert sent_stl.json()["sent"] is True

        # Team roster on free tier has 1 seat limit; inviting on free tier returns 403
        roster_free = await client.get("/api/v1/auth/team", headers=headers)
        assert roster_free.status_code == 200
        assert roster_free.json()["seat_limit"] == 1
        assert roster_free.json()["active_seats"] == 1

        blocked_invite = await client.post(
            "/api/v1/auth/invite",
            json={"email": "dispatcher@freight.test", "role": "dispatcher"},
            headers=headers,
        )
        assert blocked_invite.status_code == 403

        # Upgrade tenant to agency tier (5 seats) via webhook and invite succeeds
        wh_payload = json.dumps(
            {
                "type": "checkout.session.completed",
                "data": {
                    "object": {
                        "client_reference_id": tenant_id,
                        "customer": "cus_agency_1",
                        "subscription": "sub_agency_1",
                        "metadata": {"tenant_id": tenant_id, "plan_id": "agency"},
                    }
                },
            }
        ).encode("utf-8")
        sig = _sign_stripe_payload(wh_payload, TEST_WEBHOOK_SECRET)
        wh_res = await client.post(
            "/api/v1/billing/webhook",
            content=wh_payload,
            headers={"Stripe-Signature": sig},
        )
        assert wh_res.status_code == 200

        roster_agency = await client.get("/api/v1/auth/team", headers=headers)
        assert roster_agency.status_code == 200
        assert roster_agency.json()["seat_limit"] == 5

        ok_invite = await client.post(
            "/api/v1/auth/invite",
            json={"email": "dispatcher@freight.test", "role": "dispatcher"},
            headers=headers,
        )
        assert ok_invite.status_code == 200
        assert ok_invite.json()["invited"] is True
