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
        # Enable foreign keys and WAL mode for SQLite
        await conn.execute(sqlalchemy_text("PRAGMA foreign_keys = ON;"))
        await conn.execute(sqlalchemy_text("PRAGMA journal_mode = WAL;"))
        await conn.run_sync(Base.metadata.create_all)
        # Lightweight migration: add users.language to existing databases
        await _migrate_users_language(conn)


async def _migrate_users_language(conn):
    columns = [row[1] for row in (await conn.execute(sqlalchemy_text("PRAGMA table_info(users)"))).fetchall()]
    if columns and "language" not in columns:
        await conn.execute(sqlalchemy_text("ALTER TABLE users ADD COLUMN language VARCHAR(10) DEFAULT 'es'"))

from sqlalchemy import text as sqlalchemy_text
