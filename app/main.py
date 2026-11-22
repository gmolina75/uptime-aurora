import os
from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI, Request
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, JSONResponse
from sqlalchemy import text

from app.config import settings
from app.database import init_db, AsyncSessionLocal
from app.services.scheduler import scheduler
from app.services.checker import CheckerService
from app.core.security_headers import SecurityHeadersMiddleware
from app.api import (
    auth,
    monitors,
    heartbeats,
    notifications,
    status_pages,
    incidents,
    settings as settings_api,
    users,
    audit,
    maintenance,
    ws
)

BASE_DIR = Path(__file__).resolve().parent

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Initialize Database and Start Scheduler
    await init_db()
    await scheduler.start()
    yield
    # Shutdown: Stop Scheduler & close shared HTTP session
    await scheduler.stop()
    await CheckerService.close_session()

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    lifespan=lifespan
)

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Security headers (X-Frame-Options, CSP, etc.)
app.add_middleware(SecurityHeadersMiddleware)

@app.get("/api/health")
async def health_check():
    """Liveness/readiness probe for load balancers and external watchers."""
    try:
        async with AsyncSessionLocal() as session:
            await session.execute(text("SELECT 1"))
    except Exception:
        return JSONResponse(status_code=503, content={"status": "error", "db": "down"})

    try:
        async with AsyncSessionLocal() as session:
            monitors = await session.scalar(text("SELECT COUNT(*) FROM monitors"))
    except Exception:
        monitors = None

    return {
        "status": "ok",
        "db": "ok",
        "app": settings.app_name,
        "version": settings.app_version,
        "monitors": monitors,
    }

# Static files & Templates
static_dir = BASE_DIR / "static"
templates_dir = BASE_DIR / "templates"
static_dir.mkdir(parents=True, exist_ok=True)
templates_dir.mkdir(parents=True, exist_ok=True)

app.mount("/static", StaticFiles(directory=str(static_dir)), name="static")
templates = Jinja2Templates(directory=str(templates_dir))

# Include API routers
app.include_router(auth.router)
app.include_router(monitors.router)
app.include_router(heartbeats.router)
app.include_router(notifications.router)
app.include_router(status_pages.router)
app.include_router(incidents.router)
app.include_router(settings_api.router)
app.include_router(users.router)
app.include_router(audit.router)
app.include_router(maintenance.router)
app.include_router(ws.router)

# Web Page Routes
@app.get("/status/{slug}", response_class=HTMLResponse)
async def render_public_status_page(request: Request, slug: str):
    """Render public status page."""
    return templates.TemplateResponse(request, "status_page.html", {"slug": slug, "app_version": settings.app_version})

@app.get("/{full_path:path}", response_class=HTMLResponse)
async def render_spa_index(request: Request, full_path: str = ""):
    """Render main SPA application dashboard (JSON 404 for unknown API routes)."""
    if full_path.startswith("api"):
        return JSONResponse(status_code=404, content={"detail": "Not Found"})
    return templates.TemplateResponse(request, "index.html", {"app_version": settings.app_version})
