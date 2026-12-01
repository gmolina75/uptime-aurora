"""Console tests use in-memory HTTP and Textual's headless terminal driver."""

import asyncio
import json

import httpx
import pytest
from textual.widgets import DataTable, Input, Select, Static

from aurora_console.api import (
    AuroraClient,
    ConsoleError,
    Monitor,
    SessionExpired,
    server_url,
)
from aurora_console.ui import AuroraConsole, DashboardScreen, LoginScreen

TOKEN = "test-jwt-not-for-production"


def monitor(mid=1, name="Web principal", status=1, **kwargs):
    return {
        "id": mid,
        "name": name,
        "type": "http",
        "url": "https://example.com",
        "status": status,
        "active": True,
        "last_ping_ms": 42,
        "uptime_24h": 99.9,
        "uptime_30d": 99.8,
        "interval": 60,
        "cert_expiry_days": 70,
        "tags": "produccion",
        "recent_heartbeats": [{"status": 1}] * 8,
        **kwargs,
    }


class Server:
    def __init__(self):
        self.monitors = [monitor(), monitor(2, "API de pagos", 0)]
        self.fail = None
        self.login_status = 200
        self.requests = []
        self.gate = None

    async def handle(self, request):
        self.requests.append(request)
        if request.url.path.endswith("/api/auth/login"):
            if self.login_status != 200:
                return httpx.Response(
                    self.login_status,
                    json={"detail": "never-show-this-private-response"},
                )
            return httpx.Response(
                200,
                json={
                    "access_token": TOKEN,
                    "user": {"username": "operador"},
                    "app_version": "2.13.0",
                },
            )
        assert request.method == "GET"
        assert request.headers.get("Authorization") == "Bearer " + TOKEN
        if self.gate:
            await self.gate.wait()
        if self.fail == "network":
            raise httpx.ConnectError("private-internal-details", request=request)
        if self.fail:
            return httpx.Response(
                self.fail, json={"detail": "private-internal-details"}
            )
        return httpx.Response(200, json=self.monitors)

    def client(self, url="http://localhost:3001"):
        return AuroraClient(url, transport=httpx.MockTransport(self.handle))


async def sign_in(app, pilot):
    app.screen.query_one("#username", Input).value = "operador"
    app.screen.query_one("#password", Input).value = "secret-password"
    await pilot.click("#login-button")
    await pilot.pause()
    await pilot.pause()


@pytest.mark.parametrize(
    "url",
    [
        "ftp://example.com",
        "http://user:pass@example.com",
        "http://host?token=secret",
        "http://host#section",
        "http://host:invalid",
        "not-a-url",
    ],
)
def test_console_rejects_unsafe_server_urls(url):
    with pytest.raises(ValueError):
        server_url(url)


def test_console_display_does_not_retain_monitor_secrets():
    item = Monitor.from_api(
        monitor(
            url="https://admin:password@example.com:8443/status?api_key=private#secret",
            headers="sensitive-header",
            push_token="sensitive-push",
        )
    )
    assert item.target == "https://example.com:8443/status"
    assert "private" not in repr(item) and "password" not in repr(item)
    assert not hasattr(item, "headers") and not hasattr(item, "push_token")
    assert (
        Monitor.from_api(monitor(type="push", url="push://private-token")).target
        == "Heartbeat recibido por el servidor"
    )
    assert Monitor.from_api(monitor(recent_heartbeats=[])).uptime_24h is None
    assert (
        Monitor.from_api(monitor(type="port", url="db.internal", port=5432)).target
        == "db.internal:5432"
    )


@pytest.mark.asyncio
async def test_console_auth_and_reads_preserve_base_path():
    server = Server()
    client = server.client("https://example.com/aurora")
    try:
        await client.login("operador", "secret-password")
        items = await client.monitors()
        assert len(items) == 2
        assert [request.url.path for request in server.requests] == [
            "/aurora/api/auth/login",
            "/aurora/api/monitors",
        ]
        assert json.loads(server.requests[0].content)["password"] == "secret-password"
        assert [request.method for request in server.requests] == ["POST", "GET"]
        client.logout()
        assert not client.authenticated and client.username == ""
        with pytest.raises(SessionExpired):
            await client.monitors()
    finally:
        await client.close()


@pytest.mark.asyncio
@pytest.mark.parametrize("status", [401, 403, 429, 500])
async def test_console_login_errors_do_not_expose_response_body(status):
    server = Server()
    server.login_status = status
    client = server.client()
    try:
        with pytest.raises(ConsoleError) as error:
            await client.login("operador", "secret-password")
        assert "never-show" not in str(error.value)
        assert not client.authenticated
    finally:
        await client.close()


