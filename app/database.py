from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import declarative_base
from sqlalchemy import event
from sqlalchemy import text as sqlalchemy_text
from app.config import settings, IS_POSTGRES

# Async DB engine (SQLite default, PostgreSQL when DATABASE_URL is set)
_engine_kwargs = {}
if not IS_POSTGRES:
    _engine_kwargs["connect_args"] = {"check_same_thread": False}

engine = create_async_engine(
    settings.database_url,
    echo=False,
    **_engine_kwargs
)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False
)

Base = declarative_base()

async def get_db():
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()

async def init_db():
    async with engine.begin() as conn:
        # Import models so all tables are registered before create_all
        import app.models  # noqa: F401
        if not IS_POSTGRES:
            # Enable foreign keys and WAL mode for SQLite
            await conn.execute(sqlalchemy_text("PRAGMA foreign_keys = ON;"))
            await conn.execute(sqlalchemy_text("PRAGMA journal_mode = WAL;"))
        await conn.run_sync(Base.metadata.create_all)
        # Lightweight migrations for existing databases
        await _migrate_users_language(conn)
        await _migrate_monitors_protocol(conn)
        await _migrate_monitors_schedule(conn)
        await _migrate_monitors_v2(conn)
        await _migrate_monitors_ndm(conn)
        await _migrate_users_timezone(conn)
        await _migrate_monitors_retention_and_geo(conn)


async def _dialect_columns(conn, table: str):
    """Return column names for a table (works on SQLite and PostgreSQL)."""
    if IS_POSTGRES:
        rows = (await conn.execute(sqlalchemy_text(
            "SELECT column_name FROM information_schema.columns WHERE table_name = :t"
        ), {"t": table})).fetchall()
        return [r[0] for r in rows]
    rows = (await conn.execute(sqlalchemy_text(f"PRAGMA table_info({table})"))).fetchall()
    return [r[1] for r in rows]


async def _ensure_column(conn, table: str, column: str, ddl: str):
    """Add a column if it doesn't exist (SQLite and PostgreSQL compatible)."""
    columns = await _dialect_columns(conn, table)
    if columns and column not in columns:
        await conn.execute(sqlalchemy_text(
            f"ALTER TABLE {table} ADD COLUMN {column} {ddl}"
        ))


async def _migrate_users_timezone(conn):
    await _ensure_column(conn, "users", "timezone", "VARCHAR(50) DEFAULT 'UTC'")


async def _migrate_users_language(conn):
    await _ensure_column(conn, "users", "language", "VARCHAR(10) DEFAULT 'es'")


async def _migrate_monitors_protocol(conn):
    await _ensure_column(conn, "monitors", "protocol", "VARCHAR(4) DEFAULT 'tcp'")


async def _migrate_monitors_schedule(conn):
    await _ensure_column(conn, "monitors", "schedule_enabled", "BOOLEAN DEFAULT 0")
    await _ensure_column(conn, "monitors", "schedule_start", "INTEGER DEFAULT 0")
    await _ensure_column(conn, "monitors", "schedule_end", "INTEGER DEFAULT 23")
    await _ensure_column(conn, "monitors", "schedule_days", "VARCHAR(30) DEFAULT '1,2,3,4,5,6,7'")

async def _migrate_monitors_v2(conn):
    await _ensure_column(conn, "monitors", "tags", "VARCHAR(500) DEFAULT ''")
    await _ensure_column(conn, "monitors", "slow_threshold_ms", "INTEGER")
    await _ensure_column(conn, "monitors", "ssl_warn_days", "INTEGER")

async def _migrate_monitors_ndm(conn):
    """Add N-of-M failure alerting columns to existing monitors tables."""
    await _ensure_column(conn, "monitors", "ndm_enabled", "BOOLEAN DEFAULT 0")
    await _ensure_column(conn, "monitors", "ndm_threshold", "INTEGER DEFAULT 3")
    await _ensure_column(conn, "monitors", "ndm_window", "INTEGER DEFAULT 5")


async def _migrate_monitors_retention_and_geo(conn):
    await _ensure_column(conn, "monitors", "retention_days", "INTEGER")
    await _ensure_column(conn, "monitors", "region", "VARCHAR(50) DEFAULT ''")
    await _ensure_column(conn, "monitors", "latitude", "FLOAT")
    await _ensure_column(conn, "monitors", "longitude", "FLOAT")
