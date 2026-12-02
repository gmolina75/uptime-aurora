import json
from datetime import datetime, timezone
from typing import Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Request, UploadFile, File, Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.models.monitor import Monitor
from app.models.notification import Notification, MonitorNotification
from app.models.status_page import StatusPage
from app.models.incident import Incident
from app.models.maintenance import Maintenance
from app.models.setting import Setting
from app.core.dependencies import get_current_admin
from app.core.ip_utils import client_ip
from app.config import settings
from app.services.audit import log_action
from app.services.scheduler import scheduler
from app.services import updater

router = APIRouter(prefix="/api", tags=["settings"])


def _parse_bool(raw: Any, default: bool) -> bool:
    if isinstance(raw, bool):
        return raw
    if raw is None:
        return default
    val = str(raw).strip().lower()
    if val in ("1", "true", "yes", "on"):
        return True
    if val in ("0", "false", "no", "off"):
        return False
    return default


async def _is_self_update_enabled(db: AsyncSession) -> bool:
    row = await db.get(Setting, "self_update_enabled")
    if row is None or row.value is None or row.value == "":
        return settings.enable_self_update
    return _parse_bool(row.value, settings.enable_self_update)


@router.get("/settings")
async def get_settings(
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_admin)
):
    """Retrieve system settings and application information."""
    res = await db.execute(select(Setting))
    settings_dict = {s.key: s.value for s in res.scalars().all()}
    self_update_enabled = _parse_bool(
        settings_dict.get("self_update_enabled"),
        settings.enable_self_update,
    )

    return {
        "app_name": settings.app_name,
        "app_version": settings.app_version,
        "custom_settings": settings_dict,
        "self_update_enabled": self_update_enabled,
        "defaults": {
            "heartbeat_retention_days": settings.heartbeat_retention_days,
            "self_update_enabled": settings.enable_self_update,
        },
        "database": {
            "postgres": settings.database_url.startswith("postgresql")
        },
        "user": {
            "id": current_user.id,
            "username": current_user.username,
            "is_admin": current_user.is_admin,
            "language": current_user.language or "es"
        }
    }

@router.post("/settings")
async def update_settings(
    payload: Dict[str, Any],
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_admin)
):
    """Update system settings."""
    if "language" in payload:
        lang = str(payload["language"]).strip().lower()
        if lang not in ("es", "en"):
            raise HTTPException(status_code=400, detail="Supported languages: es, en")
        payload["language"] = lang

    if "heartbeat_retention_days" in payload:
        try:
            days = int(payload["heartbeat_retention_days"])
            if days < 1:
                raise ValueError
        except (ValueError, TypeError):
            raise HTTPException(status_code=400, detail="heartbeat_retention_days must be a positive integer")
        payload["heartbeat_retention_days"] = str(days)

    self_update_changed = None
    if "self_update_enabled" in payload:
        raw_su = payload["self_update_enabled"]
        if isinstance(raw_su, bool):
            parsed = raw_su
        elif str(raw_su).strip().lower() in ("1", "true", "yes", "on", "0", "false", "no", "off"):
            parsed = _parse_bool(raw_su, settings.enable_self_update)
        else:
            raise HTTPException(status_code=400, detail="self_update_enabled must be a boolean")
        payload["self_update_enabled"] = "true" if parsed else "false"
        self_update_changed = parsed

    for key, val in payload.items():
        val_str = str(val) if val is not None else ""
        setting_obj = await db.get(Setting, key)
        if setting_obj:
            setting_obj.value = val_str
        else:
            db.add(Setting(key=key, value=val_str))

    await db.commit()
    if self_update_changed is not None:
        await log_action(
            current_user.username,
            "update_self_update_setting",
            detail=f"self_update_enabled={self_update_changed}",
            ip=client_ip(request),
        )
    return {"success": True, "message": "Settings updated"}


@router.get("/system/update-check")
async def check_system_updates(
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_admin),
):
    """Check whether the Git repository (or GitHub main branch) has newer updates."""
    enabled = await _is_self_update_enabled(db)
    try:
        return await updater.check_for_updates(self_update_enabled=enabled)
    except updater.UpdateError as exc:
        raise HTTPException(status_code=502, detail=str(exc))