@pytest.mark.asyncio
async def test_console_dashboard_filters_details_and_logout():
    server = Server()
    server.monitors.append(monitor(3, "[red]Texto literal[/red]"))
    client = server.client()
    app = AuroraConsole(client=client)
    try:
        async with app.run_test(size=(120, 40)) as pilot:
            assert isinstance(app.screen, LoginScreen)
            assert app.screen.query_one("#password", Input).password
            await sign_in(app, pilot)
            assert isinstance(app.screen, DashboardScreen)
            table = app.screen.query_one("#monitors", DataTable)
            assert table.row_count == 3
            assert table.get_row_at(0)[1].plain == "API de pagos"
            app.screen.query_one("#search", Input).value = "web"
            await pilot.pause()
            assert table.row_count == 1
            assert app.screen._selected_id == 1
            app.screen.query_one("#search", Input).value = "does-not-exist"
            await pilot.pause()
            assert table.row_count == 0
            assert app.screen._selected_id is None
            await pilot.press("escape")
            await pilot.pause()
            app.screen.query_one("#status-filter", Select).value = "0"
            await pilot.pause()
            assert table.row_count == 1
            await pilot.press("ctrl+l")
            await pilot.pause()
            assert isinstance(app.screen, LoginScreen)
            assert not client.authenticated and not app.monitors
            assert app.screen.query_one("#password", Input).value == ""
            assert all(r.method == "GET" for r in server.requests[1:])
    finally:
        await client.close()


@pytest.mark.asyncio
async def test_console_stale_state_recovers_and_expired_session_clears_data():
    server = Server()
    client = server.client()
    app = AuroraConsole(client=client)
    try:
        async with app.run_test(size=(100, 35)) as pilot:
            await sign_in(app, pilot)
            server.fail = "network"
            worker = app.screen.refresh_monitors()
            await worker.wait()
            await pilot.pause()
            assert app.screen.query_one("#connection", Static).has_class("stale")
            assert len(app.monitors) == 2
            server.fail = None
            await app.screen.refresh_monitors().wait()
            assert not app.screen.query_one("#connection", Static).has_class("stale")
            server.fail = 401
            await app.screen.refresh_monitors().wait()
            await pilot.pause()
            assert isinstance(app.screen, LoginScreen)
            assert not app.monitors and not client.authenticated
    finally:
        await client.close()


@pytest.mark.asyncio
async def test_console_empty_configuration_and_small_terminal():
    server = Server()
    server.monitors = []
    client = server.client()
    app = AuroraConsole(client=client)
    try:
        async with app.run_test(size=(80, 24)) as pilot:
            app.screen.query_one("#username", Input).value = "operador"
            app.screen.query_one("#password", Input).value = "secret-password"
            app.screen.query_one("#password", Input).focus()
            await pilot.press("enter")
            await pilot.pause()
            await pilot.pause()
            assert isinstance(app.screen, DashboardScreen)
            assert app.screen.query_one("#monitors", DataTable).row_count == 0
            assert app.screen.query_one("#monitor-content").has_class("compact")
            assert app.screen.query_one("#empty", Static).display
    finally:
        await client.close()


@pytest.mark.asyncio
async def test_console_does_not_overlap_refreshes_or_restore_data_after_logout():
    server = Server()
    client = server.client()
    app = AuroraConsole(client=client)
    try:
        async with app.run_test(size=(120, 40)) as pilot:
            await sign_in(app, pilot)
            server.gate = asyncio.Event()
            screen = app.screen
            screen.refresh_monitors()
            await pilot.pause()
            second = screen.refresh_monitors()
            await second.wait()
            assert len(server.requests) == 3  # login, initial read, pending refresh
            await app.logout()
            server.gate.set()
            await pilot.pause()
            assert not app.monitors and not client.authenticated
            assert isinstance(app.screen, LoginScreen)
    finally:
        await client.close()


@pytest.mark.asyncio
async def test_console_reads_existing_backend_configuration_as_regular_user():
    from sqlalchemy import select

    from app.core.security import get_password_hash
    from app.database import AsyncSessionLocal, init_db
    from app.main import app as server_app
    from app.models.monitor import Monitor as StoredMonitor
    from app.models.user import User

    await init_db()
    async with AsyncSessionLocal() as session:
        session.add(
            User(
                username="console-reader",
                password_hash=get_password_hash("ConsoleTestPassword"),
                is_active=True,
                is_admin=False,
            )
        )
        stored = StoredMonitor(
            name="Configuración existente",
            type="push",
            active=False,
            status=3,
            interval=120,
            tags="infraestructura",
        )
        session.add(stored)
        await session.commit()
        await session.refresh(stored)
        monitor_id = stored.id
    client = AuroraClient("http://test", transport=httpx.ASGITransport(app=server_app))
    try:
        await client.login("console-reader", "ConsoleTestPassword")
        items = await client.monitors()
        item = next(item for item in items if item.id == monitor_id)
        assert item.name == "Configuración existente" and item.status == 3
        assert item.interval == 120 and item.tags == "infraestructura"
        async with AsyncSessionLocal() as session:
            stored = await session.scalar(
                select(StoredMonitor).where(StoredMonitor.id == monitor_id)
            )
            assert stored.active is False and stored.interval == 120
    finally:
        await client.close()


def test_console_status_colors_match_web_palette():
    from pathlib import Path

    from aurora_console.ui import DOWN, HEARTBEAT_COLORS, PAUSED, PENDING, UP

    css = Path("app/static/css/style.css").read_text(encoding="utf-8")
    for name, color in (
        ("up", UP),
        ("down", DOWN),
        ("pending", PENDING),
        ("paused", PAUSED),
    ):
        assert f"--color-{name}: {color};" in css
    assert HEARTBEAT_COLORS == {0: DOWN, 1: UP, 2: PENDING, 3: PAUSED}
