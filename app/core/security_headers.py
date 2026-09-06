"""
Security headers middleware.

Attaches hardened HTTP response headers to every request/response cycle.
Also allows enabling a Content-Security-Policy via a settings flag.

NOTE: The SPA relies on the Tailwind CSS CDN, Chart.js CDN, inline scripts
(`onclick`, `<script>` blocks) and inline styles. A restrictive CSP would
break the app, so the default CSP is intentionally permissive but can be
tightened through env vars for deployments that pin these resources.
"""

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

from app.config import settings

# Safe, opt-in CSP. Included as a default value (not applied unless
# SECURITY_ENABLE_CSP=true) so existing installs do not break.
DEFAULT_CSP = (
    "default-src 'self'; "
    "script-src 'self' 'unsafe-inline' https://cdn.tailwindcss.com https://cdn.jsdelivr.net; "
    "style-src 'self' 'unsafe-inline' https://cdn.tailwindcss.com; "
    "img-src 'self' data: blob:; "
    "connect-src 'self' ws: wss:; "
    "font-src 'self' data:; "
    "frame-ancestors 'none'; "
    "base-uri 'self'; "
    "form-action 'self'"
)

# Headers that are always applied (safe, break nothing).
ALWAYS_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-XSS-Protection": "1; mode=block",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Permissions-Policy": (
        "camera=(), microphone=(), geolocation=(), payment=(), usb=(), "
        "magnetometer=(), gyroscope=(), accelerometer=()"
    ),
}


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Add security headers to all responses."""

    async def dispatch(self, request: Request, call_next):
        response: Response = await call_next(request)

        for name, value in ALWAYS_HEADERS.items():
            response.headers.setdefault(name, value)

        if settings.security_enable_csp:
            csp = settings.security_csp or DEFAULT_CSP
            response.headers.setdefault("Content-Security-Policy", csp)

        if settings.is_production:
            # Strict-Transport-Security only makes sense over HTTPS in production.
            response.headers.setdefault("Strict-Transport-Security", "max-age=63072000; includeSubDomains")

        return response
