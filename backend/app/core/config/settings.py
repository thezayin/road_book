from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_ENV_PATH = Path(__file__).resolve().parents[4] / ".env"
BACKEND_ENV_PATH = Path(__file__).resolve().parents[3] / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(str(ROOT_ENV_PATH), str(BACKEND_ENV_PATH)),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Application
    APP_NAME: str = "Roadbook"
    APP_ENV: str = "development"
    API_V1_PREFIX: str = "/api/v1"
    CORS_ORIGINS: list[str] = ["http://localhost:3000", "http://localhost:5173"]

    # Database & Redis
    DATABASE_URL: str = "postgresql+asyncpg://roadbook:roadbook@localhost:5433/roadbook"
    REDIS_URL: str = "redis://localhost:6380/0"

    # Supabase Auth
    SUPABASE_URL: str = ""
    SUPABASE_ANON_KEY: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""
    SUPABASE_JWT_SECRET: str = ""

    # Cloudflare R2
    R2_ACCOUNT_ID: str = ""
    R2_ACCESS_KEY_ID: str = ""
    R2_SECRET_ACCESS_KEY: str = ""
    R2_ENDPOINT_URL: str = ""
    R2_BUCKET_NAME: str = "roadbook-documents"

    # AI Extraction
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.5-flash-lite"

    # Stripe Billing
    STRIPE_SECRET_KEY: str = ""
    STRIPE_WEBHOOK_SECRET: str = ""
    STRIPE_PRICE_SOLO: str = ""
    STRIPE_PRICE_AGENCY: str = ""
    STRIPE_PRICE_TEAM: str = ""
    FRONTEND_BASE_URL: str = "http://localhost:3000"

    # Transactional Email (Brevo API or SMTP)
    BREVO_API_KEY: str = ""
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    MAIL_FROM_ADDRESS: str = "dispatch@roadbook.app"
    MAIL_FROM_NAME: str = "Roadbook Dispatch"

    # Observability
    SENTRY_DSN_BACKEND: str = ""
    POSTHOG_API_KEY: str = ""
    POSTHOG_HOST: str = "https://eu.i.posthog.com"

    # Security & Presence Tuning
    USER_STATUS_CACHE_TTL_SECONDS: int = 30
    ONLINE_PRESENCE_WINDOW_SECONDS: int = 90


@lru_cache
def get_settings() -> Settings:
    return Settings()
