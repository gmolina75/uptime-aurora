import pytest
from httpx import AsyncClient, ASGITransport
from sqlalchemy import select
from app.main import app
from app.database import init_db, AsyncSessionLocal
from app.models.user import User
from app.models.monitor import Monitor
from app.core.security import get_password_hash, create_access_token

@pytest.mark.asyncio
async def test_monitors_crud_and_push():
    await init_db()

    # Create a test user in DB if not exists
    async with AsyncSessionLocal() as session:
        user_res = await session.execute(select(User).where(User.username == "testadmin"))
        user = user_res.scalar_one_or_none()
        if not user:
            user = User(
                username="testadmin",
                password_hash=get_password_hash("adminpassword123"),
                is_active=True,
                is_admin=True
            )
            session.add(user)
            await session.commit()
            await session.refresh(user)

    token = create_access_token({"sub": "testadmin", "user_id": user.id})
    headers = {"Authorization": f"Bearer {token}"}

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Create Monitor
        create_payload = {
            "name": "Google DNS Test",
            "type": "dns",
            "url": "google.com",
            "interval": 60,
            "dns_resolve_type": "A"
        }
        res = await client.post("/api/monitors", json=create_payload, headers=headers)
        assert res.status_code == 200
        monitor_data = res.json()
        assert monitor_data["name"] == "Google DNS Test"
        monitor_id = monitor_data["id"]

        # List Monitors
        list_res = await client.get("/api/monitors", headers=headers)
        assert list_res.status_code == 200
        monitors_list = list_res.json()
        assert any(m["id"] == monitor_id for m in monitors_list)

        # Pause Monitor
        pause_res = await client.post(f"/api/monitors/{monitor_id}/pause", headers=headers)
        assert pause_res.status_code == 200

        # Resume Monitor
        resume_res = await client.post(f"/api/monitors/{monitor_id}/resume", headers=headers)
        assert resume_res.status_code == 200

        # Create Push Monitor
        push_payload = {
            "name": "Backup Cron Job",
            "type": "push",
            "interval": 120
        }
        push_res = await client.post("/api/monitors", json=push_payload, headers=headers)
        assert push_res.status_code == 200
        push_data = push_res.json()
        push_token = push_data["push_token"]
        assert push_token is not None

        # Call Push endpoint
        push_ping_res = await client.get(f"/api/push/{push_token}?status=up&msg=BackupOK&ping=5.5")
        assert push_ping_res.status_code == 200
        assert push_ping_res.json().get("ok") is True

        # Delete Monitor
        del_res = await client.delete(f"/api/monitors/{monitor_id}", headers=headers)
        assert del_res.status_code == 200


@pytest.mark.asyncio
async def test_monitors_udp_protocol_and_schedule_roundtrip():
    await init_db()

    async with AsyncSessionLocal() as session:
        user_res = await session.execute(select(User).where(User.username == "testadmin"))
        user = user_res.scalar_one_or_none()
        if not user:
            user = User(
                username="testadmin",
                password_hash=get_password_hash("adminpassword123"),
                is_active=True,
                is_admin=True,
            )
            session.add(user)
            await session.commit()
            await session.refresh(user)

    token = create_access_token({"sub": "testadmin", "user_id": user.id})
    headers = {"Authorization": f"Bearer {token}"}

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        payload = {
            "name": "UDP NTP",
            "type": "port",
            "url": "127.0.0.1",
            "port": 123,
            "protocol": "udp",
            "timeout": 1,
            "interval": 60,
            "schedule_enabled": True,
            "schedule_start": 22,
            "schedule_end": 6,
            "schedule_days": "1,2,3,4,5",
        }
        res = await client.post("/api/monitors", json=payload, headers=headers)
        assert res.status_code == 200
        data = res.json()
        assert data["protocol"] == "udp"
        assert data["schedule_enabled"] is True
        assert data["schedule_start"] == 22
        assert data["schedule_end"] == 6
        assert data["schedule_days"] == "1,2,3,4,5"
        monitor_id = data["id"]

        # Update schedule
        update = {"schedule_enabled": False, "protocol": "tcp"}
        upd = await client.put(f"/api/monitors/{monitor_id}", json=update, headers=headers)
        assert upd.status_code == 200
        upd_data = upd.json()
        assert upd_data["schedule_enabled"] is False
        assert upd_data["protocol"] == "tcp"

        # Delete Monitor
        del_res = await client.delete(f"/api/monitors/{monitor_id}", headers=headers)
        assert del_res.status_code == 200


@pytest.mark.asyncio
async def test_monitors_ndm_roundtrip():
    """N-of-M failure alerting fields should persist on create and update."""
    await init_db()

    async with AsyncSessionLocal() as session:
        user_res = await session.execute(select(User).where(User.username == "testadmin"))
        user = user_res.scalar_one_or_none()
        if not user:
            user = User(
                username="testadmin",
                password_hash=get_password_hash("adminpassword123"),
                is_active=True,
                is_admin=True,
            )
            session.add(user)
            await session.commit()
            await session.refresh(user)

    token = create_access_token({"sub": "testadmin", "user_id": user.id})
    headers = {"Authorization": f"Bearer {token}"}

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        payload = {
            "name": "NDM Monitor",
            "type": "port",
            "url": "127.0.0.1",
            "port": 1,
            "interval": 60,
            "max_retries": 1,
            "ndm_enabled": True,
            "ndm_threshold": 3,
            "ndm_window": 5,
        }
        res = await client.post("/api/monitors", json=payload, headers=headers)
        assert res.status_code == 200
        data = res.json()
        assert data["ndm_enabled"] is True
        assert data["ndm_threshold"] == 3
        assert data["ndm_window"] == 5
        monitor_id = data["id"]

        # Update N-de-M settings
        upd = await client.put(
            f"/api/monitors/{monitor_id}",
            json={"ndm_enabled": False, "ndm_threshold": 2, "ndm_window": 4},
            headers=headers,
        )
        assert upd.status_code == 200
        upd_data = upd.json()
        assert upd_data["ndm_enabled"] is False
        assert upd_data["ndm_threshold"] == 2
        assert upd_data["ndm_window"] == 4

        # Delete Monitor
        del_res = await client.delete(f"/api/monitors/{monitor_id}", headers=headers)
        assert del_res.status_code == 200
