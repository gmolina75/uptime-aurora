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

from sqlalchemy import text as sqlalchemy_text
