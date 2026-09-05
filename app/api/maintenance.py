from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.models.user import User
from app.models.maintenance import Maintenance
from app.core.dependencies import get_current_admin

router = APIRouter(prefix="/api/maintenance", tags=["maintenance"])


class MaintenanceIn(BaseModel):
    monitor_id: int
    name: str = ""
    start: datetime
    end: datetime
    active: bool = True


def _serialize(m: Maintenance):
    return {
        "id": m.id,
        "monitor_id": m.monitor_id,
        "name": m.name,
        "start": m.start,
        "end": m.end,
        "active": m.active,
        "created_at": m.created_at,
    }


@router.get("")
async def list_maintenance(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin),
):
    result = await db.execute(select(Maintenance).order_by(Maintenance.start.asc()))
    return [_serialize(m) for m in result.scalars().all()]


@router.post("")
async def create_maintenance(
    payload: MaintenanceIn,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin),
):
    if payload.end <= payload.start:
        raise HTTPException(status_code=400, detail="End must be after start")
    m = Maintenance(
        monitor_id=payload.monitor_id,
        name=payload.name,
        start=payload.start,
        end=payload.end,
        active=payload.active,
    )
    db.add(m)
    await db.commit()
    await db.refresh(m)
    return _serialize(m)


@router.delete("/{maintenance_id}")
async def delete_maintenance(
    maintenance_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin),
):
    m = await db.get(Maintenance, maintenance_id)
    if not m:
        raise HTTPException(status_code=404, detail="Maintenance window not found")
    await db.delete(m)
    await db.commit()
    return {"ok": True}