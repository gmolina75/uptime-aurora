import pytest
import io
import json
from httpx import AsyncClient, ASGITransport
from app.main import app
from app.database import init_db

@pytest.mark.asyncio
async def test_settings_and_backup_export_import(admin_headers):
    await init_db()
    headers = admin_headers

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Get settings
        s_res = await client.get("/api/settings", headers=headers)
        assert s_res.status_code == 200
        assert s_res.json()["app_name"] == "Uptime Aurora"

        # Update settings
        up_res = await client.post("/api/settings", json={"custom_title": "My Aurora"}, headers=headers)
        assert up_res.status_code == 200

        # Export Backup
        exp_res = await client.get("/api/backup/export", headers=headers)
        assert exp_res.status_code == 200
        backup_data = exp_res.json()
        assert "monitors" in backup_data
        assert "notifications" in backup_data

        # Import Backup
        backup_bytes = json.dumps(backup_data).encode("utf-8")
        files = {"file": ("backup.json", io.BytesIO(backup_bytes), "application/json")}
        imp_res = await client.post("/api/backup/import", files=files, headers=headers)
        assert imp_res.status_code == 200
        assert imp_res.json().get("success") is True
