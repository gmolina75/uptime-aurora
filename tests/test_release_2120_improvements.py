import datetime as dt
import io
import json
from unittest.mock import AsyncMock, patch

import pytest
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID
from fastapi.testclient import TestClient
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select, text
from starlette.websockets import WebSocketDisconnect

from app.core.security import create_access_token
from app.database import AsyncSessionLocal, init_db
from app.main import app
from app.models.heartbeat import Heartbeat
from app.models.incident import Incident
from app.models.maintenance import Maintenance
from app.models.monitor import Monitor, MonitorStatus, MonitorType
from app.models.notification import MonitorNotification, Notification
from app.models.status_page import StatusPage
from app.models.user import User
from app.services.checker import _parse_der_cert_expiry_days, get_ssl_expiry_days
from app.services.scheduler import MonitorScheduler, ssl_alert_level


@pytest.mark.asyncio
async def test_slow_threshold_alerts_fire_while_monitor_stays_up():
    """Slow threshold alerts and recovery must fire even without UP/DOWN transitions."""
    await init_db()
    sched = MonitorScheduler()

    async with AsyncSessionLocal() as session:
        notif = Notification(
            name="Slow Test Channel",
            type="webhook",
            config=json.dumps({"url": "http://example.invalid/hook"}),
            is_default=True,
            active=True,
        )
        mon = Monitor(
            name="Slow API",
            type=MonitorType.HTTP,
            url="https://example.invalid",
            interval=60,
            active=True,
            status=MonitorStatus.UP,
            slow_threshold_ms=200,
        )
        session.add_all([notif, mon])
        await session.commit()
        await session.refresh(mon)
        mon_id = mon.id

    sent_alerts = []

    async def fake_send_alert(**kwargs):
        sent_alerts.append(kwargs)
        return True

    with patch("app.services.checker.CheckerService.check_http", new=AsyncMock(return_value=(True, 450.0, "HTTP 200 OK", None))), \
         patch("app.services.notifier.NotifierService.send_alert", side_effect=fake_send_alert):
        await sched._execute_check(mon_id)
        if sched._notif_tasks:
            await list(sched._notif_tasks)[0]

    assert any("SLOW:" in a["status_msg"] for a in sent_alerts), "Expected SLOW alert when UP and ping > threshold"

    sent_alerts.clear()
    with patch("app.services.checker.CheckerService.check_http", new=AsyncMock(return_value=(True, 50.0, "HTTP 200 OK", None))), \
         patch("app.services.notifier.NotifierService.send_alert", side_effect=fake_send_alert):
        await sched._execute_check(mon_id)
        if sched._notif_tasks:
            await list(sched._notif_tasks)[0]

    assert any("Speed recovered:" in a["status_msg"] for a in sent_alerts), "Expected slow recovery alert"


def test_expired_ssl_cert_der_reports_negative_days_and_critical_level():
    """Expired certificates must return negative days_left and trigger 'critical' SSL alert level."""
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    subject = issuer = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "expired.example.test")])
    now = dt.datetime.now(dt.timezone.utc)
    cert = (
        x509.CertificateBuilder()
        .subject_name(subject)
        .issuer_name(issuer)
        .public_key(key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - dt.timedelta(days=30))
        .not_valid_after(now - dt.timedelta(days=5))
        .sign(key, hashes.SHA256())
    )
    der = cert.public_bytes(serialization.Encoding.DER)

    days_left = _parse_der_cert_expiry_days(der)
    assert days_left is not None and days_left <= -5
    assert ssl_alert_level(days_left, 14) == "critical"

    # Also verify get_ssl_expiry_days falls back to DER on SSLCertVerificationError
    import ssl as ssl_mod
    with patch("socket.create_connection", side_effect=ssl_mod.SSLCertVerificationError("certificate has expired")), \
         patch("app.services.checker._fetch_peer_cert_der", return_value=der):
        fallback_days = get_ssl_expiry_days("expired.example.test", 443)
        assert fallback_days is not None and fallback_days <= -5


@pytest.mark.asyncio
async def test_sqlite_foreign_keys_pragma_enabled_on_sessions():
    """SQLite PRAGMA foreign_keys must be enabled on every new session connection."""
    await init_db()
    async with AsyncSessionLocal() as session:
        fk = await session.scalar(text("PRAGMA foreign_keys;"))
        assert fk == 1


