from logging.config import fileConfig
from pathlib import Path
import os
import sys

from alembic import context
from sqlalchemy import engine_from_config, pool

# This is the Alembic Config object, which provides access to the values
# within the .ini file in use.
config = context.config

# Interpret the config file for Python logging.
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# Add the project root to sys.path so migrations can import app modules.
project_root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(project_root))

# Import the Base and all models for autogenerate support.
from app.database import Base  # noqa: E402
import app.models  # noqa: F401,E402
from app.config import settings  # noqa: E402


def _synchronous_url(database_url: str) -> str:
    """Convert the application's async driver URL to a sync Alembic URL."""
    if database_url.startswith("sqlite+aiosqlite://"):
        return database_url.replace("sqlite+aiosqlite", "sqlite", 1)
    if database_url.startswith("postgresql+asyncpg://"):
        return database_url.replace("postgresql+asyncpg", "postgresql", 1)
    return database_url


# DATABASE_URL is preferred, but settings.database_url also covers the
# default SQLite URL loaded from .env by app.config.
database_url = os.getenv("DATABASE_URL") or settings.database_url
sync_database_url = _synchronous_url(database_url)

# ConfigParser treats percent signs as interpolation markers. Escape them
# before storing a URL that may contain percent-encoded credentials.
config.set_main_option("sqlalchemy.url", sync_database_url.replace("%", "%%"))

target_metadata = Base.metadata


def _configure_sqlite_connection(connection) -> None:
    # Intentionally empty. PRAGMA foreign_keys/journal_mode cannot be toggled
    # inside Alembic's open transaction (SQLite ignores/commits implicitly,
    # which can strand the alembic_version stamp and cause "table already
    # exists" on the next boot). The application engine enables FK + WAL in
    # init_db() after migrations run.
    return


def run_migrations_offline() -> None:
    """Run migrations in 'offline' mode."""
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        render_as_batch=url.startswith("sqlite"),
        compare_type=True,
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Run migrations in 'online' mode."""
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        _configure_sqlite_connection(connection)
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            render_as_batch=connection.dialect.name == "sqlite",
            compare_type=True,
        )

        with context.begin_transaction():
            context.run_migrations()

    connectable.dispose()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
