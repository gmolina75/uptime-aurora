from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text, Table, ForeignKey
from app.database import Base

class NotificationType:
    WEBHOOK = "webhook"
    DISCORD = "discord"
    TELEGRAM = "telegram"
    SLACK = "slack"
    SMTP = "smtp"
    MQTT = "mqtt"

class MonitorNotification(Base):
    """Association between a monitor and a specific notification channel."""
    __tablename__ = "monitor_notifications"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    monitor_id = Column(Integer, ForeignKey("monitors.id", ondelete="CASCADE"), index=True, nullable=False)
    notification_id = Column(Integer, ForeignKey("notifications.id", ondelete="CASCADE"), index=True, nullable=False)

class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    name = Column(String(100), nullable=False)
    type = Column(String(30), nullable=False)  # webhook, discord, telegram, slack, smtp
    config = Column(Text, nullable=False)  # JSON string of connection parameters
    is_default = Column(Boolean, default=True)  # Applies to all monitors
    active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