@pytest.mark.asyncio
async def test_backup_export_import_full_roundtrip(admin_headers):
    """Backup export/import must preserve extended monitor fields, incidents, maintenances, and remap status page IDs."""
    await init_db()
    async with AsyncSessionLocal() as session:
        mon = Monitor(
            name="Backup Extended Monitor",
            type=MonitorType.HTTP,
            url="https://backup.example.test",
            interval=60,
            active=False,
            tags="prod,api",
            slow_threshold_ms=350,
            ssl_warn_days=14,
            ndm_enabled=True,
            ndm_threshold=2,
            ndm_window=4,
            schedule_enabled=True,
            schedule_start=8,
            schedule_end=18,
            schedule_days="1,2,3,4,5",
        )
        notif = Notification(
            name="Backup Webhook",
            type="webhook",
            config=json.dumps({"url": "https://hooks.example.test/1"}),
            is_default=False,
            active=True,
        )
        session.add_all([mon, notif])
        await session.flush()

        session.add(MonitorNotification(monitor_id=mon.id, notification_id=notif.id))
        page = StatusPage(
            slug="backup-remap-test",
            title="Backup Status Page",
            published=True,
            monitors_json=json.dumps([mon.id]),
        )
        session.add(page)
        await session.flush()

        inc = Incident(
            status_page_id=page.id,
            title="Planned Upgrade",
            content="Upgrading database",
            style="info",
            pin=True,
        )
        now = dt.datetime.now(dt.timezone.utc)
        mw = Maintenance(
            monitor_id=mon.id,
            name="Nightly Window",
            start=now,
            end=now + dt.timedelta(hours=1),
            active=True,
        )
        session.add_all([inc, mw])
        await session.commit()
        old_mon_id = mon.id
        old_page_id = page.id

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        exp_res = await client.get("/api/backup/export", headers=admin_headers)
        assert exp_res.status_code == 200
        backup = exp_res.json()

        # Verify extended fields exported
        exported_mon = next(m for m in backup["monitors"] if m["name"] == "Backup Extended Monitor")
        assert exported_mon["tags"] == "prod,api"
        assert exported_mon["slow_threshold_ms"] == 350
        assert exported_mon["ndm_enabled"] is True
        assert any(i["title"] == "Planned Upgrade" for i in backup["incidents"])
        assert any(mw["name"] == "Nightly Window" for mw in backup["maintenances"])
        assert any(mn["monitor_id"] == old_mon_id for mn in backup["monitor_notifications"])

        # Change slug so import creates a fresh status page and remaps monitor IDs
        for p in backup["status_pages"]:
            if p["slug"] == "backup-remap-test":
                p["slug"] = "backup-remap-restored"

        backup_bytes = json.dumps(backup).encode("utf-8")
        imp_res = await client.post(
            "/api/backup/import",
            files={"file": ("backup.json", io.BytesIO(backup_bytes), "application/json")},
            headers=admin_headers,
        )
        assert imp_res.status_code == 200
        assert imp_res.json().get("success") is True

    async with AsyncSessionLocal() as session:
        restored_page = (
            await session.execute(select(StatusPage).where(StatusPage.slug == "backup-remap-restored"))
        ).scalar_one()
        remapped_ids = json.loads(restored_page.monitors_json)
        assert len(remapped_ids) == 1
        assert remapped_ids[0] != old_mon_id

        restored_mon = await session.get(Monitor, remapped_ids[0])
        assert restored_mon is not None
        assert restored_mon.tags == "prod,api"
        assert restored_mon.slow_threshold_ms == 350
        assert restored_mon.ndm_enabled is True

        restored_incidents = (
            await session.execute(select(Incident).where(Incident.status_page_id == restored_page.id))
        ).scalars().all()
        assert len(restored_incidents) == 1
        assert restored_incidents[0].title == "Planned Upgrade"
        assert restored_page.id != old_page_id


@pytest.mark.asyncio
async def test_websocket_requires_authentication(admin_headers):
    """WebSocket /api/ws must reject unauthenticated clients and accept valid JWT tokens."""
    await init_db()
    token = admin_headers["Authorization"].split(" ", 1)[1]

    sync_client = TestClient(app)
    # Unauthenticated should be rejected
    with pytest.raises(WebSocketDisconnect) as exc_info:
        with sync_client.websocket_connect("/api/ws"):
            pass
    assert exc_info.value.code == 1008

    # Invalid token should be rejected
    with pytest.raises(WebSocketDisconnect) as exc_info:
        with sync_client.websocket_connect("/api/ws?token=invalid.jwt.token"):
            pass
    assert exc_info.value.code == 1008

    # Valid JWT should connect and handle ping/pong
    with sync_client.websocket_connect(f"/api/ws?token={token}") as ws:
        welcome = json.loads(ws.receive_text())
        assert welcome["event"] == "connected"
        ws.send_text(json.dumps({"event": "ping"}))
        pong = json.loads(ws.receive_text())
        assert pong["event"] == "pong"
