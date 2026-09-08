import pytest
from datetime import datetime, timezone, timedelta
from httpx import AsyncClient, ASGITransport
from sqlalchemy import select, func, delete

from app.main import app
from app.database import init_db, AsyncSessionLocal
from app.models.user import User
from app.models.monitor import Monitor
from app.models.heartbeat import Heartbeat
from app.core.security import get_password_hash, create_access_token
from app.services.scheduler import scheduler


async def _admin_headers():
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


@pytest.mark.asyncio
async def test_monitors_geo_and_retention_roundtrip():
    """Region / lat / lng / retention_days persist through create, list and update."""
    await init_db()
    headers = await _admin_headers()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        payload = {
            "name": "Geo Monitor",
            "type": "ping",
            "url": "1.1.1.1",
            "interval": 60,
            "region": "us-east-1",
            "latitude": -0.1807,
            "longitude": -78.4678,
            "retention_days": 15,
        }
        res = await client.post("/api/monitors", json=payload, headers=headers)
        assert res.status_code == 200
        data = res.json()
        monitor_id = data["id"]
        assert data["region"] == "us-east-1"
        assert data["latitude"] == -0.1807
        assert data["longitude"] == -78.4678
        assert data["retention_days"] == 15

        # List endpoint exposes the new fields
        list_res = await client.get("/api/monitors", headers=headers)
        assert list_res.status_code == 200
        listed = next(m for m in list_res.json() if m["id"] == monitor_id)
        assert listed["region"] == "us-east-1"
        assert listed["latitude"] == -0.1807
        assert listed["longitude"] == -78.4678
        assert listed["retention_days"] == 15

        # Update works for geo fields too
        upd = await client.put(
            f"/api/monitors/{monitor_id}",
            json={"region": "eu-central-1", "latitude": 50.11, "longitude": 8.68, "retention_days": 60},
            headers=headers,
        )
        assert upd.status_code == 200
        upd_data = upd.json()
        assert upd_data["region"] == "eu-central-1"
        assert upd_data["latitude"] == 50.11
        assert upd_data["longitude"] == 8.68
        assert upd_data["retention_days"] == 60

        del_res = await client.delete(f"/api/monitors/{monitor_id}", headers=headers)
        assert del_res.status_code == 200


@pytest.mark.asyncio
async def test_settings_retention_validation():
    """Global heartbeat retention is configurable and validated."""
    await init_db()
    headers = await _admin_headers()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        ok_res = await client.post("/api/settings", json={"heartbeat_retention_days": 90}, headers=headers)
        assert ok_res.status_code == 200

        bad_res = await client.post("/api/settings", json={"heartbeat_retention_days": 0}, headers=headers)
        assert bad_res.status_code == 400

        get_res = await client.get("/api/settings", headers=headers)
        assert get_res.status_code == 200
        body = get_res.json()
        assert body["custom_settings"]["heartbeat_retention_days"] == "90"
        assert body["defaults"]["heartbeat_retention_days"] > 0

        # Cleanup so other tests see the default global retention
        cleaner = await client.post("/api/settings", json={"heartbeat_retention_days": 30}, headers=headers)
        assert cleaner.status_code == 200


@pytest.mark.asyncio
async def test_retention_purge_and_per_monitor_override():
    """Purge deletes only heartbeats older than the retention window.

    Global retention (default) applies to monitors without an override while a
    lower per-monitor retention_days purges more aggressively.
    """
    await init_db()
    headers = await _admin_headers()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        now = datetime.now(timezone.utc)

        # Monitor A: uses the global retention -> the 400d-old heartbeat is
        # purged (older than any global default), the 1d one stays.
        m_a = await client.post(
            "/api/monitors",
            json={"name": "Purge A", "type": "ping", "url": "1.1.1.1", "interval": 60},
            headers=headers,
        )
        m_a_id = m_a.json()["id"]

        # Monitor B: override retention_days = 30 -> 400d and 90d gone, 1d stays
        m_b = await client.post(
            "/api/monitors",
            json={"name": "Purge B", "type": "ping", "url": "8.8.8.8", "interval": 60, "retention_days": 30},
            headers=headers,
        )
        m_b_id = m_b.json()["id"]

        async with AsyncSessionLocal() as session:
            # Clear heartbeats created by the API (immediate first check) so the
            # retention assertions are deterministic.
            await session.execute(
                delete(Heartbeat).where(
                    Heartbeat.monitor_id.in_([m_a_id, m_b_id])
                )
            )
            session.add_all([
                Heartbeat(monitor_id=m_a_id, status=1, ping=10.0, timestamp=now - timedelta(days=400)),
                Heartbeat(monitor_id=m_a_id, status=1, ping=10.0, timestamp=now - timedelta(days=1)),
                Heartbeat(monitor_id=m_b_id, status=1, ping=10.0, timestamp=now - timedelta(days=400)),
                Heartbeat(monitor_id=m_b_id, status=1, ping=10.0, timestamp=now - timedelta(days=90)),
                Heartbeat(monitor_id=m_b_id, status=1, ping=10.0, timestamp=now - timedelta(days=1)),
            ])
            await session.commit()

        await scheduler._purge_old_heartbeats()

        async with AsyncSessionLocal() as session:
            count_a = (await session.execute(
                select(func.count(Heartbeat.id)).where(Heartbeat.monitor_id == m_a_id)
            )).scalar_one()
            count_b = (await session.execute(
                select(func.count(Heartbeat.id)).where(Heartbeat.monitor_id == m_b_id)
            )).scalar_one()

        # A keeps only the 1-day-old heartbeat; B keeps only the 1-day-old heartbeat
        assert count_a == 1
        assert count_b == 1

        for mid in (m_a_id, m_b_id):
            await client.delete(f"/api/monitors/{mid}", headers=headers)