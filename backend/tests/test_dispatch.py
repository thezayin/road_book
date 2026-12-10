import time
import uuid

import jwt
import pytest
from httpx import ASGITransport, AsyncClient

from app.core.config.settings import get_settings
from app.main import app

settings = get_settings()
TEST_JWT_SECRET = "roadbook-test-secret-key-with-32-bytes-minimum"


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


@pytest.mark.asyncio
async def test_dispatch_tenant_isolation_and_kanban_moves(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "SUPABASE_JWT_SECRET", TEST_JWT_SECRET)
    monkeypatch.setattr("app.core.security.auth.settings.SUPABASE_JWT_SECRET", TEST_JWT_SECRET)

    tenant_a_token = _make_token(
        f"supa-a-{uuid.uuid4().hex[:8]}", f"a-{uuid.uuid4().hex[:6]}@fleet-a.test"
    )
    tenant_b_token = _make_token(
        f"supa-b-{uuid.uuid4().hex[:8]}", f"b-{uuid.uuid4().hex[:6]}@fleet-b.test"
    )

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        assert (
            await client.post(
                "/api/v1/auth/sync",
                json={"full_name": "Alice Owner", "company_name": "Alpha Logistics"},
                headers={"Authorization": f"Bearer {tenant_a_token}"},
            )
        ).status_code == 200
        assert (
            await client.post(
                "/api/v1/auth/sync",
                json={"full_name": "Bob Owner", "company_name": "Bravo Carriers"},
                headers={"Authorization": f"Bearer {tenant_b_token}"},
            )
        ).status_code == 200

        # Tenant A creates broker, driver, and load
        broker_res = await client.post(
            "/api/v1/dispatch/brokers",
            json={"name": "TQL Freight", "mc_number": "MC-322572"},
            headers={"Authorization": f"Bearer {tenant_a_token}"},
        )
        assert broker_res.status_code == 201
        broker_id = broker_res.json()["id"]

        driver_res = await client.post(
            "/api/v1/dispatch/drivers",
            json={"full_name": "Marcus Vance", "truck_number": "TRK-104"},
            headers={"Authorization": f"Bearer {tenant_a_token}"},
        )
        assert driver_res.status_code == 201
        driver_id = driver_res.json()["id"]

        load_res = await client.post(
            "/api/v1/dispatch/loads",
            json={
                "reference_number": "LD-9001",
                "broker_id": broker_id,
                "origin_city": "Dallas",
                "origin_state": "TX",
                "destination_city": "Atlanta",
                "destination_state": "GA",
                "rate_amount": "2450.00",
                "fuel_surcharge": "350.00",
            },
            headers={"Authorization": f"Bearer {tenant_a_token}"},
        )
        assert load_res.status_code == 201
        load_data = load_res.json()
        load_id = load_data["id"]
        assert load_data["total_revenue"] == "2800.00"

        # Tenant B cannot see or move Tenant A's load
        tenant_b_loads = await client.get(
            "/api/v1/dispatch/loads",
            headers={"Authorization": f"Bearer {tenant_b_token}"},
        )
        assert tenant_b_loads.status_code == 200
        assert tenant_b_loads.json() == []

        cross_move = await client.patch(
            f"/api/v1/dispatch/loads/{load_id}/board",
            json={"status": "dispatched", "board_position": 0},
            headers={"Authorization": f"Bearer {tenant_b_token}"},
        )
        assert cross_move.status_code == 404

        # Tenant A assigns driver and moves load to DISPATCHED
        move_res = await client.patch(
            f"/api/v1/dispatch/loads/{load_id}/board",
            json={"status": "dispatched", "board_position": 0, "driver_id": driver_id},
            headers={"Authorization": f"Bearer {tenant_a_token}"},
        )
        assert move_res.status_code == 200
        assert move_res.json()["status"] == "dispatched"
        assert move_res.json()["driver_name"] == "Marcus Vance"
