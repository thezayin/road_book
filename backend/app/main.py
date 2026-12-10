from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.core.config.settings import get_settings
from app.core.database.redis import get_redis_client, redis_pool
from app.core.database.session import engine
from app.core.exceptions.errors import register_exception_handlers
from app.modules.admin.presentation.router import router as admin_router
from app.modules.auth.presentation.router import router as auth_router
from app.modules.billing.presentation.router import router as billing_router
from app.modules.dispatch.presentation.router import router as dispatch_router
from app.modules.documents.presentation.router import router as documents_router

settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncGenerator[None, None]:
    yield
    await engine.dispose()
    await redis_pool.disconnect()


def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.APP_NAME,
        version="0.1.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    register_exception_handlers(app)

    app.include_router(auth_router, prefix=settings.API_V1_PREFIX)
    app.include_router(billing_router, prefix=settings.API_V1_PREFIX)
    app.include_router(admin_router, prefix=settings.API_V1_PREFIX)
    app.include_router(dispatch_router, prefix=settings.API_V1_PREFIX)
    app.include_router(documents_router, prefix=settings.API_V1_PREFIX)

    @app.get("/health", tags=["System"])
    async def health_check() -> JSONResponse:
        db_ok = False
        redis_ok = False

        try:
            async with engine.connect() as conn:
                await conn.execute(text("SELECT 1"))
            db_ok = True
        except Exception:
            db_ok = False

        try:
            redis = get_redis_client()
            redis_ok = bool(await redis.ping())
        except Exception:
            redis_ok = False

        is_healthy = db_ok and redis_ok
        return JSONResponse(
            status_code=(status.HTTP_200_OK if is_healthy else status.HTTP_503_SERVICE_UNAVAILABLE),
            content={
                "status": "healthy" if is_healthy else "degraded",
                "services": {
                    "postgres": "up" if db_ok else "down",
                    "redis": "up" if redis_ok else "down",
                },
            },
        )

    return app


app = create_app()
