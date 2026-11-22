import asyncio
from datetime import datetime, timezone
from typing import List, Optional
from urllib.parse import urlparse
from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc, delete, update, func

from app.database import get_db
from app.models.monitor import Monitor, MonitorStatus, MonitorType
from app.models.heartbeat import Heartbeat
from app.schemas.monitor import MonitorCreate, MonitorUpdate, MonitorResponse
from app.schemas.heartbeat import HeartbeatResponse
from app.core.dependencies import get_current_admin, get_current_user
from app.core.rate_limiter import push_rate_limiter
from app.core.ip_utils import client_ip
from app.config import settings
from app.services import checker
from app.services.scheduler import scheduler
from app.services.uptime import uptime_stats
from app.core.ws_manager import ws_manager

router = APIRouter(tags=["monitors"])


@router.get("/api/monitors", response_model=List[MonitorResponse])
async def list_monitors(
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """List all monitors with their uptime stats and last 50 heartbeats for instant UI display."""
    result = await db.execute(select(Monitor).order_by(Monitor.id.asc()))
    monitors = result.scalars().all()

    now = datetime.now(timezone.utc)

    # Bulk uptime (24h & 30d) for all monitors in two aggregate queries
    monitor_ids = [m.id for m in monitors]
    uptime_map = await uptime_stats(db, monitor_ids, now)

    # Bulk fetch last 50 heartbeats per monitor in a single window-function query (no N+1)
    recent_hbs_map: dict[int, list[Heartbeat]] = {mid: [] for mid in monitor_ids}
    if monitor_ids:
        rn = (
            func.row_number()
            .over(partition_by=Heartbeat.monitor_id, order_by=(desc(Heartbeat.timestamp), desc(Heartbeat.id)))
            .label("rn")
        )
        ranked = (
            select(Heartbeat.id.label("hb_id"), rn)
            .where(Heartbeat.monitor_id.in_(monitor_ids))
            .subquery()
        )
        hb_res = await db.execute(
            select(Heartbeat)
            .join(ranked, Heartbeat.id == ranked.c.hb_id)
            .where(ranked.c.rn <= 50)
            .order_by(Heartbeat.monitor_id.asc(), Heartbeat.timestamp.asc(), Heartbeat.id.asc())
        )
        for hb in hb_res.scalars().all():
            recent_hbs_map[hb.monitor_id].append(hb)

    out = []
    for m in monitors:
        recent_hbs = recent_hbs_map.get(m.id, [])

        stats = uptime_map.get(m.id, {"uptime_24h": 100.0, "uptime_30d": 100.0})

        m_dict = {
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
            "status": m.status,
            "accepted_statuscodes": m.accepted_statuscodes,
            "method": m.method,
            "body": m.body,
            "headers": m.headers,
            "dns_resolve_type": m.dns_resolve_type,
            "dns_resolve_server": m.dns_resolve_server,
            "check_cert": m.check_cert,
            "cert_expiry_days": m.cert_expiry_days,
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
            "region": m.region or "",
            "latitude": m.latitude,
            "longitude": m.longitude,
            "last_ping_ms": m.last_ping_ms,
            "last_check_time": m.last_check_time,
            "last_status_change": m.last_status_change,
            "created_at": m.created_at,
            "updated_at": m.updated_at,
            "uptime_24h": stats["uptime_24h"],
            "uptime_30d": stats["uptime_30d"],
            "recent_heartbeats": recent_hbs
        }
        out.append(m_dict)

    return out


@router.post("/api/monitors", response_model=MonitorResponse)
async def create_monitor(
    monitor_in: MonitorCreate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_admin)
):
    """Create a new monitor and trigger its first check immediately."""
    monitor = Monitor(**monitor_in.model_dump())
    db.add(monitor)
    await db.commit()
    await db.refresh(monitor)

    if monitor.active:
        scheduler.update_monitor(monitor.id, active=True, interval=monitor.interval)
        # Trigger immediate first check
        await scheduler.trigger_manual_check(monitor.id)
        await db.refresh(monitor)

    await ws_manager.broadcast("monitor_created", {"monitor_id": monitor.id, "name": monitor.name})

    m_dict = {
        **monitor.__dict__,
        "uptime_24h": 100.0,
        "uptime_30d": 100.0,
        "recent_heartbeats": []
    }
    return m_dict


