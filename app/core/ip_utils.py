"""
Client IP resolution with trusted-proxy awareness.

X-Forwarded-For must never be trusted blindly: any remote client can send the
header spoofing an arbitrary source IP, which would let an attacker bypass the
per-IP rate limiters. The header is only honored when the direct peer (the
socket sender) is a trusted proxy (default: loopback, i.e. a local reverse
proxy such as Nginx). Remote clients can never present themselves as loopback,
so spoofing the header cannot change the effective key.
"""

import ipaddress
from typing import List

from fastapi import Request

from app.config import settings


def _trusted_networks() -> List[ipaddress._BaseNetwork]:
    """Parse the configured trusted proxy CIDRs (default: loopback only)."""
    networks = []
    for part in settings.trusted_proxies:
        try:
            networks.append(ipaddress.ip_network(part.strip(), strict=False))
        except ValueError:
            # Ignore malformed entries rather than crashing the app.
            continue
    return networks


def client_ip(request: Request) -> str:
    """Return the best-effort client IP address.

    Honors the leftmost value of X-Forwarded-For only when the direct peer is
    a trusted proxy. Otherwise returns the socket peer address directly.
    """
    peer = request.client.host if request.client else None
    peer_ip = _valid_ip(peer)

    if peer_ip is not None and any(peer_ip in net for net in _trusted_networks()):
        forwarded = request.headers.get("x-forwarded-for")
        if forwarded:
            first = forwarded.split(",")[0].strip()
            if first:
                return first

    return peer or "unknown"


def _valid_ip(value) -> "ipaddress._BaseAddress | None":
    if not value:
        return None
    try:
        return ipaddress.ip_address(value)
    except ValueError:
        return None
