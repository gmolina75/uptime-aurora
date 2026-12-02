from unittest.mock import MagicMock, patch

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select

from app.core.security import create_access_token, get_password_hash
from app.database import AsyncSessionLocal, init_db
from app.main import app
from app.models.audit import AuditLog
from app.models.user import User


async def _non_admin_headers():
    await init_db()
    async with AsyncSessionLocal() as session:
        res = await session.execute(select(User).where(User.username == "updater_viewer"))
        user = res.scalar_one_or_none()
        if user is None:
            user = User(
                username="updater_viewer",
                password_hash=get_password_hash("viewerpass123"),
                is_active=True,
                is_admin=False,
            )
            session.add(user)
            await session.commit()
            await session.refresh(user)
    token = create_access_token({"sub": user.username, "user_id": user.id})
    return {"Authorization": f"Bearer {token}"}


@pytest.mark.asyncio
async def test_update_endpoints_require_admin():
    """Non-admin users must receive 403 on update-check and update-apply."""
    headers = await _non_admin_headers()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        r1 = await client.get("/api/system/update-check", headers=headers)
        r2 = await client.post("/api/system/update-apply", headers=headers)
        assert r1.status_code == 403
        assert r2.status_code == 403


@pytest.mark.asyncio
async def test_self_update_setting_toggle_from_web(admin_headers):
    """Admins can enable/disable self_update_enabled via /api/settings and it persists."""
    await init_db()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Disable via settings
        res = await client.post("/api/settings", json={"self_update_enabled": False}, headers=admin_headers)
        assert res.status_code == 200

        s_res = await client.get("/api/settings", headers=admin_headers)
        assert s_res.status_code == 200
        assert s_res.json()["self_update_enabled"] is False

        # Applying while disabled must return 403
        app_res = await client.post("/api/system/update-apply", headers=admin_headers)
        assert app_res.status_code == 403

        # Re-enable via settings
        res2 = await client.post("/api/settings", json={"self_update_enabled": True}, headers=admin_headers)
        assert res2.status_code == 200
        s_res2 = await client.get("/api/settings", headers=admin_headers)
        assert s_res2.json()["self_update_enabled"] is True


@pytest.mark.asyncio
async def test_update_check_detects_commits_and_block_reasons(admin_headers):
    """update-check reports available commits and correctly reflects dirty worktree / Docker states."""
    await init_db()

    async def fake_run_cmd(*args, **kwargs):
        cmd = " ".join(args)
        if "rev-parse --abbrev-ref HEAD" in cmd:
            return 0, "main", ""
        if "rev-parse --short HEAD" in cmd:
            return 0, "aaa1111", ""
        if "status --porcelain" in cmd:
            return 0, "", ""
        if "git fetch" in cmd:
            return 0, "", ""
        if "rev-parse --short origin/main" in cmd:
            return 0, "bbb2222", ""
        if "rev-list --count" in cmd:
            return 0, "2", ""
        if "git log" in cmd:
            return 0, "bbb2222|feat: new feature|2026-12-01\nccc3333|fix: bug|2026-12-01", ""
        if "git show origin/main:app/config.py" in cmd:
            return 0, '    app_version: str = "2.15.0"\n', ""
        return 0, "", ""

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        await client.post("/api/settings", json={"self_update_enabled": True}, headers=admin_headers)

        with patch("app.services.updater.is_docker", return_value=False), \
             patch("app.services.updater.is_git_repo", return_value=True), \
             patch("app.services.updater._run_cmd", side_effect=fake_run_cmd):
            res = await client.get("/api/system/update-check", headers=admin_headers)
            assert res.status_code == 200
            data = res.json()
            assert data["update_available"] is True
            assert data["latest_version"] == "2.15.0"
            assert data["commits_behind"] == 2
            assert data["can_apply"] is True
            assert data["block_reason"] is None
            assert len(data["pending_commits"]) == 2

        # Docker environment must block apply with block_reason == "docker"
        with patch("app.services.updater.is_docker", return_value=True), \
             patch("app.services.updater.is_git_repo", return_value=True), \
             patch("app.services.updater._run_cmd", side_effect=fake_run_cmd):
            res_docker = await client.get("/api/system/update-check", headers=admin_headers)
            assert res_docker.status_code == 200
            d = res_docker.json()
            assert d["can_apply"] is False
            assert d["block_reason"] == "docker"


@pytest.mark.asyncio
async def test_update_apply_pulls_installs_requirements_and_schedules_restart(admin_headers):
    """update-apply runs ff-only pull, installs requirements if changed, logs audit, and schedules restart."""
    await init_db()
    head_calls = {"count": 0}
    pip_called = {"called": False}

    async def fake_run_cmd(*args, **kwargs):
        cmd = " ".join(args)
        if "status --porcelain" in cmd:
            return 0, "", ""
        if "rev-parse --abbrev-ref HEAD" in cmd:
            return 0, "main", ""
        if cmd == "git rev-parse HEAD":
            head_calls["count"] += 1
            return 0, ("1111111aaaaaaa" if head_calls["count"] == 1 else "2222222bbbbbbb"), ""
        if "git fetch" in cmd or "git pull --ff-only" in cmd:
            return 0, "Updating", ""
        if "git diff --name-only" in cmd:
            return 0, "app/config.py\nrequirements.txt", ""
        if "-m pip install -r requirements.txt" in cmd:
            pip_called["called"] = True
            return 0, "Successfully installed", ""
        return 0, "", ""

    mock_restart = MagicMock()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        await client.post("/api/settings", json={"self_update_enabled": True}, headers=admin_headers)

        with patch("app.services.updater.is_docker", return_value=False), \
             patch("app.services.updater.is_git_repo", return_value=True), \
             patch("app.services.updater._run_cmd", side_effect=fake_run_cmd), \
             patch("app.services.updater.schedule_restart", mock_restart):
            res = await client.post("/api/system/update-apply", headers=admin_headers)
            assert res.status_code == 200
            body = res.json()
            assert body["success"] is True
            assert body["updated"] is True
            assert body["previous_commit"] == "1111111"
            assert body["new_commit"] == "2222222"
            assert body["requirements_installed"] is True
            assert body["restarting"] is True
            assert pip_called["called"] is True
            mock_restart.assert_called_once()

    async with AsyncSessionLocal() as session:
        logs = (
            await session.execute(select(AuditLog).where(AuditLog.action == "system_update"))
        ).scalars().all()
        assert len(logs) >= 1
