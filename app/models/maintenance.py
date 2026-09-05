from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Boolean, DateTime
from app.database import Base

class Maintenance(Base):
    """Scheduled maintenance window: monitoring runs but alerts are suppressed."""
    __tablename__ = "maintenance"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    monitor_id = Column(Integer, index=True, nullable=False)
    name = Column(String(150), nullable=True, default="")
    start = Column(DateTime, nullable=False)
    end = Column(DateTime, nullable=False)
    active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
