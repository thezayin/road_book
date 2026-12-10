import time
import uuid

from redis.asyncio import Redis

from app.core.config.settings import get_settings
from app.core.database.models.identity import AccountStatus

settings = get_settings()

ONLINE_USERS_ZSET = "presence:online_users"
USER_STATUS_PREFIX = "user:status:"


class PresenceAndStatusService:
    def __init__(self, redis: Redis) -> None:
        self.redis = redis

    def _status_key(self, user_id: uuid.UUID) -> str:
        return f"{USER_STATUS_PREFIX}{user_id}"

    async def set_cached_status(
        self,
        user_id: uuid.UUID,
        status: AccountStatus,
        reason: str | None = None,
        ttl_seconds: int | None = None,
    ) -> None:
        key = self._status_key(user_id)
        payload = f"{status.value}:{reason or ''}"
        ttl = ttl_seconds or settings.USER_STATUS_CACHE_TTL_SECONDS
        await self.redis.set(key, payload, ex=ttl)

    async def get_cached_status(
        self, user_id: uuid.UUID
    ) -> tuple[AccountStatus, str | None] | None:
        raw = await self.redis.get(self._status_key(user_id))
        if not raw:
            return None
        decoded = raw.decode() if isinstance(raw, bytes) else str(raw)
        status_str, _, reason = decoded.partition(":")
        return AccountStatus(status_str), (reason or None)

    async def invalidate_status(self, user_id: uuid.UUID) -> None:
        await self.redis.delete(self._status_key(user_id))

    async def mark_online(self, user_id: uuid.UUID) -> None:
        now = time.time()
        await self.redis.zadd(ONLINE_USERS_ZSET, {str(user_id): now})

    async def remove_online(self, user_id: uuid.UUID) -> None:
        await self.redis.zrem(ONLINE_USERS_ZSET, str(user_id))

    async def get_online_user_ids(self) -> list[uuid.UUID]:
        now = time.time()
        cutoff = now - settings.ONLINE_PRESENCE_WINDOW_SECONDS
        await self.redis.zremrangebyscore(ONLINE_USERS_ZSET, "-inf", cutoff)
        raw_ids = await self.redis.zrangebyscore(ONLINE_USERS_ZSET, cutoff, "+inf")
        return [uuid.UUID(uid.decode() if isinstance(uid, bytes) else str(uid)) for uid in raw_ids]

    async def count_online_users(self) -> int:
        now = time.time()
        cutoff = now - settings.ONLINE_PRESENCE_WINDOW_SECONDS
        await self.redis.zremrangebyscore(ONLINE_USERS_ZSET, "-inf", cutoff)
        return int(await self.redis.zcount(ONLINE_USERS_ZSET, cutoff, "+inf"))
