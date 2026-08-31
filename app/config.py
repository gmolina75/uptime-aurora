import os
from pathlib import Path
from typing import List
from pydantic import BaseModel
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

DATA_DIR = Path(os.getenv("DATA_DIR", BASE_DIR / "data"))
DATA_DIR.mkdir(parents=True, exist_ok=True)

DB_PATH = DATA_DIR / "uptime_aurora.db"
DATABASE_URL = f"sqlite+aiosqlite:///{DB_PATH.as_posix()}"

class Settings(BaseModel):
    app_name: str = "Uptime Aurora"
    app_version: str = "1.5.0"
    secret_key: str = os.getenv("SECRET_KEY", "uptime-aurora-insecure-secret-key-change-in-production")
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24 * 7  # 7 days
    host: str = os.getenv("HOST", "0.0.0.0")
    port: int = int(os.getenv("PORT", "3001"))
    data_dir: Path = DATA_DIR
    db_path: Path = DB_PATH
    database_url: str = DATABASE_URL
    default_ping_interval: int = 60  # seconds
    max_heartbeats_per_monitor: int = 1000  # retention limit for fast queries
    cors_origins: List[str] = [
        o.strip() for o in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:3001,http://127.0.0.1:3001"
        ).split(",") if o.strip()
    ]

settings = Settings()
