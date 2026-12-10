from redis.asyncio import ConnectionPool, Redis

from app.core.config.settings import get_settings

settings = get_settings()

redis_pool = ConnectionPool.from_url(
    settings.REDIS_URL,
    decode_responses=True,
    max_connections=20,
)


def get_redis_client() -> Redis:
    return Redis(connection_pool=redis_pool)
