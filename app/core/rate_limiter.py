"""
In-memory sliding-window rate limiter.

Tracks request timestamps per IP in a deque.
Window: configurable seconds (default 15 minutes).
Max requests: configurable (default 10 login attempts per window).
After limit exceeded: all requests are rejected until window slides past oldest entry.
Thread-safe via asyncio locks.
"""

import asyncio
import logging
import time
from collections import defaultdict, deque
from dataclasses import dataclass, field
from typing import Dict, Optional

from app.config import settings

logger = logging.getLogger("uptime_aurora.rate_limiter")


@dataclass
class RateLimitEntry:
    """A sliding window of request timestamps for one IP."""
    timestamps: deque = field(default_factory=deque)


class RateLimiter:
    """
    Per-IP sliding-window rate limiter.
    Works in-memory — suitable for single-instance deployments.
    """

    def __init__(
        self,
        max_requests: int,
        window_seconds: int,
    ):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._store: Dict[str, RateLimitEntry] = defaultdict(RateLimitEntry)
        self._lock = asyncio.Lock()

    def _clean_window(self, entry: RateLimitEntry) -> None:
        """Drop timestamps older than window_seconds."""
        cutoff = time.monotonic() - self.window_seconds
        while entry.timestamps and entry.timestamps[0] < cutoff:
            entry.timestamps.popleft()

    async def is_allowed(self, key: str) -> tuple[bool, int]:
        """
        Returns (allowed, remaining).
        allowed=True  → request may proceed; remaining = seats left.
        allowed=False → rate limit exceeded; remaining = 0.
        """
        async with self._lock:
            now = time.monotonic()
            entry = self._store[key]

            # Drop old timestamps
            cutoff = now - self.window_seconds
            while entry.timestamps and entry.timestamps[0] < cutoff:
                entry.timestamps.popleft()

            if len(entry.timestamps) >= self.max_requests:
                # How many seconds until the oldest entry expires?
                oldest = entry.timestamps[0]
                retry_after = max(1, int(oldest + self.window_seconds - now) + 1)
                logger.warning(f"Rate limit exceeded for {key}; retry after {retry_after}s")
                return False, 0

            entry.timestamps.append(now)
            remaining = self.max_requests - len(entry.timestamps)
            return True, remaining

    async def get_retry_after(self, key: str) -> int:
        """Return seconds until the client can retry after being blocked."""
        async with self._lock:
            entry = self._store.get(key)
            if not entry or not entry.timestamps:
                return self.window_seconds
            cutoff = time.monotonic() - self.window_seconds
            # Find oldest non-expired
            for ts in entry.timestamps:
                if ts >= cutoff:
                    return max(1, int(entry.timestamps[0] + self.window_seconds - time.monotonic()) + 1)
            return self.window_seconds

    async def clear(self, key: str) -> None:
        """Reset rate limit for a specific key (e.g. after successful login)."""
        async with self._lock:
            if key in self._store:
                del self._store[key]


# ---------------------------------------------------------------------------
# Singleton instances — login, setup and push
# ---------------------------------------------------------------------------

def _build_login_limiter() -> RateLimiter:
    return RateLimiter(
        max_requests=settings.rate_limit_max_requests,
        window_seconds=settings.rate_limit_window_seconds,
    )


def _build_setup_limiter() -> RateLimiter:
    """Setup is more restrictive since it creates the admin account."""
    return RateLimiter(
        max_requests=settings.rate_limit_setup_max_requests,
        window_seconds=settings.rate_limit_setup_window_seconds,
    )


def _build_push_limiter() -> RateLimiter:
    """Push heartbeat endpoint — allows bursts (e.g. frequent heartbeat jobs)."""
    return RateLimiter(
        max_requests=settings.rate_limit_push_max_requests,
        window_seconds=settings.rate_limit_push_window_seconds,
    )


login_rate_limiter = _build_login_limiter()
setup_rate_limiter = _build_setup_limiter()
push_rate_limiter = _build_push_limiter()
