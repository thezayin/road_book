import time
import uuid

import jwt
import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import update

from app.core.config.settings import get_settings
from app.core.database.models.identity import AccountStatus, PlatformRole, UserModel
from app.core.database.session import AsyncSessionLocal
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
async def test_auth_sync_presence_and_instant_suspension(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "SUPABASE_JWT_SECRET", TEST_JWT_SECRET)
    monkeypatch.setattr("app.core.security.auth.settings.SUPABASE_JWT_SECRET", TEST_JWT_SECRET)

    admin_uid = f"supa-admin-{uuid.uuid4().hex[:8]}"
    admin_email = f"{admin_uid}@roadbook.test"
    driver_uid = f"supa-driver-{uuid.uuid4().hex[:8]}"
    driver_email = f"{driver_uid}@roadbook.test"

    admin_token = _make_token(admin_uid, admin_email)
    driver_token = _make_token(driver_uid, driver_email)

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # 1. Provision both users via /auth/sync
        res_admin = await client.post(
            "/api/v1/auth/sync",
            json={"full_name": "Platform Admin", "company_name": "Roadbook HQ"},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert res_admin.status_code == 200

        res_driver = await client.post(
            "/api/v1/auth/sync",
            json={"full_name": "Test Dispatcher", "company_name": "Apex Freight"},
            headers={"Authorization": f"Bearer {driver_token}"},
        )
        assert res_driver.status_code == 200
        driver_id = res_driver.json()["id"]

        # 2. Regular user is blocked from /admin/overview
        forbidden_res = await client.get(
            "/api/v1/admin/overview",
            headers={"Authorization": f"Bearer {driver_token}"},
        )
        assert forbidden_res.status_code == 403

        # 3. Promote admin_uid to SUPER_ADMIN in DB
        async with AsyncSessionLocal() as session:
            await session.execute(
                update(UserModel)
                .where(UserModel.supabase_uid == admin_uid)
                .values(platform_role=PlatformRole.SUPER_ADMIN)
            )
            await session.commit()

        # 4. Super-admin checks overview and sees live online presence
        overview_res = await client.get(
            "/api/v1/admin/overview",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert overview_res.status_code == 200
        assert overview_res.json()["online_users_count"] >= 2

        # 5. Super-admin suspends the dispatcher -> immediate Redis revocation
        suspend_res = await client.patch(
            f"/api/v1/admin/users/{driver_id}/status",
            json={"status": AccountStatus.SUSPENDED.value, "reason": "Compliance review"},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert suspend_res.status_code == 200
        assert suspend_res.json()["is_online"] is False

        # 6. Dispatcher's active token is immediately rejected on /auth/me
        blocked_me = await client.get(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {driver_token}"},
        )
        assert blocked_me.status_code == 403
        assert blocked_me.json()["error"]["code"] == "USER_SUSPENDED"
