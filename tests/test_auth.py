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
async def test_change_password_endpoint(admin_headers):
    await init_db()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Wrong current password -> 400
        res = await client.post(
            "/api/auth/change-password",
            json={"current_password": "totallywrong", "new_password": "newpass123"},
            headers=admin_headers,
        )
        assert res.status_code == 400

        # Login to get the real current password (testadmin/adminpassword123 from conftest)
        login = await client.post(
            "/api/auth/login",
            json={"username": "testadmin", "password": "adminpassword123"},
        )
        assert login.status_code == 200
        token = login.json()["access_token"]
        auth = {"Authorization": f"Bearer {token}"}

        # Correct current password -> 200
        res = await client.post(
            "/api/auth/change-password",
            json={"current_password": "adminpassword123", "new_password": "newpass123"},
            headers=auth,
        )
        assert res.status_code == 200

        # Old password no longer works, new one does
        old = await client.post("/api/auth/login", json={"username": "testadmin", "password": "adminpassword123"})
        assert old.status_code == 401
        new = await client.post("/api/auth/login", json={"username": "testadmin", "password": "newpass123"})
        assert new.status_code == 200

        # Restore original password to not break other tests
        restore = await client.post(
            "/api/auth/change-password",
            json={"current_password": "newpass123", "new_password": "adminpassword123"},
            headers={"Authorization": f"Bearer {new.json()['access_token']}"},
        )
        assert restore.status_code == 200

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
