import pytest
from datetime import datetime, timezone, timedelta
from httpx import AsyncClient, ASGITransport
from sqlalchemy import select

from app.main import app
from app.database import init_db, AsyncSessionLocal
from app.models.user import User
from app.models.heartbeat import Heartbeat
from app.models.audit import AuditLog
from app.core.security import get_password_hash, create_access_token

async def _client():
    await init_db()
    transport = ASGITransport(app=app)
    return AsyncClient(transport=transport, base_url="http://test")


async def _ensure_testadmin():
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
    return {"Authorization": f"Bearer {create_access_token({'sub': 'testadmin', 'user_id': user.id})}"}


@pytest.mark.asyncio
async def test_tags_slow_threshold_ssl_roundtrip():
    headers = await _ensure_testadmin()
    async with await _client() as client:
        payload = {
            "name": "V2 Tags Monitor",
            "type": "push",
            "interval": 60,
            "tags": "prod, web, backend",
            "slow_threshold_ms": 1500,
            "ssl_warn_days": 14,
        }
        res = await client.post("/api/monitors", json=payload, headers=headers)
        assert res.status_code == 200
        data = res.json()
        assert data["tags"] == "prod, web, backend"
        assert data["slow_threshold_ms"] == 1500
        assert data["ssl_warn_days"] == 14
        monitor_id = data["id"]

        # Listed monitor preserves v2 fields
        lst = await client.get("/api/monitors", headers=headers)
        assert lst.status_code == 200
        row = next(m for m in lst.json() if m["id"] == monitor_id)
        assert row["tags"] == "prod, web, backend"
        assert row["slow_threshold_ms"] == 1500
        assert row["ssl_warn_days"] == 14

        # Update removes slow threshold and changes tags
        upd = await client.put(
            f"/api/monitors/{monitor_id}",
            json={"tags": "prod", "slow_threshold_ms": None, "ssl_warn_days": 30},
            headers=headers,
        )
        assert upd.status_code == 200
        upd_data = upd.json()
        assert upd_data["tags"] == "prod"
        assert upd_data["slow_threshold_ms"] is None
        assert upd_data["ssl_warn_days"] == 30

        await client.delete(f"/api/monitors/{monitor_id}", headers=headers)


@pytest.mark.asyncio
async def test_maintenance_windows_crud():
    headers = await _ensure_testadmin()
    async with await _client() as client:
        # Create a push monitor to attach the maintenance window to
        mon = await client.post(
            "/api/monitors",
            json={"name": "V2 Maint Monitor", "type": "push", "interval": 60},
            headers=headers,
        )
        assert mon.status_code == 200
        monitor_id = mon.json()["id"]

        now = datetime.now(timezone.utc)
        payload = {
            "monitor_id": monitor_id,
            "name": "Nightly deploy",
            "start": (now - timedelta(hours=1)).isoformat(),
            "end": (now + timedelta(hours=1)).isoformat(),
            "active": True,
        }
        res = await client.post("/api/maintenance", json=payload, headers=headers)
        assert res.status_code == 200
        maint = res.json()
        assert maint["monitor_id"] == monitor_id
        assert maint["name"] == "Nightly deploy"
        maint_id = maint["id"]

        # Invalid window (end before start) -> 400
        bad = await client.post(
            "/api/maintenance",
            json={
                "monitor_id": monitor_id,
                "name": "Bad window",
                "start": (now + timedelta(hours=2)).isoformat(),
                "end": (now + timedelta(hours=1)).isoformat(),
            },
            headers=headers,
        )
        assert bad.status_code == 400

        # List includes the window
        lst = await client.get("/api/maintenance", headers=headers)
        assert lst.status_code == 200
        assert any(w["id"] == maint_id for w in lst.json())

        # Delete
        dl = await client.delete(f"/api/maintenance/{maint_id}", headers=headers)
        assert dl.status_code == 200
        lst2 = await client.get("/api/maintenance", headers=headers)
        assert not any(w["id"] == maint_id for w in lst2.json())

        await client.delete(f"/api/monitors/{monitor_id}", headers=headers)


