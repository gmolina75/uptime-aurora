from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text
from app.database import Base

class StatusPage(Base):
    __tablename__ = "status_pages"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    slug = Column(String(80), unique=True, index=True, nullable=False)
    title = Column(String(150), nullable=False, default="Status Page")
    description = Column(Text, nullable=True)
    icon = Column(String(255), nullable=True)
    theme = Column(String(20), default="dark")  # dark, light, auto
    published = Column(Boolean, default=True)
    custom_css = Column(Text, nullable=True)
    show_tags = Column(Boolean, default=False)
    show_certificate = Column(Boolean, default=True)
    monitors_json = Column(Text, default="[]")  # List of monitor IDs as JSON array
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
