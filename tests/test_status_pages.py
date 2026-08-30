import pytest
from httpx import AsyncClient, ASGITransport
from app.main import app
from app.database import init_db

@pytest.mark.asyncio
async def test_status_page_and_incidents(admin_headers):
    await init_db()
    headers = admin_headers

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Create a status page
        page_payload = {
            "slug": "test-status",
            "title": "Integration Test Status",
            "description": "Testing status page public view",
            "theme": "dark",
            "published": True
        }
        res = await client.post("/api/status-pages", json=page_payload, headers=headers)
        assert res.status_code in (200, 400) # 400 if already exists

        # Public status page fetch
        pub_res = await client.get("/api/status-pages/public/test-status")
        assert pub_res.status_code == 200
        pub_data = pub_res.json()
        assert pub_data["page"]["slug"] == "test-status"
        assert "monitors" in pub_data
        assert "incidents" in pub_data

        # Create an Incident
        inc_res = await client.post("/api/incidents", json={
            "title": "Scheduled Server Upgrade",
            "content": "Upgrading database servers tonight at 02:00 UTC",
            "style": "warning",
            "pin": True
        }, headers=headers)
        assert inc_res.status_code == 200
        inc_id = inc_res.json()["id"]

        # List Incidents
        inc_list = await client.get("/api/incidents", headers=headers)
        assert inc_list.status_code == 200
        assert any(i["id"] == inc_id for i in inc_list.json())

        # Clean up incident
        await client.delete(f"/api/incidents/{inc_id}", headers=headers)
