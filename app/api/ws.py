import json
import logging
from typing import Optional
from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect, status
from sqlalchemy import select
from app.core.security import decode_access_token
from app.core.ws_manager import ws_manager
from app.database import AsyncSessionLocal
from app.models.user import User

logger = logging.getLogger("uptime_aurora.ws")
router = APIRouter(tags=["websocket"])


async def _authenticate_ws(websocket: WebSocket, token: Optional[str]) -> Optional[User]:
    """Validate JWT from query param or Authorization header and return the active User."""
    raw_token = token
    if not raw_token:
        auth_header = websocket.headers.get("authorization", "")
        if auth_header.lower().startswith("bearer "):
            raw_token = auth_header[7:].strip()

    if not raw_token:
        return None

    payload = decode_access_token(raw_token)
    if not payload:
        return None

    username = payload.get("sub")
    if not username:
        return None

    async with AsyncSessionLocal() as session:
        result = await session.execute(select(User).where(User.username == username))
        user = result.scalar_one_or_none()
        if user is None or not user.is_active:
            return None
        return user


@router.websocket("/api/ws")
async def websocket_endpoint(
    websocket: WebSocket,
    token: Optional[str] = Query(default=None),
):
    """Authenticated real-time WebSocket connection for live heartbeats and status updates."""
    user = await _authenticate_ws(websocket, token)
    if user is None:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION, reason="Authentication required")
        return

    await ws_manager.connect(websocket)
    try:
        # Send initial welcome / handshake ping
        await websocket.send_text(json.dumps({"event": "connected", "data": {"status": "ready"}}))
        while True:
            # Keep connection open and listen for client pings / commands
            data = await websocket.receive_text()
            try:
                msg = json.loads(data)
                if msg.get("event") == "ping":
                    await websocket.send_text(json.dumps({"event": "pong"}))
            except Exception:
                pass
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
    except Exception as e:
        logger.debug(f"WebSocket client error: {e}")
        ws_manager.disconnect(websocket)
