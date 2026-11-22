from pathlib import Path

import sqlalchemy as sa
from alembic import command
from alembic.config import Config
from sqlalchemy import inspect as sa_inspect
from sqlalchemy import text as sqlalchemy_text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import declarative_base

from app.config import IS_POSTGRES, settings

# Async DB engine (SQLite default, PostgreSQL when DATABASE_URL is set)
_engine_kwargs = {}
if not IS_POSTGRES:
    _engine_kwargs["connect_args"] = {"check_same_thread": False}

engine = create_async_engine(
    settings.database_url,
    echo=False,
    **_engine_kwargs
)

if not IS_POSTGRES:
    @sa.event.listens_for(engine.sync_engine, "connect")
    def _set_sqlite_pragmas(dbapi_connection, _connection_record):
        """Ensure per-connection SQLite PRAGMAs are enabled on every connection."""
        cursor = dbapi_connection.cursor()
        try:
            cursor.execute("PRAGMA foreign_keys = ON;")
            cursor.execute("PRAGMA busy_timeout = 5000;")
        finally:
            cursor.close()

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False
)

Base = declarative_base()

# Import models so Alembic autogenerate and schema checks see the full metadata.
import app.models  # noqa: F401,E402

PROJECT_ROOT = Path(__file__).resolve().parents[1]


async def get_db():
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()


async def init_db():
    """Apply Alembic migrations and ensure the async engine is ready."""
    _run_alembic_migrations()

    async with engine.begin() as conn:
        if not IS_POSTGRES:
            # Enable foreign keys and WAL mode for SQLite.
            await conn.execute(sqlalchemy_text("PRAGMA foreign_keys = ON;"))
            await conn.execute(sqlalchemy_text("PRAGMA journal_mode = WAL;"))
        await conn.run_sync(Base.metadata.create_all)


def _alembic_config() -> Config:
    config = Config(str(PROJECT_ROOT / "alembic.ini"))
    config.set_main_option("script_location", str(PROJECT_ROOT / "migrations"))
    return config


def _sync_database_url() -> str:
    """Return the synchronous SQLAlchemy URL used by Alembic."""
    url = settings.database_url
    if url.startswith("sqlite+aiosqlite://"):
        return url.replace("sqlite+aiosqlite", "sqlite", 1)
    if url.startswith("postgresql+asyncpg://"):
        return url.replace("postgresql+asyncpg", "postgresql", 1)
    return url


def _legacy_schema_matches(inspector) -> bool:
    """Check whether a pre-Alembic database already has the current columns."""
    for table_name, table in Base.metadata.tables.items():
        if not inspector.has_table(table_name):
            return False

        expected_columns = {column.name for column in table.columns}
        actual_columns = {
            column["name"] for column in inspector.get_columns(table_name)
        }
        if not expected_columns.issubset(actual_columns):
            return False

    return bool(Base.metadata.tables)


def _run_alembic_migrations() -> None:
    """Run migrations, adopting a current pre-Alembic database when safe."""
    config = _alembic_config()
    sync_engine = sa.create_engine(_sync_database_url(), poolclass=sa.pool.NullPool)

    try:
        with sync_engine.connect() as connection:
            inspector = sa_inspect(connection)
            if not inspector.has_table("alembic_version"):
                if inspector.get_table_names():
                    if not _legacy_schema_matches(inspector):
                        raise RuntimeError(
                            "Existing database schema does not match the current "
                            "Alembic baseline. Back up the database and migrate it "
                            "to the current schema before enabling Alembic."
                        )

                    # A current pre-Alembic database can safely adopt the baseline.
                    command.stamp(config, "head")
                    return

            command.upgrade(config, "head")
    finally:
        sync_engine.dispose()
