import pytest
from httpx import AsyncClient, ASGITransport
from sqlalchemy import select

from app.main import app
from app.database import init_db, AsyncSessionLocal
from app.models.user import User
from app.models.monitor import Monitor
from app.core.security import get_password_hash, create_access_token


def _test_transport():
    return ASGITransport(app=app)


async def _ensure_admin():
    await init_db()
    async with AsyncSessionLocal() as session:
        res = await session.execute(select(User).where(User.username == "security_test_admin"))
        user = res.scalar_one_or_none()
        if user is None:
            user = User(
                username="security_test_admin",
                password_hash=get_password_hash("adminpassword123"),
                is_active=True,
                is_admin=True,
            )
            session.add(user)
            await session.commit()
            await session.refresh(user)
    return create_access_token({"sub": user.username, "user_id": user.id})


@pytest.mark.asyncio
async def test_security_headers_present():
    transport = _test_transport()
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.get("/api/health")
        assert res.status_code == 200
        assert res.headers.get("X-Content-Type-Options") == "nosniff"
        assert res.headers.get("X-Frame-Options") == "DENY"
        assert res.headers.get("Referrer-Policy") == "strict-origin-when-cross-origin"
        assert res.headers.get("X-XSS-Protection") == "1; mode=block"
        assert res.headers.get("Cross-Origin-Opener-Policy") == "same-origin"
        assert res.headers.get("Permissions-Policy") is not None


@pytest.mark.asyncio
async def test_push_endpoint_rate_limited():
    """Flooding the public push endpoint should eventually return 429."""
    token = await _ensure_admin()
    transport = _test_transport()

    # Create a push monitor first
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        headers = {"Authorization": f"Bearer {token}"}
        create_res = await client.post(
            "/api/monitors",
            json={"name": "Push RL", "type": "push", "interval": 60, "url": "push://x"},
            headers=headers,
        )
        assert create_res.status_code == 200
        push_token = create_res.json()["push_token"]

        # The limiter window is 60s / 120 per minute by default. Exceed it.
        hit_429 = False
        for i in range(150):
            r = await client.get(f"/api/push/{push_token}?status=up&msg=x&ping=1")
            if r.status_code == 429:
                hit_429 = True
                assert r.headers.get("Retry-After") is not None
                break

        assert hit_429, "expected at least one 429 after flooding the push endpoint"
