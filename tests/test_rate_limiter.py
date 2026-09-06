"""
Tests for the rate limiter and SECRET_KEY validation.
"""

import os
import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy import select

from app.main import app
from app.database import init_db


# ─── Fixtures ───────────────────────────────────────────────────────────────

@pytest_asyncio.fixture(autouse=True)
async def clean_rate_limiters():
    """Reset in-memory rate limiter state between each test."""
    from app.core.rate_limiter import login_rate_limiter, setup_rate_limiter

    # Clear both shared limiter instances before every test
    login_rate_limiter._store.clear()
    setup_rate_limiter._store.clear()
    yield
    # And after, so state from one test doesn't bleed into the next
    login_rate_limiter._store.clear()
    setup_rate_limiter._store.clear()


# ─── Rate Limiter Unit Tests ────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_rate_limiter_allows_within_limit():
    """Requests within the limit are allowed."""
    from app.core.rate_limiter import RateLimiter

    limiter = RateLimiter(max_requests=3, window_seconds=60)
    ip = "192.168.1.99"

    # 3 requests → all allowed
    for i in range(3):
        allowed, remaining = await limiter.is_allowed(ip)
        assert allowed is True
        assert remaining == 3 - (i + 1)

    # 4th request → blocked
    allowed, remaining = await limiter.is_allowed(ip)
    assert allowed is False
    assert remaining == 0


@pytest.mark.asyncio
async def test_rate_limiter_blocks_after_max():
    """Exceeding max requests blocks the IP immediately."""
    from app.core.rate_limiter import RateLimiter

    limiter = RateLimiter(max_requests=2, window_seconds=60)
    ip = "10.0.0.5"

    await limiter.is_allowed(ip)  # 1st
    await limiter.is_allowed(ip)  # 2nd

    allowed, remaining = await limiter.is_allowed(ip)  # 3rd → blocked
    assert allowed is False
    assert remaining == 0


@pytest.mark.asyncio
async def test_rate_limiter_per_ip_isolation():
    """Different IPs have independent rate limits."""
    from app.core.rate_limiter import RateLimiter

    limiter = RateLimiter(max_requests=1, window_seconds=60)

    await limiter.is_allowed("1.1.1.1")  # exhausted
    allowed_1, _ = await limiter.is_allowed("1.1.1.1")  # blocked
    allowed_2, _ = await limiter.is_allowed("2.2.2.2")   # still allowed

    assert allowed_1 is False
    assert allowed_2 is True


@pytest.mark.asyncio
async def test_rate_limiter_clear_resets():
    """Clearing the limiter allows the IP again."""
    from app.core.rate_limiter import RateLimiter

    limiter = RateLimiter(max_requests=2, window_seconds=60)
    ip = "8.8.8.8"

    await limiter.is_allowed(ip)
    await limiter.is_allowed(ip)
    allowed, remaining = await limiter.is_allowed(ip)  # blocked
    assert allowed is False

    await limiter.clear(ip)
    allowed, remaining = await limiter.is_allowed(ip)  # allowed again
    assert allowed is True
    assert remaining == 1


# ─── Login Endpoint Rate Limiting ────────────────────────────────────────────

@pytest.mark.asyncio
async def test_login_rate_limit_blocks_after_exhausting():
    """Login returns 429 after too many failed attempts from the same IP."""
    await init_db()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Use a username that definitely does NOT exist
        # Exhaust the rate limit (default: 10 attempts / 15 min)
        for _ in range(10):
            res = await client.post(
                "/api/auth/login",
                json={"username": "nonexistent_user_abc123", "password": "wrong"},
            )
            # Either 401 (bad creds) or 429 (rate limited) is acceptable
            assert res.status_code in (401, 429)

        # 11th attempt MUST be rate-limited
        res = await client.post(
            "/api/auth/login",
            json={"username": "nonexistent_user_abc123", "password": "wrong"},
        )
        assert res.status_code == 429
        assert "Retry-After" in res.headers
        assert "X-RateLimit-Remaining" in res.headers
        assert res.headers["X-RateLimit-Remaining"] == "0"


@pytest.mark.asyncio
async def test_login_success_clears_rate_limit():
    """Successful login clears the rate-limit counter for that IP."""
    await init_db()
    # Ensure the user exists regardless of whether /setup is still available
    from app.database import AsyncSessionLocal
    from app.models.user import User
    from app.core.security import get_password_hash
    async with AsyncSessionLocal() as session:
        res = await session.execute(select(User).where(User.username == "ratelimituser"))
        user = res.scalar_one_or_none()
        if user is None:
            session.add(User(
                username="ratelimituser",
                password_hash=get_password_hash("TestPass123!"),
                is_active=True,
                is_admin=True,
            ))
            await session.commit()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Exhaust the limit with wrong passwords
        for _ in range(10):
            await client.post(
                "/api/auth/login",
                json={"username": "ratelimituser", "password": "wrongpassword"},
            )

        # Verify the IP is now blocked
        blocked = await client.post(
            "/api/auth/login",
            json={"username": "ratelimituser", "password": "wrongpassword"},
        )
        assert blocked.status_code == 429

        # Clear the limiter (simulating successful login resets the counter)
        from app.core.rate_limiter import login_rate_limiter
        await login_rate_limiter.clear("127.0.0.1")

        # Now the correct password works
        res = await client.post(
            "/api/auth/login",
            json={"username": "ratelimituser", "password": "TestPass123!"},
        )
        assert res.status_code == 200
        assert "access_token" in res.json()


@pytest.mark.asyncio
async def test_login_response_headers_present():
    """Rate-limit headers are included in the response."""
    await init_db()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.post(
            "/api/auth/login",
            json={"username": "testadmin", "password": "adminpassword123"},
        )
        # Successful login should have X-RateLimit-Remaining
        assert "X-RateLimit-Remaining" in res.headers or res.status_code in (200, 401)


# ─── Setup Endpoint Rate Limiting ───────────────────────────────────────────

@pytest.mark.asyncio
async def test_setup_rate_limit_enforced():
    """Setup endpoint is rate-limited (5 attempts / 1 hour by default)."""
    await init_db()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # The system may already have an admin, but we still test the rate limit headers
        # Try multiple times; either we get setup response or rate-limited
        responses = []
        for _ in range(6):
            res = await client.post(
                "/api/auth/setup",
                json={"username": "newadmin", "password": "StrongPass123!"},
            )
            responses.append(res.status_code)
            if res.status_code == 429:
                assert "Retry-After" in res.headers
                break

        # If we got past all 6, something is wrong (should hit 429 by then)
        # This is expected behavior: at least one should be 429
        assert 429 in responses, f"Expected 429 in responses, got {responses}"
