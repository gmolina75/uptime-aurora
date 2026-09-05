from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy import text as sqlalchemy_text

from app.database import get_db
from app.models.user import User
from app.models.audit import AuditLog
from app.core.dependencies import get_current_admin
from app.services.audit import log_action

router = APIRouter(prefix="/api/audit", tags=["audit"])


@router.get("/log")
async def list_audit_log(
    request: Request,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin),
):
    """List recent audit log entries (admin only)."""
    limit = max(1, min(limit, 500))
    result = await db.execute(
        select(AuditLog).order_by(AuditLog.id.desc()).limit(limit)
    )
    entries = result.scalars().all()
    return [
        {
            "id": e.id,
            "username": e.username,
            "action": e.action,
            "detail": e.detail,
            "ip": e.ip,
            "created_at": e.created_at,
        }
        for e in entries
    ]