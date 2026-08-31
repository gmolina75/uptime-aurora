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