@pytest.mark.asyncio
async def test_notification_assignment_per_monitor():
    headers = await _ensure_testadmin()
    async with await _client() as client:
        notif = await client.post(
            "/api/notifications",
            json={
                "name": "Ops Webhook",
                "type": "webhook",
                "config": '{"url": "https://example.com/hook", "method": "POST"}',
                "is_default": False,
                "active": True,
            },
            headers=headers,
        )
        assert notif.status_code == 200
        notif_id = notif.json()["id"]

        mon = await client.post(
            "/api/monitors",
            json={"name": "V2 Notif Monitor", "type": "push", "interval": 60},
            headers=headers,
        )
        assert mon.status_code == 200
        monitor_id = mon.json()["id"]

        # Not assigned yet
        empty = await client.get(f"/api/notifications/monitor/{monitor_id}", headers=headers)
        assert empty.status_code == 200
        assert empty.json() == []

        # Assign
        assign = await client.post(f"/api/notifications/monitor/{monitor_id}/{notif_id}", headers=headers)
        assert assign.status_code == 200
        assert assign.json()["assigned"] is True

        # Appears in the monitor assignment list
        assigned = await client.get(f"/api/notifications/monitor/{monitor_id}", headers=headers)
        assert assigned.status_code == 200
        assert any(n["id"] == notif_id for n in assigned.json())

        # Idempotent re-assign
        assign2 = await client.post(f"/api/notifications/monitor/{monitor_id}/{notif_id}", headers=headers)
        assert assign2.status_code == 200

        # Remove
        unassign = await client.delete(f"/api/notifications/monitor/{monitor_id}/{notif_id}", headers=headers)
        assert unassign.status_code == 200
        assert unassign.json()["assigned"] is False

        gone = await client.get(f"/api/notifications/monitor/{monitor_id}", headers=headers)
        assert gone.json() == []

        await client.delete(f"/api/monitors/{monitor_id}", headers=headers)
        await client.delete(f"/api/notifications/{notif_id}", headers=headers)


@pytest.mark.asyncio
async def test_audit_log_records_login_and_admin_only():
    headers = await _ensure_testadmin()
    async with await _client() as client:
        # Perform a login to generate an audit entry
        login = await client.post("/api/auth/login", json={"username": "testadmin", "password": "adminpassword123"})
        assert login.status_code == 200

        # Admin can read the audit log and the login action is present
        log = await client.get("/api/audit/log?limit=100", headers=headers)
        assert log.status_code == 200
        entries = log.json()
        assert isinstance(entries, list)
        assert any(e["action"] == "login" and e["username"] == "testadmin" for e in entries)


@pytest.mark.asyncio
async def test_extended_stats_percentiles():
    headers = await _ensure_testadmin()
    async with await _client() as client:
        mon = await client.post(
            "/api/monitors",
            json={"name": "V2 Stats Monitor", "type": "push", "interval": 60},
            headers=headers,
        )
        assert mon.status_code == 200
        monitor_id = mon.json()["id"]

        # Seed heartbeats directly: UP entries with varied pings plus one DOWN
        now = datetime.now(timezone.utc)
        async with AsyncSessionLocal() as session:
            for i, ping in enumerate([100, 110, 120, 200, 300], start=1):
                session.add(Heartbeat(
                    monitor_id=monitor_id,
                    status=1,
                    msg="UP",
                    ping=ping,
                    timestamp=now - timedelta(hours=i),
                ))
            session.add(Heartbeat(
                monitor_id=monitor_id,
                status=0,
                msg="DOWN",
                ping=None,
                timestamp=now - timedelta(hours=20),
            ))
            await session.commit()

        stats = await client.get(f"/api/heartbeats/{monitor_id}/stats", headers=headers)
        assert stats.status_code == 200
        data = stats.json()
        assert data["monitor_id"] == monitor_id
        assert data["p50_24h"] == 120  # nearest-rank: sorted [100,110,120,200,300]
        assert data["p95_24h"] == 300
        assert data["heartbeats_count"] >= 6
        assert "uptime_7d" in data
        assert "p50_7d" in data
        assert "p95_7d" in data

        # The injected DOWN heartbeat (within 24h) lowers uptime below 100%
        assert data["uptime_24h"] < 100.0
        assert data["uptime_7d"] == pytest.approx(data["uptime_24h"])

        await client.delete(f"/api/monitors/{monitor_id}", headers=headers)


@pytest.mark.asyncio
async def test_admin_only_v2_endpoints():
    """Non-admin users must be rejected (403) from maintenance and audit endpoints."""
    headers = await _ensure_testadmin()
    async with await _client() as client:
        # Create a non-admin user
        res = await client.post(
            "/api/users",
            json={"username": "viewer1", "password": "viewerpass123", "is_admin": False},
            headers=headers,
        )
        assert res.status_code == 201

        login = await client.post("/api/auth/login", json={"username": "viewer1", "password": "viewerpass123"})
        assert login.status_code == 200
        viewer = {"Authorization": f"Bearer {login.json()['access_token']}"}

        assert (await client.get("/api/maintenance", headers=viewer)).status_code == 403
        assert (await client.get("/api/audit/log", headers=viewer)).status_code == 403

        # Admin can access both
        assert (await client.get("/api/maintenance", headers=headers)).status_code == 200
        assert (await client.get("/api/audit/log?limit=1", headers=headers)).status_code == 200