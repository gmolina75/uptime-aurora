from datetime import datetime, timezone, timedelta
from typing import Dict, Iterable, Optional

from sqlalchemy import select, func, case
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.heartbeat import Heartbeat
from app.models.monitor import MonitorStatus


def calculate_uptime(heartbeats: Iterable) -> float:
    """Uptime percentage from a list of heartbeat records."""
    heartbeats = list(heartbeats)
    if not heartbeats:
        return 100.0
    up = sum(1 for hb in heartbeats if hb.status == MonitorStatus.UP)
    return round((up / len(heartbeats)) * 100, 2)


async def uptime_stats(
    db: AsyncSession,
    monitor_ids: Iterable[int],
    now: Optional[datetime] = None,
) -> Dict[int, dict]:
    """Bulk uptime percentages for the 24h and 30d windows.

    Uses two aggregate GROUP BY queries instead of per-monitor queries (no N+1).
    Monitors without heartbeats in a window default to 100.0%.
    """
    ids = [i for i in monitor_ids if i is not None]
    stats: Dict[int, dict] = {i: {"uptime_24h": 100.0, "uptime_30d": 100.0} for i in ids}
    if not ids:
        return stats

    now = now or datetime.now(timezone.utc)
    windows = {"uptime_24h": now - timedelta(hours=24), "uptime_30d": now - timedelta(days=30)}

    up_case = case((Heartbeat.status == MonitorStatus.UP, 1), else_=0)

    for key, window_start in windows.items():
        result = await db.execute(
            select(
                Heartbeat.monitor_id,
                func.count(Heartbeat.id),
                func.sum(up_case),
            )
            .where(Heartbeat.monitor_id.in_(ids), Heartbeat.timestamp >= window_start)
            .group_by(Heartbeat.monitor_id)
        )
        for mid, total, up_count in result.all():
            if total:
                stats[mid][key] = round((up_count or 0) / total * 100, 2)

    return stats
