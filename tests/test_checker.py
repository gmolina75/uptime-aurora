import pytest
from app.services.checker import parse_status_codes, CheckerService

def test_parse_status_codes():
    codes = parse_status_codes("200-204, 301, 302")
    assert 200 in codes
    assert 201 in codes
    assert 204 in codes
    assert 301 in codes
    assert 302 in codes
    assert 404 not in codes
    assert 500 not in codes

    default_codes = parse_status_codes(None)
    assert 200 in default_codes
    assert 299 in default_codes
    assert 300 not in default_codes

@pytest.mark.asyncio
async def test_check_port():
    # Test checking standard closed port on localhost or unreachable
    is_up, ping_ms, msg = await CheckerService.check_port("127.0.0.1", 59999, timeout_seconds=1)
    assert isinstance(is_up, bool)
    assert isinstance(ping_ms, float)
    assert isinstance(msg, str)

@pytest.mark.asyncio
async def test_check_udp():
    # Sending a datagram to a closed UDP port should return a result without error.
    is_up, ping_ms, msg = await CheckerService.check_udp("127.0.0.1", 59999, timeout_seconds=1)
    assert isinstance(is_up, bool)
    assert isinstance(ping_ms, float)
    assert isinstance(msg, str)

@pytest.mark.asyncio
async def test_check_dns():
    # Test DNS query for google.com
    is_up, ping_ms, msg = await CheckerService.check_dns("google.com", "A", timeout_seconds=5)
    assert is_up is True
    assert "DNS A ->" in msg
    assert ping_ms > 0

def test_ssl_alert_level():
    from app.services.scheduler import ssl_alert_level

    # Expired certificate -> critical
    assert ssl_alert_level(-5, 14) == "critical"
    assert ssl_alert_level(-1, 14) == "critical"
    # Expiring within warning window -> warning
    assert ssl_alert_level(0, 14) == "warning"
    assert ssl_alert_level(14, 14) == "warning"
    # Healthy beyond the warning window -> no alert
    assert ssl_alert_level(15, 14) is None
    assert ssl_alert_level(100, 14) is None
    # Boundary / config edge cases
    assert ssl_alert_level(None, 14) is None
    assert ssl_alert_level(10, None) is None

def test_get_ssl_expiry_days_returns_negative_when_expired(monkeypatch):
    from app.services.checker import get_ssl_expiry_days
    import socket as socket_mod
    import ssl as ssl_mod
    from datetime import datetime, timedelta, timezone

    class FakeSocket:
        def __enter__(self):
            return self
        def __exit__(self, *a):
            return False
        def close(self):
            pass

    class FakeSSLContext:
        @staticmethod
        def wrap_socket(sock, server_hostname=None):
            class FakeSSock:
                def __enter__(self):
                    return self
                def __exit__(self, *a):
                    return False
                @staticmethod
                def getpeercert():
                    past = datetime.now(timezone.utc) - timedelta(days=7)
                    not_after = past.strftime("%b %d %H:%M:%S %Y GMT")
                    return {"notAfter": not_after}
            return FakeSSock()

    monkeypatch.setattr(socket_mod, "create_connection", lambda *a, **k: FakeSocket())
    monkeypatch.setattr(ssl_mod, "create_default_context", lambda *a, **k: FakeSSLContext())

    days = get_ssl_expiry_days("example.com")
    assert days is not None
    assert days <= 0
