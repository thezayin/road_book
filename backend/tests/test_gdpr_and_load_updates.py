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
async def test_patch_load_update_and_gdpr_export_erasure(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "SUPABASE_JWT_SECRET", TEST_JWT_SECRET)
    monkeypatch.setattr("app.core.security.auth.settings.SUPABASE_JWT_SECRET", TEST_JWT_SECRET)

    sub = f"supa-gdpr-{uuid.uuid4().hex[:8]}"
    email = f"gdpr-{uuid.uuid4().hex[:6]}@roadbook.test"
    token = _make_token(sub, email)
    headers = {"Authorization": f"Bearer {token}"}

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        sync_res = await client.post(
            "/api/v1/auth/sync",
            json={"full_name": "Zain Test", "company_name": "GDPR Fleet"},
            headers=headers,
        )
        assert sync_res.status_code == 200

        load_res = await client.post(
            "/api/v1/dispatch/loads",
            json={
                "reference_number": f"RC-{uuid.uuid4().hex[:6]}",
                "origin_city": "Houston",
                "origin_state": "TX",
                "destination_city": "Chicago",
                "destination_state": "IL",
                "rate_amount": "1800.00",
                "fuel_surcharge": "200.00",
            },
            headers=headers,
        )
        assert load_res.status_code == 201
        load_id = load_res.json()["id"]

        patch_res = await client.patch(
            f"/api/v1/dispatch/loads/{load_id}",
            json={"status": "in_transit", "notes": "Verified rate con"},
            headers=headers,
        )
        assert patch_res.status_code == 200
        assert patch_res.json()["status"] == "in_transit"
        assert patch_res.json()["notes"] == "Verified rate con"

        export_res = await client.get("/api/v1/auth/export-data", headers=headers)
        assert export_res.status_code == 200
        exported = export_res.json()
        assert exported["user"]["email"] == email
        assert len(exported["login_events"]) >= 1

        erase_res = await client.delete("/api/v1/auth/account", headers=headers)
        assert erase_res.status_code == 200
        assert erase_res.json()["status"] == "erased"

        # Original supabase_uid is anonymized so /auth/me no longer resolves it
        post_erase_me = await client.get("/api/v1/auth/me", headers=headers)
        assert post_erase_me.status_code == 404


@pytest.mark.asyncio
async def test_patch_workspace_settings_and_rbac(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from sqlalchemy import update
    from sqlalchemy.ext.asyncio import async_sessionmaker

    from app.core.database.models.identity import TenantRole, UserModel
    from app.core.database.session import engine

    monkeypatch.setattr(settings, "SUPABASE_JWT_SECRET", TEST_JWT_SECRET)
    monkeypatch.setattr("app.core.security.auth.settings.SUPABASE_JWT_SECRET", TEST_JWT_SECRET)

    sub = f"supa-ws-{uuid.uuid4().hex[:8]}"
    email = f"ws-{uuid.uuid4().hex[:6]}@roadbook.test"
    token = _make_token(sub, email)
    headers = {"Authorization": f"Bearer {token}"}

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        sync_res = await client.post(
            "/api/v1/auth/sync",
            json={"full_name": "Zain Owner", "company_name": "Initial Fleet"},
            headers=headers,
        )
        assert sync_res.status_code == 200
        assert sync_res.json()["tenant"]["default_split_percent"] == 80

        patch_res = await client.patch(
            "/api/v1/auth/workspace",
            json={
                "name": "Apex Carrier Group LLC",
                "mc_number": "MC-998877",
                "dot_number": "4455667",
                "default_split_percent": 85,
                "default_deduction_usd": 40,
                "payment_terms_days": 15,
            },
            headers=headers,
        )
        assert patch_res.status_code == 200
        tenant_data = patch_res.json()["tenant"]
        assert tenant_data["name"] == "Apex Carrier Group LLC"
        assert tenant_data["mc_number"] == "MC-998877"
        assert tenant_data["dot_number"] == "4455667"
        assert tenant_data["default_split_percent"] == 85
        assert tenant_data["default_deduction_usd"] == 40
        assert tenant_data["payment_terms_days"] == 15

        me_res = await client.get("/api/v1/auth/me", headers=headers)
        assert me_res.status_code == 200
        assert me_res.json()["tenant"]["mc_number"] == "MC-998877"

        bad_res = await client.patch(
            "/api/v1/auth/workspace",
            json={"default_split_percent": 150},
            headers=headers,
        )
        assert bad_res.status_code == 422

        # Demote user to DISPATCHER and verify RBAC blocks workspace mutations
        SessionLocal = async_sessionmaker(engine, expire_on_commit=False)
        async with SessionLocal() as db:
            await db.execute(
                update(UserModel)
                .where(UserModel.supabase_uid == sub)
                .values(tenant_role=TenantRole.DISPATCHER)
            )
            await db.commit()

        forbidden_res = await client.patch(
            "/api/v1/auth/workspace",
            json={"name": "Unauthorized Rename"},
            headers=headers,
        )
        assert forbidden_res.status_code == 403
