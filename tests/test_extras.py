import asyncio
import pytest
from httpx import AsyncClient, ASGITransport

from app.main import app
from app.database import init_db


@pytest.mark.asyncio
async def test_health_endpoint():
    await init_db()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.get("/api/health")
        assert res.status_code == 200
        data = res.json()
        assert data["status"] == "ok"
        assert data["db"] == "ok"
        assert "version" in data


@pytest.mark.asyncio
async def test_unknown_api_returns_json_404():
    await init_db()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.get("/api/this-route-does-not-exist")
        assert res.status_code == 404
        assert res.headers["content-type"].startswith("application/json")
        assert res.json()["detail"] == "Not Found"


@pytest.mark.asyncio
async def test_downtime_duration_on_push_recovery(admin_headers):
    await init_db()
    headers = admin_headers

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        push_payload = {"name": "Duration Test", "type": "push", "interval": 60}
        push_res = await client.post("/api/monitors", json=push_payload, headers=headers)
        assert push_res.status_code == 200
        push_token = push_res.json()["push_token"]
        monitor_id = push_res.json()["id"]

        down_res = await client.get(f"/api/push/{push_token}?status=down&msg=incident")
        assert down_res.status_code == 200

        # Ensure the down and up records are separated in time so the duration
        # is a positive number even on very fast CI runners.
        await asyncio.sleep(0.25)

        up_res = await client.get(f"/api/push/{push_token}?status=up&msg=recovered")
        assert up_res.status_code == 200

        hb_res = await client.get(f"/api/heartbeats/{monitor_id}", headers=headers)
        assert hb_res.status_code == 200
        heartbeats = hb_res.json()

        down_hb = next(h for h in heartbeats if h["msg"] == "incident")
        assert down_hb["status"] == 0
        assert down_hb["duration"] is not None
        assert down_hb["duration"] > 0