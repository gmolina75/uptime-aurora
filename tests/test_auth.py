import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from app.main import app
from app.database import init_db
from app.core.security import get_password_hash, verify_password, create_access_token, decode_access_token

@pytest.mark.asyncio
async def test_password_hashing():
    pwd = "supersecretpassword123"
    hashed = get_password_hash(pwd)
    assert verify_password(pwd, hashed) is True
    assert verify_password("wrongpassword", hashed) is False

@pytest.mark.asyncio
async def test_jwt_tokens():
    token = create_access_token({"sub": "testuser", "user_id": 99})
    assert isinstance(token, str)
    payload = decode_access_token(token)
    assert payload is not None
    assert payload.get("sub") == "testuser"
    assert payload.get("user_id") == 99

@pytest.mark.asyncio
async def test_auth_api_flow():
    await init_db()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Check setup needed
        res = await client.get("/api/auth/setup-check")
        assert res.status_code == 200
        data = res.json()
        assert "need_setup" in data
