import json
import logging
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from app.core.ws_manager import ws_manager

logger = logging.getLogger("uptime_aurora.ws")
router = APIRouter(tags=["websocket"])

@router.websocket("/api/ws")
async def websocket_endpoint(websocket: WebSocket):
    """Real-time WebSocket connection for live heartbeats, status updates and logs."""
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
