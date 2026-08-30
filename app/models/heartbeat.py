from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, DateTime, Float, ForeignKey, Index
from sqlalchemy.orm import relationship
from app.database import Base

class Heartbeat(Base):
    __tablename__ = "heartbeats"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    monitor_id = Column(Integer, ForeignKey("monitors.id", ondelete="CASCADE"), nullable=False, index=True)
    status = Column(Integer, nullable=False)  # 0=DOWN, 1=UP, 2=PENDING
    msg = Column(String(500), nullable=True)
    ping = Column(Float, nullable=True)  # response time in ms
    duration = Column(Float, default=0.0)  # down duration in seconds
    timestamp = Column(DateTime, default=lambda: datetime.now(timezone.utc), index=True)

    monitor = relationship("Monitor", back_populates="heartbeats")

# Compound index for fast queries on monitor_id + timestamp
Index("ix_heartbeat_monitor_timestamp", Heartbeat.monitor_id, Heartbeat.timestamp)