@router.post("/system/update-apply")
async def apply_system_update(
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_admin),
):
    """Apply fast-forward updates from origin and schedule a clean server restart."""
    enabled = await _is_self_update_enabled(db)
    if not enabled:
        raise HTTPException(status_code=403, detail="Self-update is disabled in Settings.")

    try:
        result = await updater.apply_update(self_update_enabled=enabled)
    except updater.UpdateError as exc:
        msg = str(exc)
        status_code = 409 if ("uncommitted" in msg.lower() or "in progress" in msg.lower()) else 400
        if "docker" in msg.lower() or "disabled" in msg.lower():
            status_code = 403
        raise HTTPException(status_code=status_code, detail=msg)

    await log_action(
        current_user.username,
        "system_update",
        detail=f"{result.get('previous_commit')} -> {result.get('new_commit')} (v{result.get('new_version')})",
        ip=client_ip(request),
    )
    return result

@router.get("/backup/export")
async def export_backup(
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_admin)
):
    """Export complete configuration as JSON backup."""
    # Export Monitors (all configuration fields + original id for relationship remapping)
    monitors_res = await db.execute(select(Monitor))
    monitors = [
        {
            "id": m.id,
            "name": m.name,
            "type": m.type,
            "url": m.url,
            "port": m.port,
            "protocol": m.protocol or "tcp",
            "keyword": m.keyword,
            "interval": m.interval,
            "retry_interval": m.retry_interval,
            "max_retries": m.max_retries,
            "timeout": m.timeout,
            "active": m.active,
            "accepted_statuscodes": m.accepted_statuscodes,
            "method": m.method,
            "body": m.body,
            "headers": m.headers,
            "dns_resolve_type": m.dns_resolve_type,
            "dns_resolve_server": m.dns_resolve_server,
            "check_cert": m.check_cert,
            "push_token": m.push_token,
            "description": m.description,
            "tags": m.tags or "",
            "slow_threshold_ms": m.slow_threshold_ms,
            "ssl_warn_days": m.ssl_warn_days,
            "ndm_enabled": m.ndm_enabled,
            "ndm_threshold": m.ndm_threshold,
            "ndm_window": m.ndm_window,
            "schedule_enabled": m.schedule_enabled,
            "schedule_start": m.schedule_start,
            "schedule_end": m.schedule_end,
            "schedule_days": m.schedule_days,
            "retention_days": m.retention_days,
            "region": m.region,
            "latitude": m.latitude,
            "longitude": m.longitude
        } for m in monitors_res.scalars().all()
    ]

    # Export Notifications
    notif_res = await db.execute(select(Notification))
    notifications = [
        {
            "id": n.id,
            "name": n.name,
            "type": n.type,
            "config": n.config,
            "is_default": n.is_default,
            "active": n.active
        } for n in notif_res.scalars().all()
    ]

    # Export per-monitor Notification links
    mn_res = await db.execute(select(MonitorNotification))
    monitor_notifications = [
        {
            "monitor_id": mn.monitor_id,
            "notification_id": mn.notification_id,
        } for mn in mn_res.scalars().all()
    ]

    # Export Status Pages
    pages_res = await db.execute(select(StatusPage))
    status_pages = [
        {
            "id": p.id,
            "slug": p.slug,
            "title": p.title,
            "description": p.description,
            "icon": p.icon,
            "theme": p.theme,
            "published": p.published,
            "custom_css": p.custom_css,
            "show_tags": p.show_tags,
            "show_certificate": p.show_certificate,
            "monitors_json": p.monitors_json
        } for p in pages_res.scalars().all()
    ]

    # Export Incidents
    inc_res = await db.execute(select(Incident))
    incidents = [
        {
            "status_page_id": i.status_page_id,
            "title": i.title,
            "content": i.content,
            "style": i.style,
            "pin": i.pin
        } for i in inc_res.scalars().all()
    ]

    # Export Maintenance Windows
    maint_res = await db.execute(select(Maintenance))
    maintenances = [
        {
            "monitor_id": mw.monitor_id,
            "name": mw.name,
            "start": mw.start.isoformat() if mw.start else None,
            "end": mw.end.isoformat() if mw.end else None,
            "active": mw.active,
        } for mw in maint_res.scalars().all()
    ]

    # Export Custom Settings
    settings_res = await db.execute(select(Setting))
    custom_settings = {s.key: s.value for s in settings_res.scalars().all()}

    backup_data = {
        "version": settings.app_version,
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "monitors": monitors,
        "notifications": notifications,
        "monitor_notifications": monitor_notifications,
        "status_pages": status_pages,
        "incidents": incidents,
        "maintenances": maintenances,
        "settings": custom_settings,
    }

    json_str = json.dumps(backup_data, indent=2)
    return Response(
        content=json_str,
        media_type="application/json",
        headers={"Content-Disposition": f"attachment; filename=uptime_aurora_backup_{int(datetime.now().timestamp())}.json"}
    )

