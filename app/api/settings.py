import json
from datetime import datetime, timezone
from typing import Dict, Any
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete

from app.database import get_db
from app.models.monitor import Monitor
from app.models.notification import Notification
from app.models.status_page import StatusPage
from app.models.incident import Incident
from app.models.setting import Setting
from app.core.dependencies import get_current_admin
from app.config import settings
from app.services.scheduler import scheduler

router = APIRouter(prefix="/api", tags=["settings"])

@router.get("/settings")
async def get_settings(
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_admin)
):
    """Retrieve system settings and application information."""
    res = await db.execute(select(Setting))
    settings_dict = {s.key: s.value for s in res.scalars().all()}

    return {
        "app_name": settings.app_name,
        "app_version": settings.app_version,
        "custom_settings": settings_dict,
        "defaults": {
            "heartbeat_retention_days": settings.heartbeat_retention_days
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

    for key, val in payload.items():
        val_str = str(val) if val is not None else ""
        setting_obj = await db.get(Setting, key)
        if setting_obj:
            setting_obj.value = val_str
        else:
            db.add(Setting(key=key, value=val_str))

    await db.commit()
    return {"success": True, "message": "Settings updated"}

@router.get("/backup/export")
async def export_backup(
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_admin)
):
    """Export complete configuration as JSON backup."""
    # Export Monitors
    monitors_res = await db.execute(select(Monitor))
    monitors = [
        {
            "name": m.name,
            "type": m.type,
            "url": m.url,
            "port": m.port,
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
            "description": m.description,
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
            "name": n.name,
            "type": n.type,
            "config": n.config,
            "is_default": n.is_default,
            "active": n.active
        } for n in notif_res.scalars().all()
    ]

    # Export Status Pages
    pages_res = await db.execute(select(StatusPage))
    status_pages = [
        {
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
            "title": i.title,
            "content": i.content,
            "style": i.style,
            "pin": i.pin
        } for i in inc_res.scalars().all()
    ]

    backup_data = {
        "version": settings.app_version,
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "monitors": monitors,
        "notifications": notifications,
        "status_pages": status_pages,
        "incidents": incidents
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
    """Import and restore backup JSON."""
    try:
        content = await file.read()
        data = json.loads(content.decode("utf-8"))
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid JSON backup file: {str(e)}")

    # Import monitors
    if "monitors" in data and isinstance(data["monitors"], list):
        for m_data in data["monitors"]:
            m = Monitor(
                name=m_data.get("name", "Imported Monitor"),
                type=m_data.get("type", "http"),
                url=m_data.get("url"),
                port=m_data.get("port"),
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
                retention_days=m_data.get("retention_days"),
                region=m_data.get("region", ""),
                latitude=m_data.get("latitude"),
                longitude=m_data.get("longitude")
            )
            db.add(m)
            await db.commit()
            await db.refresh(m)
            if m.active:
                scheduler.update_monitor(m.id, active=True, interval=m.interval)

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

    # Import status pages
    if "status_pages" in data and isinstance(data["status_pages"], list):
        for p_data in data["status_pages"]:
            slug = p_data.get("slug", f"page-{datetime.now().timestamp()}")
            exists = await db.scalar(select(StatusPage).where(StatusPage.slug == slug))
            if not exists:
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
                    monitors_json=p_data.get("monitors_json", "[]")
                )
                db.add(p)

    await db.commit()
    return {"success": True, "message": "Backup imported successfully"}
