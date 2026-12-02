import os
import logging
from pathlib import Path
from typing import List
from pydantic import BaseModel
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

DATA_DIR = Path(os.getenv("DATA_DIR", BASE_DIR / "data"))
DATA_DIR.mkdir(parents=True, exist_ok=True)

# ---------------------------------------------------------------------------
# Database URL — defaults to SQLite but supports PostgreSQL via DATABASE_URL.
# Examples:
#   DATABASE_URL=postgresql+asyncpg://user:pass@localhost:5432/uptime
#   DATABASE_URL=postgresql://user:pass@host:5432/db   (auto-converted to asyncpg)
# ---------------------------------------------------------------------------
_DB_URL_ENV = os.getenv("DATABASE_URL", "").strip()
if _DB_URL_ENV:
    if _DB_URL_ENV.startswith("postgres://"):
        _DB_URL_ENV = _DB_URL_ENV.replace("postgres://", "postgresql+asyncpg://", 1)
    elif _DB_URL_ENV.startswith("postgresql://"):
        _DB_URL_ENV = _DB_URL_ENV.replace("postgresql://", "postgresql+asyncpg://", 1)
    DATABASE_URL = _DB_URL_ENV
else:
    DB_PATH = DATA_DIR / "uptime_aurora.db"
    DATABASE_URL = f"sqlite+aiosqlite:///{DB_PATH.as_posix()}"

IS_POSTGRES = DATABASE_URL.startswith("postgresql")

# ---------------------------------------------------------------------------
# Bootstrap flag: set UPTIME_ENV=production to enforce security checks
# ---------------------------------------------------------------------------
_ENV = os.getenv("UPTIME_ENV", "development").lower()
IS_PRODUCTION = _ENV == "production"

_UNSAFE_SECRET_PREFIX = "uptime-aurora-insecure"

# Known placeholder/example secrets that must never be accepted in production.
_UNSAFE_SECRETS = frozenset({
    "uptime-aurora-insecure-secret-key-change-in-production",
    "uptime-aurora-production-secret-key-change-me",
    "change-me-to-a-long-random-value",
    "tu-clave-secreta-super-segura-en-produccion",
    "clave_de_produccion_super_secreta",
    "clave-segura",
    "production-secret",
    "supersecret",
    "changeme",
})


def _validate_secret_key() -> str:
    """Validate SECRET_KEY is safe in production environments."""
    raw = os.getenv("SECRET_KEY", "")

    if not raw:
        if IS_PRODUCTION:
            raise ValueError(
                "SECRET_KEY is not set. "
                "Set a strong, random secret in your environment: "
                "SECRET_KEY=$(openssl rand -hex 64)"
            )
        # Development: fall back to the well-known dev key but log a warning
        logging.warning(
            "[WARNING] Using the default insecure SECRET_KEY in %s mode. "
            "Set SECRET_KEY in your .env file before deploying to production.",
            _ENV,
        )
        return "uptime-aurora-insecure-secret-key-change-in-production"

    if IS_PRODUCTION:
        normalized = raw.strip().lower()
        if (
            raw.startswith(_UNSAFE_SECRET_PREFIX)
            or normalized in _UNSAFE_SECRETS
            or "change-me" in normalized
            or "change_me" in normalized
        ):
            raise ValueError(
                f"SECRET_KEY '{raw[:30]}...' is not safe for production. "
                "Generate a new one: SECRET_KEY=$(openssl rand -hex 64)"
            )

    if len(raw) < 32:
        if IS_PRODUCTION:
            raise ValueError(
                f"SECRET_KEY is too short ({len(raw)} chars). "
                "Use at least 32 random characters."
            )
        logging.warning("SECRET_KEY is shorter than recommended 32 chars.")

    return raw


class Settings(BaseModel):
    app_name: str = "Uptime Aurora"
    app_version: str = "2.14.0"
    secret_key: str = ""
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24 * 7  # 7 days
    host: str = os.getenv("HOST", "0.0.0.0")
    port: int = int(os.getenv("PORT", "3001"))
    data_dir: Path = DATA_DIR
    db_path: Path = DATA_DIR / "uptime_aurora.db" if not IS_POSTGRES else None
    database_url: str = DATABASE_URL
    default_ping_interval: int = 60  # seconds
    # Optional hard cap per monitor (0 = disabled; retention is controlled by heartbeat_retention_days)
    max_heartbeats_per_monitor: int = int(os.getenv("MAX_HEARTBEATS_PER_MONITOR", "0"))
    heartbeat_retention_days: int = int(os.getenv("HEARTBEAT_RETENTION_DAYS", "30"))  # purge older heartbeats
    cors_origins: List[str] = [
        o.strip() for o in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:3001,http://127.0.0.1:3001"
        ).split(",") if o.strip()
    ]
    # Trusted reverse proxies allowed to set X-Forwarded-For (CIDR or IP).
    # Loopback by default: a local Nginx/HAProxy on the same host is trusted;
    # remote attackers can never present themselves as loopback.
    trusted_proxies: List[str] = [
        o.strip() for o in os.getenv(
            "TRUSTED_PROXIES",
            "127.0.0.1,::1"
        ).split(",") if o.strip()
    ]
    # Rate limiting
    rate_limit_max_requests: int = int(os.getenv("RATE_LIMIT_MAX_REQUESTS", "10"))
    rate_limit_window_seconds: int = int(os.getenv("RATE_LIMIT_WINDOW_SECONDS", "900"))  # 15 min
    rate_limit_setup_max_requests: int = int(os.getenv("RATE_LIMIT_SETUP_MAX_REQUESTS", "5"))
    rate_limit_setup_window_seconds: int = int(os.getenv("RATE_LIMIT_SETUP_WINDOW_SECONDS", "3600"))  # 1 hour
    rate_limit_push_max_requests: int = int(os.getenv("RATE_LIMIT_PUSH_MAX_REQUESTS", "120"))
    rate_limit_push_window_seconds: int = int(os.getenv("RATE_LIMIT_PUSH_WINDOW_SECONDS", "60"))  # 1 min
    # Security headers
    security_enable_csp: bool = os.getenv("SECURITY_ENABLE_CSP", "false").lower() in ("1", "true", "yes")
    security_csp: str = os.getenv("SECURITY_CSP", "")
    # Self-update (default enabled for Git installs; manageable from the web Settings panel)
    enable_self_update: bool = os.getenv("ENABLE_SELF_UPDATE", "true").lower() in ("1", "true", "yes")
    # Environment
    environment: str = _ENV
    is_production: bool = IS_PRODUCTION


# Validate secret key at startup — raises ValueError in production if unsafe
_secret_validated = _validate_secret_key()

# Build settings with the validated secret key
settings = Settings(secret_key=_secret_validated)