@router.get("/api/monitors/{monitor_id}", response_model=MonitorResponse)
async def get_monitor(
    monitor_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Get single monitor details."""
    monitor = await db.get(Monitor, monitor_id)
    if not monitor:
        raise HTTPException(status_code=404, detail="Monitor not found")

    hb_res = await db.execute(
        select(Heartbeat)
        .where(Heartbeat.monitor_id == monitor.id)
        .order_by(desc(Heartbeat.timestamp))
        .limit(50)
    )
    recent_hbs = list(reversed(hb_res.scalars().all()))

    stats = (await uptime_stats(db, [monitor.id]))[monitor.id]

    m_dict = {
        **monitor.__dict__,
        "uptime_24h": stats["uptime_24h"],
        "uptime_30d": stats["uptime_30d"],
        "recent_heartbeats": recent_hbs
    }
    return m_dict


@router.put("/api/monitors/{monitor_id}", response_model=MonitorResponse)
async def update_monitor(
    monitor_id: int,
    monitor_in: MonitorUpdate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_admin)
):
    """Update monitor configuration and adjust background scheduling."""
    monitor = await db.get(Monitor, monitor_id)
    if not monitor:
        raise HTTPException(status_code=404, detail="Monitor not found")

    update_data = monitor_in.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(monitor, key, value)

    monitor.updated_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(monitor)

    scheduler.update_monitor(monitor.id, active=monitor.active, interval=monitor.interval)
    if monitor.active:
        await scheduler.trigger_manual_check(monitor.id)

    await ws_manager.broadcast("monitor_updated", {"monitor_id": monitor.id, "name": monitor.name})

    return monitor


@router.delete("/api/monitors/{monitor_id}")
async def delete_monitor(
    monitor_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_admin)
):
    """Delete a monitor and all its recorded heartbeats."""
    monitor = await db.get(Monitor, monitor_id)
    if not monitor:
        raise HTTPException(status_code=404, detail="Monitor not found")

    scheduler.remove_monitor(monitor_id)
    await db.delete(monitor)
    await db.commit()

    await ws_manager.broadcast("monitor_deleted", {"monitor_id": monitor_id})
    return {"success": True, "message": "Monitor deleted"}


@router.post("/api/monitors/{monitor_id}/pause")
async def pause_monitor(
    monitor_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_admin)
):
    """Pause a monitor."""
    monitor = await db.get(Monitor, monitor_id)
    if not monitor:
        raise HTTPException(status_code=404, detail="Monitor not found")

    monitor.active = False
    monitor.status = MonitorStatus.PAUSED
    await db.commit()
    scheduler.remove_monitor(monitor_id)

    await ws_manager.broadcast("monitor_paused", {"monitor_id": monitor_id})
    return {"success": True, "status": MonitorStatus.PAUSED}


@router.post("/api/monitors/{monitor_id}/resume")
async def resume_monitor(
    monitor_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_admin)
):
    """Resume a monitor."""
    monitor = await db.get(Monitor, monitor_id)
    if not monitor:
        raise HTTPException(status_code=404, detail="Monitor not found")

    monitor.active = True
    monitor.status = MonitorStatus.PENDING
    await db.commit()
    scheduler.update_monitor(monitor_id, active=True, interval=monitor.interval)
    await scheduler.trigger_manual_check(monitor_id)

    await ws_manager.broadcast("monitor_resumed", {"monitor_id": monitor_id})
    return {"success": True, "status": monitor.status}


@router.get("/api/monitors/{monitor_id}/ssl")
async def get_monitor_ssl_details(
    monitor_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Retrieve detailed SSL certificate information for an HTTPS monitor."""
    monitor = await db.get(Monitor, monitor_id)
    if not monitor:
        raise HTTPException(status_code=404, detail="Monitor not found")

    if monitor.type != MonitorType.HTTP:
        return {"available": False, "reason": "Only applicable to HTTP(s) monitors"}

    if not monitor.url:
        return {"available": False, "reason": "Monitor has no URL configured"}

    parsed = urlparse(monitor.url if "://" in monitor.url else f"https://{monitor.url}")
    host = parsed.hostname
    if not host:
        return {"available": False, "reason": "Monitor has no valid hostname"}

    port = parsed.port or (443 if parsed.scheme == "https" else 80)
    details = await asyncio.to_thread(
        checker.get_ssl_certificate_details, host, port, 5.0
    )
    if details is None:
        return {"available": False, "reason": "Could not retrieve SSL certificate"}

    details["available"] = True
    return details


@router.post("/api/monitors/{monitor_id}/check")
async def check_monitor_now(
    monitor_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_admin)
):
    """Trigger an instant manual check on demand."""
    monitor = await db.get(Monitor, monitor_id)
    if not monitor:
        raise HTTPException(status_code=404, detail="Monitor not found")

    result = await scheduler.trigger_manual_check(monitor_id)
    return {"success": True, "result": result}


