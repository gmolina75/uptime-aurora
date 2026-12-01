from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.models.notification import Notification, MonitorNotification
from app.models.monitor import Monitor
from app.schemas.notification import (
    NotificationCreate,
    NotificationUpdate,
    NotificationResponse,
    NotificationTestRequest
)
from app.core.dependencies import get_current_admin, get_current_user
from app.services.notifier import NotifierService

router = APIRouter(prefix="/api/notifications", tags=["notifications"])

@router.get("", response_model=List[NotificationResponse])
async def list_notifications(
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_admin)
):
    """List all configured notification channels (admin-only — includes secrets)."""
    result = await db.execute(select(Notification).order_by(Notification.id.asc()))
    return result.scalars().all()

@router.post("", response_model=NotificationResponse)
async def create_notification(
    notification_in: NotificationCreate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_admin)
):
    """Create a new notification channel."""
    notification = Notification(**notification_in.model_dump())
    db.add(notification)
    await db.commit()
    await db.refresh(notification)
    return notification

@router.put("/{notification_id}", response_model=NotificationResponse)
async def update_notification(
    notification_id: int,
    notification_in: NotificationUpdate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_admin)
):
    """Update an existing notification channel."""
    notification = await db.get(Notification, notification_id)
    if not notification:
        raise HTTPException(status_code=404, detail="Notification channel not found")

    update_data = notification_in.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(notification, key, value)

    await db.commit()
    await db.refresh(notification)
    return notification

@router.delete("/{notification_id}")
async def delete_notification(
    notification_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_admin)
):
    """Delete a notification channel."""
    notification = await db.get(Notification, notification_id)
    if not notification:
        raise HTTPException(status_code=404, detail="Notification channel not found")

    await db.delete(notification)
    await db.commit()
    return {"success": True, "message": "Notification deleted"}

@router.get("/monitor/{monitor_id}")
async def get_monitor_notifications(
    monitor_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_admin)
):
    """Return notifications assigned specifically to a monitor (admin-only)."""
    monitor = await db.get(Monitor, monitor_id)
    if not monitor:
        raise HTTPException(status_code=404, detail="Monitor not found")
    result = await db.execute(
        select(Notification).join(MonitorNotification, MonitorNotification.notification_id == Notification.id)
        .where(MonitorNotification.monitor_id == monitor_id)
    )
    return result.scalars().all()

@router.post("/monitor/{monitor_id}/{notification_id}")
async def assign_notification_to_monitor(
    monitor_id: int,
    notification_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_admin)
):
    """Assign a notification channel to a specific monitor."""
    monitor = await db.get(Monitor, monitor_id)
    if not monitor:
        raise HTTPException(status_code=404, detail="Monitor not found")
    notif = await db.get(Notification, notification_id)
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found")

    existing = await db.execute(
        select(MonitorNotification).where(
            MonitorNotification.monitor_id == monitor_id,
            MonitorNotification.notification_id == notification_id,
        )
    )
    if existing.scalar_one_or_none():
        return {"ok": True, "assigned": True}

    db.add(MonitorNotification(monitor_id=monitor_id, notification_id=notification_id))
    await db.commit()
    return {"ok": True, "assigned": True}

@router.delete("/monitor/{monitor_id}/{notification_id}")
async def unassign_notification_from_monitor(
    monitor_id: int,
    notification_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_admin)
):
    """Remove a notification channel from a specific monitor."""
    existing = await db.execute(
        select(MonitorNotification).where(
            MonitorNotification.monitor_id == monitor_id,
            MonitorNotification.notification_id == notification_id,
        )
    )
    row = existing.scalar_one_or_none()
    if row:
        await db.delete(row)
        await db.commit()
    return {"ok": True, "assigned": False}

@router.get("/telegram/get-updates")
async def get_telegram_updates(
    bot_token: str,
    current_user = Depends(get_current_user)
):
    """Auto-detect chat IDs from recent bot messages."""
    return await NotifierService.get_telegram_updates(bot_token)

@router.post("/test")
async def test_notification(
    req: NotificationTestRequest,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_admin)
):
    """Send a test message using existing notification ID or test parameters."""
    if req.id:
        notif = await db.get(Notification, req.id)
        if not notif:
            raise HTTPException(status_code=404, detail="Notification not found")
        return await NotifierService.test_notification(notif, lang=current_user.language or "es")
    elif req.type and req.config:
        dummy_notif = Notification(
            name="Temporary Test",
            type=req.type,
            config=req.config,
            active=True
        )
        return await NotifierService.test_notification(dummy_notif, lang=current_user.language or "es")
    else:
        raise HTTPException(status_code=400, detail="Notification ID or type and config required")
