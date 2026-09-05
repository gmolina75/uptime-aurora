from datetime import datetime, timezone, timedelta
from typing import List
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc

from app.database import get_db
from app.models.heartbeat import Heartbeat
from app.models.monitor import Monitor
from app.schemas.heartbeat import HeartbeatResponse, MonitorStatsResponse
from app.core.dependencies import get_current_user
from app.services.uptime import calculate_uptime
from app.services.percentile import percentile

router = APIRouter(prefix="/api/heartbeats", tags=["heartbeats"])

def _pings(hbs):
    return sorted(hb.ping for hb in hbs if hb.ping is not None and hb.ping > 0)

@router.get("/{monitor_id}", response_model=List[HeartbeatResponse])
async def get_monitor_heartbeats(
    monitor_id: int,
    limit: int = Query(60, ge=1, le=1000),
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Get recent heartbeat records for a monitor."""
    result = await db.execute(
        select(Heartbeat)
        .where(Heartbeat.monitor_id == monitor_id)
        .order_by(desc(Heartbeat.timestamp))
        .limit(limit)
    )
    return result.scalars().all()

@router.get("/{monitor_id}/stats", response_model=MonitorStatsResponse)
async def get_monitor_stats(
    monitor_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Compute uptime statistics (24h, 30d), average ping and recent heartbeats."""
    monitor = await db.get(Monitor, monitor_id)
    if not monitor:
        raise HTTPException(status_code=404, detail="Monitor not found")

    now = datetime.now(timezone.utc)
    t24h = now - timedelta(hours=24)
    t7d = now - timedelta(days=7)
    t30d = now - timedelta(days=30)

    # Fetch last 60 heartbeats for visualization bar
    recent_res = await db.execute(
        select(Heartbeat)
        .where(Heartbeat.monitor_id == monitor_id)
        .order_by(desc(Heartbeat.timestamp))
        .limit(60)
    )
    recent_hbs = list(reversed(recent_res.scalars().all()))

    # Fetch 24h heartbeats for uptime and avg ping
    hb_24h_res = await db.execute(
        select(Heartbeat)
        .where(Heartbeat.monitor_id == monitor_id, Heartbeat.timestamp >= t24h)
    )
    hbs_24h = hb_24h_res.scalars().all()
    uptime_24h = calculate_uptime(hbs_24h)

    # Average ping for 24h
    valid_pings = [hb.ping for hb in hbs_24h if hb.ping is not None and hb.ping > 0]
    avg_ping_24h = round(sum(valid_pings) / len(valid_pings), 2) if valid_pings else None

    # 7 days for extended stats
    hb_7d_res = await db.execute(
        select(Heartbeat)
        .where(Heartbeat.monitor_id == monitor_id, Heartbeat.timestamp >= t7d)
    )
    hbs_7d = hb_7d_res.scalars().all()
    uptime_7d = calculate_uptime(hbs_7d)

    # Fetch 30d heartbeats
    hb_30d_res = await db.execute(
        select(Heartbeat)
        .where(Heartbeat.monitor_id == monitor_id, Heartbeat.timestamp >= t30d)
    )
    hbs_30d = hb_30d_res.scalars().all()
    uptime_30d = calculate_uptime(hbs_30d)

    count_all = await db.scalar(
        select(func.count(Heartbeat.id)).where(Heartbeat.monitor_id == monitor_id)
    )

    return {
        "monitor_id": monitor_id,
        "uptime_24h": uptime_24h,
        "uptime_7d": uptime_7d,
        "uptime_30d": uptime_30d,
        "avg_ping_24h": avg_ping_24h,
        "p50_24h": percentile(_pings(hbs_24h), 50),
        "p95_24h": percentile(_pings(hbs_24h), 95),
        "p50_7d": percentile(_pings(hbs_7d), 50),
        "p95_7d": percentile(_pings(hbs_7d), 95),
        "heartbeats_count": count_all or 0,
        "cert_expiry_days": monitor.cert_expiry_days,
        "heartbeats": recent_hbs
    }
