import sys
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime

import jwt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config.settings import get_settings
from app.core.database.models.identity import (
    AccountStatus,
    PlatformRole,
    TenantModel,
    TenantRole,
    UserModel,
)
from app.core.database.redis import get_redis_client
from app.core.database.session import get_db_session
from app.core.exceptions.errors import ForbiddenError

settings = get_settings()
bearer_scheme = HTTPBearer(auto_error=False)
_jwks_client: PyJWKClient | None = None


def _get_jwks_client() -> PyJWKClient | None:
    global _jwks_client
    if not settings.SUPABASE_URL:
        return None
    if _jwks_client is None:
        jwks_url = f"{settings.SUPABASE_URL.rstrip('/')}/auth/v1/.well-known/jwks.json"
        _jwks_client = PyJWKClient(jwks_url, cache_keys=True)
    return _jwks_client


@dataclass(slots=True)
class AuthenticatedUser:
    id: uuid.UUID
    supabase_uid: str
    tenant_id: uuid.UUID
    email: str
    full_name: str
    tenant_role: TenantRole
    platform_role: PlatformRole
    status: AccountStatus


def decode_supabase_jwt(token: str) -> dict:
    try:
        header = jwt.get_unverified_header(token)
        alg = header.get("alg", "HS256")

        if alg == "HS256":
            if not settings.SUPABASE_JWT_SECRET:
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="SUPABASE_JWT_SECRET is not configured.",
                )
            return jwt.decode(
                token,
                settings.SUPABASE_JWT_SECRET,
                algorithms=["HS256"],
                audience="authenticated",
            )

        jwks_client = _get_jwks_client()
        if jwks_client is None:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="SUPABASE_URL is required to verify asymmetric JWTs.",
            )
        signing_key = jwks_client.get_signing_key_from_jwt(token)
        return jwt.decode(
            token,
            signing_key.key,
            algorithms=[alg],
            audience="authenticated",
        )
    except HTTPException:
        raise
    except jwt.PyJWTError as exc:
        print(
            f"[JWT_AUTH_ERROR] alg={header.get('alg') if 'header' in locals() else None} err={exc}",
            file=sys.stderr,
            flush=True,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid or expired authentication token: {exc}",
        ) from exc


async def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    session: AsyncSession = Depends(get_db_session),
) -> AuthenticatedUser:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing bearer authentication token.",
        )

    claims = decode_supabase_jwt(credentials.credentials)
    supabase_uid = claims.get("sub")
    if not supabase_uid:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token subject (sub) missing.",
        )

    redis = get_redis_client()
    cached_block = await redis.get(f"user:blocked:{supabase_uid}")
    if cached_block:
        raise ForbiddenError("Your account has been suspended or banned.", code="USER_SUSPENDED")

    result = await session.execute(
        select(UserModel, TenantModel)
        .join(TenantModel, UserModel.tenant_id == TenantModel.id)
        .where(UserModel.supabase_uid == supabase_uid)
    )
    row = result.first()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User profile not synced. Call POST /api/v1/auth/sync first.",
        )

    user, tenant = row
    if user.status != AccountStatus.ACTIVE or tenant.status != AccountStatus.ACTIVE:
        await redis.setex(
            f"user:blocked:{supabase_uid}",
            settings.USER_STATUS_CACHE_TTL_SECONDS,
            "1",
        )
        raise ForbiddenError("Account or organization is suspended.", code="USER_SUSPENDED")

    now = datetime.now(UTC)
    user.last_seen_at = now
    await session.commit()

    await redis.setex(
        f"presence:user:{user.id}",
        settings.ONLINE_PRESENCE_WINDOW_SECONDS,
        now.isoformat(),
    )

    return AuthenticatedUser(
        id=user.id,
        supabase_uid=user.supabase_uid,
        tenant_id=user.tenant_id,
        email=user.email,
        full_name=user.full_name,
        tenant_role=user.tenant_role,
        platform_role=user.platform_role,
        status=user.status,
    )


def require_tenant_roles(*allowed_roles: TenantRole):
    async def _dependency(
        current_user: AuthenticatedUser = Depends(get_current_user),
    ) -> AuthenticatedUser:
        if (
            current_user.platform_role == PlatformRole.SUPER_ADMIN
            or current_user.tenant_role in allowed_roles
        ):
            return current_user
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient organization permissions for this action.",
        )

    return _dependency


async def require_super_admin(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> AuthenticatedUser:
    if current_user.platform_role != PlatformRole.SUPER_ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Super-Admin privileges required.",
        )
    return current_user
