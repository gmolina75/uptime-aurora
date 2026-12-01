"""Authenticated API adapter. No database access or monitor mutation endpoints."""

import math
import unicodedata
from dataclasses import dataclass
from datetime import datetime, timezone
from urllib.parse import urlsplit, urlunsplit

import httpx


class ConsoleError(Exception):
    """A safe message to present in the terminal without response bodies or secrets."""


class SessionExpired(ConsoleError):
    pass


def server_url(value: str) -> str:
    try:
        parsed = urlsplit(value.strip())
        if (
            parsed.scheme not in ("http", "https")
            or not parsed.hostname
            or parsed.username is not None
            or parsed.password is not None
            or parsed.query
            or parsed.fragment
            or any(char.isspace() for char in value.strip())
        ):
            raise ValueError
        _ = parsed.port  # Reject malformed port numbers.
    except ValueError:
        raise ValueError(
            "Usa una URL HTTP(S) sin credenciales, parámetros ni fragmentos."
        ) from None
    return value.strip().rstrip("/")


def clean_text(value, limit=200) -> str:
    return "".join(
        char
        for char in str(value or "")
        if not unicodedata.category(char).startswith("C")
    )[:limit]


def target_label(value: str | None, monitor_type: str, port=None) -> str:
    if monitor_type == "push":
        return "Heartbeat recibido por el servidor"
    if not value:
        return "Sin destino"
    try:
        url = urlsplit(value if "://" in value else "//" + value)
        host = url.hostname or ""
        if ":" in host:
            host = "[" + host + "]"
        target_port = url.port or port
        if target_port:
            host += ":" + str(target_port)
        # Queries, fragments and userinfo may contain credentials. Do not display them.
        return clean_text(
            urlunsplit((url.scheme, host, url.path, "", ""))
            if url.scheme
            else host + url.path
        )
    except ValueError:
        return "Destino no disponible"


def number(value):
    if isinstance(value, bool):
        return None
    try:
        result = float(value)
        return result if math.isfinite(result) else None
    except (TypeError, ValueError):
        return None


def local_time(value) -> str:
    try:
        stamp = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
        if stamp.tzinfo is None:
            stamp = stamp.replace(tzinfo=timezone.utc)
        return stamp.astimezone().strftime("%d/%m %H:%M:%S")
    except (ValueError, TypeError):
        return "Sin comprobaciones"


@dataclass(frozen=True)
class Monitor:
    id: int
    name: str
    type: str
    target: str
    status: int
    latency: float | None
    uptime_24h: float | None
    uptime_30d: float | None
    ssl_days: float | None
    interval: float | None
    region: str
    tags: str
    last_check: str
    heartbeats: tuple[int, ...]

    @classmethod
    def from_api(cls, data):
        if not isinstance(data, dict) or type(data.get("id")) is not int:
            raise ValueError("Invalid monitor")
        heartbeats = tuple(
            item.get("status", 2) if type(item.get("status")) is int else 2
            for item in data.get("recent_heartbeats", []) or []
            if isinstance(item, dict)
        )
        status = data.get("status", 2) if data.get("active", True) else 3
        return cls(
            id=data["id"],
            name=clean_text(data.get("name")) or "Sin nombre",
            type=clean_text(data.get("type"), 20),
            target=target_label(data.get("url"), data.get("type"), data.get("port")),
            status=status if type(status) is int and status in (0, 1, 2, 3) else 2,
            latency=number(data.get("last_ping_ms")),
            uptime_24h=number(data.get("uptime_24h")) if heartbeats else None,
            uptime_30d=number(data.get("uptime_30d")) if heartbeats else None,
            ssl_days=number(data.get("cert_expiry_days")),
            interval=number(data.get("interval")),
            region=clean_text(data.get("region")),
            tags=clean_text(data.get("tags")),
            last_check=local_time(data.get("last_check_time")),
            heartbeats=heartbeats[-50:],
        )


class AuroraClient:
    def __init__(self, url: str, *, transport=None):
        self.url = server_url(url)
        self._token = None
        self.username = ""
        self.version = ""
        self._http = httpx.AsyncClient(
            base_url=self.url + "/",
            timeout=httpx.Timeout(10, connect=5),
            follow_redirects=False,
            transport=transport,
        )

    @property
    def authenticated(self):
        return self._token is not None

    def logout(self):
        self._token = None
        self.username = ""
        self.version = ""
        self._http.cookies.clear()

    async def close(self):
        self.logout()
        await self._http.aclose()

    async def _request(self, method, path, **kwargs):
        headers = {"Authorization": "Bearer " + self._token} if self._token else {}
        try:
            response = await self._http.request(method, path, headers=headers, **kwargs)
        except httpx.RequestError:
            raise ConsoleError(
                "No se pudo conectar. Revisa el servidor y la conexión."
            ) from None
        if response.status_code == 429:
            raise ConsoleError(
                "Demasiadas solicitudes. Espera antes de volver a intentar."
            )
        if response.status_code in (401, 403):
            if path != "api/auth/login":
                self.logout()
                raise SessionExpired(
                    "Tu sesión terminó o el acceso fue revocado. Vuelve a ingresar."
                )
            raise ConsoleError(
                "Usuario o contraseña incorrectos, o cuenta desactivada."
            )
        if 300 <= response.status_code < 400:
            raise ConsoleError(
                "El servidor redirige a otra dirección. Usa su URL final."
            )
        if response.is_error:
            raise ConsoleError(
                "El servidor no pudo atender la solicitud. Intenta de nuevo."
            )
        try:
            return response.json()
        except ValueError:
            raise ConsoleError(
                "La respuesta no es de la API de Aurora. Revisa la URL del servidor."
            ) from None

    async def login(self, username, password):
        self.logout()
        data = await self._request(
            "POST", "api/auth/login", json={"username": username, "password": password}
        )
        if (
            not isinstance(data, dict)
            or not isinstance(data.get("access_token"), str)
            or not data["access_token"]
            or not isinstance(data.get("user"), dict)
        ):
            raise ConsoleError(
                "El servidor devolvió una respuesta de autenticación no válida."
            )
        self._token = data["access_token"]
        self.username = clean_text(data["user"].get("username"))
        self.version = clean_text(data.get("app_version"), 30)

    async def monitors(self):
        if not self.authenticated:
            raise SessionExpired("Inicia sesión para consultar los monitores.")
        data = await self._request("GET", "api/monitors")
        if not isinstance(data, list):
            raise ConsoleError("El servidor devolvió una lista de monitores no válida.")
        try:
            monitors = [Monitor.from_api(item) for item in data]
            if len({item.id for item in monitors}) != len(monitors):
                raise ValueError
            return monitors
        except (TypeError, ValueError, AttributeError):
            raise ConsoleError(
                "El servidor devolvió monitores en un formato no válido."
            ) from None
