from collections.abc import AsyncGenerator

import pytest_asyncio

from app.core.database.redis import redis_pool
from app.core.database.session import engine


@pytest_asyncio.fixture(autouse=True)
async def reset_async_pools() -> AsyncGenerator[None, None]:
    await engine.dispose()
    await redis_pool.disconnect()
    yield
    await engine.dispose()
    await redis_pool.disconnect()
