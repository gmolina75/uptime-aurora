import os
import tempfile

# Isolate tests from the production database: use a throwaway DATA_DIR before
# any `app.*` module is imported, so the real `data/uptime_aurora.db` is never
# polluted by the test suite.
_test_data_dir = tempfile.mkdtemp(prefix="uptime_aurora_test_")
os.environ["DATA_DIR"] = _test_data_dir

import pytest_asyncio
from sqlalchemy import select

from app.database import AsyncSessionLocal, init_db
from app.models.user import User
from app.core.security import get_password_hash, create_access_token


@pytest_asyncio.fixture
async def admin_headers():
    """Return Authorization headers for the shared test administrator."""
    await init_db()
    async with AsyncSessionLocal() as session:
        res = await session.execute(select(User).where(User.username == "testadmin"))
        user = res.scalar_one_or_none()
        if user is None:
            user = User(
                username="testadmin",
                password_hash=get_password_hash("adminpassword123"),
                is_active=True,
                is_admin=True,
            )
            session.add(user)
            await session.commit()
            await session.refresh(user)

    token = create_access_token({"sub": user.username, "user_id": user.id})
    return {"Authorization": f"Bearer {token}"}