@router.post("/backup/import")
async def import_backup(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_admin)
):
    """Import and restore backup JSON, remapping IDs for status pages, incidents, and links."""
    try:
        content = await file.read()
        data = json.loads(content.decode("utf-8"))
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid JSON backup file: {str(e)}")

    monitor_id_map: Dict[int, int] = {}
    notif_id_map: Dict[int, int] = {}
    page_id_map: Dict[int, int] = {}
    imported_monitors = []

    # Import monitors
    if "monitors" in data and isinstance(data["monitors"], list):
        for m_data in data["monitors"]:
            push_token = m_data.get("push_token")
            if push_token:
                exists_token = await db.scalar(select(Monitor.id).where(Monitor.push_token == push_token))
                if exists_token is not None:
                    push_token = None  # let model generate a unique token

            m = Monitor(
                name=m_data.get("name", "Imported Monitor"),
                type=m_data.get("type", "http"),
                url=m_data.get("url"),
                port=m_data.get("port"),
                protocol=m_data.get("protocol", "tcp"),
                keyword=m_data.get("keyword"),
                interval=m_data.get("interval", 60),
                retry_interval=m_data.get("retry_interval", 60),
                max_retries=m_data.get("max_retries", 1),
                timeout=m_data.get("timeout", 30),
                active=m_data.get("active", True),
                accepted_statuscodes=m_data.get("accepted_statuscodes", "200-299"),
                method=m_data.get("method", "GET"),
                body=m_data.get("body"),
                headers=m_data.get("headers"),
                dns_resolve_type=m_data.get("dns_resolve_type", "A"),
                dns_resolve_server=m_data.get("dns_resolve_server"),
                check_cert=m_data.get("check_cert", True),
                description=m_data.get("description"),
                tags=m_data.get("tags", ""),
                slow_threshold_ms=m_data.get("slow_threshold_ms"),
                ssl_warn_days=m_data.get("ssl_warn_days"),
                ndm_enabled=m_data.get("ndm_enabled", False),
                ndm_threshold=m_data.get("ndm_threshold", 3),
                ndm_window=m_data.get("ndm_window", 5),
                schedule_enabled=m_data.get("schedule_enabled", False),
                schedule_start=m_data.get("schedule_start"),
                schedule_end=m_data.get("schedule_end"),
                schedule_days=m_data.get("schedule_days", "1,2,3,4,5,6,7"),
                retention_days=m_data.get("retention_days"),
                region=m_data.get("region", ""),
                latitude=m_data.get("latitude"),
                longitude=m_data.get("longitude")
            )
            if push_token:
                m.push_token = push_token
            db.add(m)
            await db.flush()
            if "id" in m_data and m_data["id"] is not None:
                monitor_id_map[int(m_data["id"])] = m.id
            imported_monitors.append(m)

    # Import notifications
    if "notifications" in data and isinstance(data["notifications"], list):
        for n_data in data["notifications"]:
            n = Notification(
                name=n_data.get("name", "Imported Notification"),
                type=n_data.get("type", "webhook"),
                config=n_data.get("config", "{}"),
                is_default=n_data.get("is_default", True),
                active=n_data.get("active", True)
            )
            db.add(n)
            await db.flush()
            if "id" in n_data and n_data["id"] is not None:
                notif_id_map[int(n_data["id"])] = n.id

    # Import monitor-notification links with remapped IDs
    if "monitor_notifications" in data and isinstance(data["monitor_notifications"], list):
        for mn_data in data["monitor_notifications"]:
            new_mid = monitor_id_map.get(mn_data.get("monitor_id"))
            new_nid = notif_id_map.get(mn_data.get("notification_id"))
            if new_mid and new_nid:
                db.add(MonitorNotification(monitor_id=new_mid, notification_id=new_nid))

    # Import status pages (remapping monitor IDs in monitors_json)
    if "status_pages" in data and isinstance(data["status_pages"], list):
        for p_data in data["status_pages"]:
            slug = p_data.get("slug", f"page-{datetime.now().timestamp()}")
            exists = await db.scalar(select(StatusPage).where(StatusPage.slug == slug))
            if not exists:
                raw_mjson = p_data.get("monitors_json", "[]")
                try:
                    old_ids = json.loads(raw_mjson) if isinstance(raw_mjson, str) else list(raw_mjson)
                    remapped_ids = [monitor_id_map.get(int(mid), int(mid)) for mid in old_ids]
                    mjson_str = json.dumps(remapped_ids)
                except Exception:
                    mjson_str = raw_mjson if isinstance(raw_mjson, str) else "[]"

                p = StatusPage(
                    slug=slug,
                    title=p_data.get("title", "Status Page"),
                    description=p_data.get("description"),
                    icon=p_data.get("icon"),
                    theme=p_data.get("theme", "dark"),
                    published=p_data.get("published", True),
                    custom_css=p_data.get("custom_css"),
                    show_tags=p_data.get("show_tags", False),
                    show_certificate=p_data.get("show_certificate", True),
                    monitors_json=mjson_str
                )
                db.add(p)
                await db.flush()
                if "id" in p_data and p_data["id"] is not None:
                    page_id_map[int(p_data["id"])] = p.id
            elif "id" in p_data and p_data["id"] is not None:
                page_id_map[int(p_data["id"])] = exists.id

    # Import incidents
    if "incidents" in data and isinstance(data["incidents"], list):
        for i_data in data["incidents"]:
            old_pid = i_data.get("status_page_id")
            new_pid = page_id_map.get(old_pid) if old_pid is not None else None
            inc = Incident(
                status_page_id=new_pid,
                title=i_data.get("title", "Incident"),
                content=i_data.get("content", ""),
                style=i_data.get("style", "warning"),
                pin=i_data.get("pin", True),
            )
            db.add(inc)

    # Import maintenance windows
    if "maintenances" in data and isinstance(data["maintenances"], list):
        for mw_data in data["maintenances"]:
            new_mid = monitor_id_map.get(mw_data.get("monitor_id"))
            start_raw = mw_data.get("start")
            end_raw = mw_data.get("end")
            if new_mid and start_raw and end_raw:
                try:
                    db.add(Maintenance(
                        monitor_id=new_mid,
                        name=mw_data.get("name", ""),
                        start=datetime.fromisoformat(start_raw),
                        end=datetime.fromisoformat(end_raw),
                        active=mw_data.get("active", True),
                    ))
                except ValueError:
                    pass

    # Import custom settings
    if "settings" in data and isinstance(data["settings"], dict):
        for key, val in data["settings"].items():
            val_str = str(val) if val is not None else ""
            existing = await db.get(Setting, key)
            if existing:
                existing.value = val_str
            else:
                db.add(Setting(key=key, value=val_str))

    await db.commit()

    for m in imported_monitors:
        if m.active:
            scheduler.update_monitor(m.id, active=True, interval=m.interval)

    return {"success": True, "message": "Backup imported successfully"}