@router.post("/api/monitors/{monitor_id}/clear-heartbeats")
async def clear_heartbeats(
    monitor_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_admin)
):
    """Clear all historical heartbeats for a monitor."""
    monitor = await db.get(Monitor, monitor_id)
    if not monitor:
        raise HTTPException(status_code=404, detail="Monitor not found")

    await db.execute(delete(Heartbeat).where(Heartbeat.monitor_id == monitor_id))
    await db.commit()
    return {"success": True, "message": "Heartbeat history cleared"}


# -------------------------------------------------------------
# Push Monitor Endpoint (No auth required, uses push token)
# -------------------------------------------------------------
@router.api_route("/api/push/{push_token}", methods=["GET", "POST"])
async def push_heartbeat(
    push_token: str,
    request: Request,
    response: Response,
    status_str: Optional[str] = Query(None, alias="status"),
    msg: Optional[str] = Query("OK", alias="msg"),
    ping: Optional[float] = Query(1.0, alias="ping"),
    db: AsyncSession = Depends(get_db)
):
    """Endpoint for Push monitors (cron jobs, backups, daemons)."""
    # Rate limit per source IP (public endpoint, abuse-prone). X-Forwarded-For
    # is only honored from trusted proxies (see core.ip_utils).
    ip = client_ip(request)
    key = f"{ip}:{push_token}"
    allowed, remaining = await push_rate_limiter.is_allowed(key)
    if not allowed:
        retry_after = await push_rate_limiter.get_retry_after(key)
        response.headers["X-RateLimit-Limit"] = str(settings.rate_limit_push_max_requests)
        response.headers["X-RateLimit-Remaining"] = "0"
        response.headers["Retry-After"] = str(retry_after)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many heartbeat requests. Retry after {retry_after} seconds.",
            headers={
                "Retry-After": str(retry_after),
                "X-RateLimit-Limit": str(settings.rate_limit_push_max_requests),
                "X-RateLimit-Remaining": "0",
            },
        )

    result = await db.execute(select(Monitor).where(Monitor.push_token == push_token))
    monitor = result.scalar_one_or_none()

    if not monitor:
        raise HTTPException(status_code=404, detail="Invalid push token")

    now = datetime.now(timezone.utc)
    is_up = (status_str.lower() != "down") if status_str else True
    hb_status = MonitorStatus.UP if is_up else MonitorStatus.DOWN

    prev_status = monitor.status

    heartbeat = Heartbeat(
        monitor_id=monitor.id,
        status=hb_status,
        msg=msg[:490] if msg else "Push heartbeat received",
        ping=ping,
        timestamp=now
    )
    db.add(heartbeat)

    monitor.status = hb_status
    monitor.last_check_time = now
    monitor.last_ping_ms = ping

    # Record downtime duration when the monitor recovers from a DOWN/PENDING state
    if hb_status == MonitorStatus.UP and prev_status in (MonitorStatus.DOWN, MonitorStatus.PENDING):
        last_down = await db.execute(
            select(Heartbeat.id, Heartbeat.timestamp)
            .where(
                Heartbeat.monitor_id == monitor.id,
                Heartbeat.status.in_([MonitorStatus.DOWN, MonitorStatus.PENDING]),
            )
            .order_by(Heartbeat.timestamp.desc())
            .limit(1)
        )
        row = last_down.first()
        if row:
            down_ts = row[1]
            if down_ts is not None and down_ts.tzinfo is None:
                down_ts = down_ts.replace(tzinfo=timezone.utc)
            await db.execute(
                update(Heartbeat)
                .where(Heartbeat.id == row[0])
                .values(duration=round((now - down_ts).total_seconds(), 2))
            )

    await db.commit()

    # Real-time WebSocket event
    await ws_manager.broadcast("heartbeat", {
        "id": heartbeat.id,
        "monitor_id": monitor.id,
        "status": hb_status,
        "msg": heartbeat.msg,
        "ping": ping,
        "timestamp": now.isoformat()
    })

    return {"ok": True, "msg": "Heartbeat recorded"}
