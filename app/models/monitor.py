import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text, Float
from sqlalchemy.orm import relationship
from app.database import Base

class MonitorStatus:
    DOWN = 0
    UP = 1
    PENDING = 2
    PAUSED = 3

class MonitorType:
    HTTP = "http"
    PORT = "port"
    PING = "ping"
    DNS = "dns"
    KEYWORD = "keyword"
    PUSH = "push"

class Monitor(Base):
    __tablename__ = "monitors"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    name = Column(String(150), nullable=False, index=True)
    type = Column(String(30), nullable=False, default=MonitorType.HTTP)
    url = Column(String(500), nullable=True)  # URL or Hostname / IP
    port = Column(Integer, nullable=True)
    protocol = Column(String(4), default="tcp")  # tcp | udp
    keyword = Column(String(255), nullable=True)
    interval = Column(Integer, default=60)  # in seconds
    retry_interval = Column(Integer, default=60)
    max_retries = Column(Integer, default=1)
    timeout = Column(Integer, default=30)
    active = Column(Boolean, default=True)
    status = Column(Integer, default=MonitorStatus.PENDING)  # 0=down, 1=up, 2=pending, 3=paused
    accepted_statuscodes = Column(String(100), default="200-299")
    method = Column(String(10), default="GET")
    body = Column(Text, nullable=True)
    headers = Column(Text, nullable=True)  # JSON string
    dns_resolve_type = Column(String(10), default="A")
    dns_resolve_server = Column(String(100), nullable=True)
    check_cert = Column(Boolean, default=True)
    cert_expiry_days = Column(Integer, nullable=True)
    push_token = Column(String(64), unique=True, index=True, default=lambda: uuid.uuid4().hex)
    description = Column(Text, nullable=True)
    tags = Column(String(500), nullable=True, default="")  # comma-separated labels
    slow_threshold_ms = Column(Integer, nullable=True)  # alert/resolve slow if ping exceeds
    ssl_warn_days = Column(Integer, nullable=True)  # notify when cert expires within N days

    # N-of-M failure alerting (upside-down / "stop-the-bleeding" style):
    # the monitor only flips to DOWN when at least `ndm_threshold` of the last
    # `ndm_window` checks failed. Tolerates occasional single-failure blips.
    ndm_enabled = Column(Boolean, default=False)
    ndm_threshold = Column(Integer, default=3)  # N
    ndm_window = Column(Integer, default=5)     # M

    # Time-scheduled monitoring (active hours / days of week)
    schedule_enabled = Column(Boolean, default=False)
    schedule_start = Column(Integer, default=0)   # hour 0-23
    schedule_end = Column(Integer, default=23)    # hour 0-23
    schedule_days = Column(String(30), default="1,2,3,4,5,6,7")  # 1=Mon..7=Sun

    # Data retention: optional per-monitor override (days) of the global
    # heartbeat retention window. NULL / empty = use global setting.
    retention_days = Column(Integer, nullable=True)

    # Network map / geolocation
    region = Column(String(50), nullable=True, default="")  # friendly region label
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    
    # Track runtime state
    current_retry = Column(Integer, default=0)
    last_ping_ms = Column(Float, nullable=True)
    last_check_time = Column(DateTime, nullable=True)
    last_status_change = Column(DateTime, nullable=True)
    
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    # Relationships
    heartbeats = relationship("Heartbeat", back_populates="monitor", cascade="all, delete-orphan", order_by="desc(Heartbeat.timestamp)")
