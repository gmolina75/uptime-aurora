import json
from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc

from app.database import get_db
from app.models.status_page import StatusPage
from app.models.monitor import Monitor, MonitorStatus
from app.models.heartbeat import Heartbeat
from app.models.incident import Incident
from app.schemas.status_page import (
    StatusPageCreate,
    StatusPageUpdate,
    StatusPageResponse,
    PublicStatusPageData
)
from app.core.dependencies import get_current_admin, get_current_user
from app.services.uptime import uptime_stats
from app.i18n import get_default_language

router = APIRouter(tags=["status_pages"])


# -------------------------------------------------------------
# Admin Status Page CRUD
# -------------------------------------------------------------
@router.get("/api/status-pages", response_model=List[StatusPageResponse])
async def list_status_pages(
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """List all status pages."""
    result = await db.execute(select(StatusPage).order_by(StatusPage.id.asc()))
    return result.scalars().all()


@router.post("/api/status-pages", response_model=StatusPageResponse)
async def create_status_page(
    page_in: StatusPageCreate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_admin)
):
    """Create a new status page."""
    # Check if slug exists
    exists = await db.scalar(select(StatusPage).where(StatusPage.slug == page_in.slug))
    if exists:
        raise HTTPException(status_code=400, detail="A status page with this slug already exists")

    page = StatusPage(**page_in.model_dump())
    db.add(page)
    await db.commit()
    await db.refresh(page)
    return page


@router.get("/api/status-pages/{page_id}", response_model=StatusPageResponse)
async def get_status_page(
    page_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Get status page by ID."""
    page = await db.get(StatusPage, page_id)
    if not page:
        raise HTTPException(status_code=404, detail="Status page not found")
    return page


@router.put("/api/status-pages/{page_id}", response_model=StatusPageResponse)
async def update_status_page(
    page_id: int,
    page_in: StatusPageUpdate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_admin)
):
    """Update status page configuration."""
    page = await db.get(StatusPage, page_id)
    if not page:
        raise HTTPException(status_code=404, detail="Status page not found")

    update_data = page_in.model_dump(exclude_unset=True)
    if "slug" in update_data and update_data["slug"] != page.slug:
        exists = await db.scalar(select(StatusPage).where(StatusPage.slug == update_data["slug"]))
        if exists:
            raise HTTPException(status_code=400, detail="Slug already in use")

    for key, value in update_data.items():
        setattr(page, key, value)

    page.updated_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(page)
    return page


@router.delete("/api/status-pages/{page_id}")
async def delete_status_page(
    page_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_admin)
):
    """Delete status page."""
    page = await db.get(StatusPage, page_id)
    if not page:
        raise HTTPException(status_code=404, detail="Status page not found")

    await db.delete(page)
    await db.commit()
    return {"success": True, "message": "Status page deleted"}


# -------------------------------------------------------------
# Public Status Page Data Endpoint
# -------------------------------------------------------------
@router.get("/api/status-pages/public/{slug}", response_model=PublicStatusPageData)
async def get_public_status_page(slug: str, db: AsyncSession = Depends(get_db)):
    """Fetch public status page metadata, active monitors, and pinned incidents."""
    result = await db.execute(select(StatusPage).where(StatusPage.slug == slug))
    page = result.scalar_one_or_none()

    if not page or not page.published:
        raise HTTPException(status_code=404, detail="Status page not found or unpublished")

    # Parse monitor IDs
    try:
        mon_ids = json.loads(page.monitors_json) if page.monitors_json else []
    except Exception:
        mon_ids = []

    # If empty list, show all active monitors by default
    if not mon_ids:
        mon_res = await db.execute(select(Monitor).where(Monitor.active == True).order_by(Monitor.id.asc()))
        monitors = mon_res.scalars().all()
    else:
        mon_res = await db.execute(
            select(Monitor).where(Monitor.id.in_(mon_ids), Monitor.active == True).order_by(Monitor.id.asc())
        )
        monitors = mon_res.scalars().all()

    now = datetime.now(timezone.utc)

    # Bulk uptime (24h & 30d) for the page contributors in two aggregate queries
    uptime_map = await uptime_stats(db, (m.id for m in monitors), now)

    monitors_data = []
    all_up = True

    for m in monitors:
        if m.status == MonitorStatus.DOWN:
            all_up = False

        # Last 40 heartbeats
        hb_res = await db.execute(
            select(Heartbeat)
            .where(Heartbeat.monitor_id == m.id)
            .order_by(desc(Heartbeat.timestamp))
            .limit(40)
        )
        recent_hbs = list(reversed(hb_res.scalars().all()))

        stats = uptime_map.get(m.id, {"uptime_24h": 100.0, "uptime_30d": 100.0})

        monitors_data.append({
            "id": m.id,
            "name": m.name,
            "type": m.type,
            "status": m.status,
            "uptime_24h": stats["uptime_24h"],
            "uptime_30d": stats["uptime_30d"],
            "last_ping_ms": m.last_ping_ms,
            "cert_expiry_days": m.cert_expiry_days if page.show_certificate else None,
            "heartbeats": [
                {
                    "id": h.id,
                    "status": h.status,
                    "ping": h.ping,
                    "timestamp": h.timestamp.isoformat(),
                    "msg": h.msg
                } for h in recent_hbs
            ]
        })

    # Incidents
    inc_res = await db.execute(
        select(Incident)
        .where((Incident.status_page_id == page.id) | (Incident.status_page_id == None))
        .order_by(desc(Incident.created_at))
        .limit(10)
    )
    incidents = inc_res.scalars().all()

    return {
        "page": page,
        "monitors": monitors_data,
        "incidents": incidents,
        "all_up": all_up,
        "language": await get_default_language(db)
    }
