import pytest
from httpx import AsyncClient, ASGITransport

from app.main import app
from app.database import init_db, AsyncSessionLocal
from app.i18n import get_default_language


@pytest.mark.asyncio
async def test_global_language_defaults_to_es(admin_headers):
    await init_db()

    async with AsyncSessionLocal() as session:
        lang = await get_default_language(session)
        assert lang == "es"


@pytest.mark.asyncio
async def test_global_language_roundtrip(admin_headers):
    await init_db()
    headers = admin_headers

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.post("/api/settings", json={"language": "en"}, headers=headers)
        assert res.status_code == 200
        assert res.json()["success"] is True

        get_res = await client.get("/api/settings", headers=headers)
        assert get_res.status_code == 200
        assert get_res.json()["custom_settings"]["language"] == "en"

        async with AsyncSessionLocal() as session:
            assert await get_default_language(session) == "en"


@pytest.mark.asyncio
async def test_global_language_rejects_invalid_value(admin_headers):
    await init_db()
    headers = admin_headers

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.post("/api/settings", json={"language": "fr"}, headers=headers)
        assert res.status_code == 400


@pytest.mark.asyncio
async def test_user_language_roundtrip(admin_headers):
    await init_db()
    headers = admin_headers

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.post("/api/auth/language", json={"language": "en"}, headers=headers)
        assert res.status_code == 200
        assert res.json()["language"] == "en"

        bad = await client.post("/api/auth/language", json={"language": "fr"}, headers=headers)
        assert bad.status_code == 400


@pytest.mark.asyncio
async def test_user_timezone_roundtrip(admin_headers):
    await init_db()
    headers = admin_headers

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.post("/api/auth/timezone", json={"timezone": "America/Guayaquil"}, headers=headers)
        assert res.status_code == 200
        assert res.json()["timezone"] == "America/Guayaquil"

        bad = await client.post("/api/auth/timezone", json={"timezone": "Not/AZone"}, headers=headers)
        assert bad.status_code == 400


@pytest.mark.asyncio
async def test_public_status_page_exposes_language(admin_headers):
    await init_db()
    headers = admin_headers

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        create = await client.post("/api/status-pages", json={
            "slug": "i18n-test",
            "title": "I18N Test",
            "description": "",
            "theme": "dark",
            "published": True,
            "monitors_json": "[]"
        }, headers=headers)
        assert create.status_code in (200, 201)

        await client.post("/api/settings", json={"language": "en"}, headers=headers)

        pub = await client.get("/api/status-pages/public/i18n-test")
        assert pub.status_code == 200
        assert pub.json()["language"] == "en"
