from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, ConfigDict

class HeartbeatResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    monitor_id: int
    status: int
    msg: Optional[str] = None
    ping: Optional[float] = None
    duration: Optional[float] = None
    timestamp: datetime

class MonitorStatsResponse(BaseModel):
    monitor_id: int
    uptime_24h: float
    uptime_7d: Optional[float] = None
    uptime_30d: float
    avg_ping_24h: Optional[float] = None
    p50_24h: Optional[float] = None
    p95_24h: Optional[float] = None
    p50_7d: Optional[float] = None
    p95_7d: Optional[float] = None
    heartbeats_count: int
    cert_expiry_days: Optional[int] = None
    heartbeats: List[HeartbeatResponse]
