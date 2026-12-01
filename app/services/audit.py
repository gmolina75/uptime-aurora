from app.database import AsyncSessionLocal
from app.models.audit import AuditLog


async def log_action(username: str | None, action: str, detail: str | None = None, ip: str | None = None):
    """Append a row to the audit log. Failures are swallowed (logging must not break requests)."""
    try:
        async with AsyncSessionLocal() as session:
            session.add(AuditLog(username=username, action=action, detail=detail, ip=ip))
            await session.commit()
    except Exception:
        pass
