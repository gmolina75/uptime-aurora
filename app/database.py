from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import declarative_base
from sqlalchemy import event
from app.config import settings

# Create async SQLite engine
engine = create_async_engine(
    settings.database_url,
    echo=False,
    connect_args={"check_same_thread": False}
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


async def _migrate_users_timezone(conn):
    columns = [row[1] for row in (await conn.execute(sqlalchemy_text("PRAGMA table_info(users)"))).fetchall()]
    if columns and "timezone" not in columns:
        await conn.execute(sqlalchemy_text("ALTER TABLE users ADD COLUMN timezone VARCHAR(50) DEFAULT 'UTC'"))


async def _migrate_users_language(conn):
    columns = [row[1] for row in (await conn.execute(sqlalchemy_text("PRAGMA table_info(users)"))).fetchall()]
    if columns and "language" not in columns:
        await conn.execute(sqlalchemy_text("ALTER TABLE users ADD COLUMN language VARCHAR(10) DEFAULT 'es'"))


async def _migrate_monitors_protocol(conn):
    columns = [row[1] for row in (await conn.execute(sqlalchemy_text("PRAGMA table_info(monitors)"))).fetchall()]
    if columns and "protocol" not in columns:
        await conn.execute(sqlalchemy_text("ALTER TABLE monitors ADD COLUMN protocol VARCHAR(4) DEFAULT 'tcp'"))


async def _migrate_monitors_schedule(conn):
    columns = [row[1] for row in (await conn.execute(sqlalchemy_text("PRAGMA table_info(monitors)"))).fetchall()]
    if columns and "schedule_enabled" not in columns:
        await conn.execute(sqlalchemy_text("ALTER TABLE monitors ADD COLUMN schedule_enabled BOOLEAN DEFAULT 0"))
    if columns and "schedule_start" not in columns:
        await conn.execute(sqlalchemy_text("ALTER TABLE monitors ADD COLUMN schedule_start INTEGER DEFAULT 0"))
    if columns and "schedule_end" not in columns:
        await conn.execute(sqlalchemy_text("ALTER TABLE monitors ADD COLUMN schedule_end INTEGER DEFAULT 23"))
    if columns and "schedule_days" not in columns:
        await conn.execute(sqlalchemy_text("ALTER TABLE monitors ADD COLUMN schedule_days VARCHAR(30) DEFAULT '1,2,3,4,5,6,7'"))

async def _migrate_monitors_v2(conn):
    columns = [row[1] for row in (await conn.execute(sqlalchemy_text("PRAGMA table_info(monitors)"))).fetchall()]
    if columns and "tags" not in columns:
        await conn.execute(sqlalchemy_text("ALTER TABLE monitors ADD COLUMN tags VARCHAR(500) DEFAULT ''"))
    if columns and "slow_threshold_ms" not in columns:
        await conn.execute(sqlalchemy_text("ALTER TABLE monitors ADD COLUMN slow_threshold_ms INTEGER"))
    if columns and "ssl_warn_days" not in columns:
        await conn.execute(sqlalchemy_text("ALTER TABLE monitors ADD COLUMN ssl_warn_days INTEGER"))

async def _migrate_monitors_ndm(conn):
    """Add N-of-M failure alerting columns to existing monitors tables."""
    columns = [row[1] for row in (await conn.execute(sqlalchemy_text("PRAGMA table_info(monitors)"))).fetchall()]
    if columns and "ndm_enabled" not in columns:
        await conn.execute(sqlalchemy_text("ALTER TABLE monitors ADD COLUMN ndm_enabled BOOLEAN DEFAULT 0"))
    if columns and "ndm_threshold" not in columns:
        await conn.execute(sqlalchemy_text("ALTER TABLE monitors ADD COLUMN ndm_threshold INTEGER DEFAULT 3"))
    if columns and "ndm_window" not in columns:
        await conn.execute(sqlalchemy_text("ALTER TABLE monitors ADD COLUMN ndm_window INTEGER DEFAULT 5"))


from sqlalchemy import text as sqlalchemy_text
