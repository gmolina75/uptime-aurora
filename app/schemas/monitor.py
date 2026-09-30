from datetime import datetime
from typing import Optional, List
from urllib.parse import urlsplit
from pydantic import BaseModel, Field, ConfigDict, field_validator
from app.schemas.heartbeat import HeartbeatResponse

_FORBIDDEN_URL_SCHEMES = ("javascript", "data", "vbscript", "file")


def _validate_url_scheme(url):
    """Block dangerous URL schemes (e.g. javascript:) that could execute
    client-side when rendered in an <a href>. Hostnames without a scheme
    (dns/port/ping monitors) and pseudo-schemes (push://) are allowed."""
    if url:
        scheme = urlsplit(url).scheme.strip().lower()
        if scheme in _FORBIDDEN_URL_SCHEMES:
            raise ValueError("URL must not use a dangerous scheme")
    return url

class MonitorBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    type: str = Field(default="http")  # http, port, ping, dns, keyword, push
    url: Optional[str] = None
    port: Optional[int] = None
    protocol: str = Field(default="tcp")  # tcp | udp (only for type=port)
    keyword: Optional[str] = None
    interval: int = Field(default=60, ge=10, le=86400)
    retry_interval: int = Field(default=60, ge=10, le=86400)
    max_retries: int = Field(default=1, ge=0, le=10)
    timeout: int = Field(default=30, ge=1, le=120)
    active: bool = True
    accepted_statuscodes: str = "200-299"
    method: str = "GET"
    body: Optional[str] = None
    headers: Optional[str] = None
    dns_resolve_type: str = "A"
    dns_resolve_server: Optional[str] = None
    check_cert: bool = True
    description: Optional[str] = None
    tags: Optional[str] = ""
    slow_threshold_ms: Optional[int] = None
    ssl_warn_days: Optional[int] = None
    ndm_enabled: bool = False
    ndm_threshold: Optional[int] = Field(default=3, ge=1, le=20)
    ndm_window: Optional[int] = Field(default=5, ge=1, le=30)
    schedule_enabled: bool = False
    schedule_start: int = Field(default=0, ge=0, le=23)
    schedule_end: int = Field(default=23, ge=0, le=23)
    schedule_days: str = Field(default="1,2,3,4,5,6,7", max_length=30)
    retention_days: Optional[int] = Field(default=None, ge=1, le=3650)
    region: Optional[str] = Field(default="", max_length=50)
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)

    @field_validator("url")
    @classmethod
    def _validate_url(cls, value):
        return _validate_url_scheme(value)

class MonitorCreate(MonitorBase):
    pass

class MonitorUpdate(BaseModel):
    name: Optional[str] = None
    type: Optional[str] = None
    url: Optional[str] = None
    port: Optional[int] = None
    protocol: Optional[str] = None
    keyword: Optional[str] = None
    interval: Optional[int] = None
    retry_interval: Optional[int] = None
    max_retries: Optional[int] = None
    timeout: Optional[int] = None
    active: Optional[bool] = None
    accepted_statuscodes: Optional[str] = None
    method: Optional[str] = None
    body: Optional[str] = None
    headers: Optional[str] = None
    dns_resolve_type: Optional[str] = None
    dns_resolve_server: Optional[str] = None
    check_cert: Optional[bool] = None
    description: Optional[str] = None
    tags: Optional[str] = None
    slow_threshold_ms: Optional[int] = None
    ssl_warn_days: Optional[int] = None
    ndm_enabled: Optional[bool] = None
    ndm_threshold: Optional[int] = None
    ndm_window: Optional[int] = None
    schedule_enabled: Optional[bool] = None
    schedule_start: Optional[int] = None
    schedule_end: Optional[int] = None
    schedule_days: Optional[str] = None
    retention_days: Optional[int] = None
    region: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None

    @field_validator("url")
    @classmethod
    def _validate_url(cls, value):
        return _validate_url_scheme(value)

class MonitorResponse(MonitorBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    status: int
    push_token: Optional[str] = None
    cert_expiry_days: Optional[int] = None
    last_ping_ms: Optional[float] = None
    last_check_time: Optional[datetime] = None
    last_status_change: Optional[datetime] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    uptime_24h: Optional[float] = None
    uptime_30d: Optional[float] = None
    recent_heartbeats: Optional[List[HeartbeatResponse]] = None
