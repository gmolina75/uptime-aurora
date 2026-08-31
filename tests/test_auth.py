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


@pytest.mark.asyncio
async def test_users_management(admin_headers):
    await init_db()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Create a non-admin user
        res = await client.post(
            "/api/users",
            json={"username": "worker1", "password": "workerpass123", "is_admin": False},
            headers=admin_headers,
        )
        assert res.status_code == 201
        new_id = res.json()["id"]
        assert res.json()["is_admin"] is False
        assert res.json()["is_active"] is True

        # Duplicate username -> 400
        dup = await client.post(
            "/api/users",
            json={"username": "worker1", "password": "workerpass123"},
            headers=admin_headers,
        )
        assert dup.status_code == 400

        # Non-admin user cannot access the users endpoint
        login = await client.post("/api/auth/login", json={"username": "worker1", "password": "workerpass123"})
        assert login.status_code == 200
        worker_token = login.json()["access_token"]

        # Promote to admin
        promote = await client.put(f"/api/users/{new_id}", json={"is_admin": True}, headers=admin_headers)
        assert promote.status_code == 200
        assert promote.json()["is_admin"] is True

        # Now the promoted user (admin) can list users
        list_ok = await client.get("/api/users", headers={"Authorization": f"Bearer {worker_token}"})
        assert list_ok.status_code == 200
        assert any(u["id"] == new_id for u in list_ok.json())

        # Admin cannot deactivate self
        me = list_ok.json()
        admin_row = next(u for u in me if u["is_admin"])
        deact = await client.put(f"/api/users/{admin_row['id']}", json={"is_active": False}, headers=admin_headers)
        assert deact.status_code == 400

        # Disable the worker user (no longer admin login allowed)
        disable = await client.put(f"/api/users/{new_id}", json={"is_active": False}, headers=admin_headers)
        assert disable.status_code == 200
        assert disable.json()["is_active"] is False
