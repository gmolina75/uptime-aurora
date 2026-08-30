import sys
import uvicorn
from app.config import settings

if __name__ == "__main__":
    # Ensure UTF-8 output on Windows consoles / redirected stdout (cp1252 cannot
    # encode the emoji used in startup banners and would crash the process).
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass

    print(f"🌟 Starting {settings.app_name} v{settings.app_version} on http://{settings.host}:{settings.port}")
    uvicorn.run(
        "app.main:app",
        host=settings.host,
        port=settings.port,
        reload=False,
        log_level="info"
    )
