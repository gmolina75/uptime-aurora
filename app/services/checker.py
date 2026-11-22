import asyncio
import json
import platform
import re
import socket
import ssl
import time
from datetime import datetime, timezone
from typing import Dict, Any, Optional, Tuple
from urllib.parse import urlparse

import aiohttp
from cryptography import x509
import dns.asyncresolver
import dns.resolver

from app.config import settings

# Cache SSL expiry lookups per (hostname, port) to avoid a second TLS handshake
# on every check for healthy certificates.
_SSL_CACHE_TTL_SECONDS = 6 * 3600  # 6 hours for certs with > 14 days remaining
_SSL_CACHE_NEAR_TTL_SECONDS = 300  # 5 minutes for expiring/expired certs
_ssl_expiry_cache: Dict[Tuple[str, int], Tuple[float, Optional[int]]] = {}


def parse_status_codes(codes_str: Optional[str]) -> set[int]:
    """Parse comma-separated or range status codes like '200-299, 301, 302' into a set of ints."""
    if not codes_str:
        return set(range(200, 300))
    result = set()
    parts = [p.strip() for p in codes_str.split(",") if p.strip()]
    for part in parts:
        if "-" in part:
            try:
                start, end = part.split("-", 1)
                result.update(range(int(start.strip()), int(end.strip()) + 1))
            except ValueError:
                pass
        else:
            try:
                result.add(int(part))
            except ValueError:
                pass
    return result if result else set(range(200, 300))


def _parse_der_cert_expiry_days(der_bytes: bytes) -> Optional[int]:
    """Extract remaining days (negative if expired) from a DER-encoded X.509 certificate."""
    cert = x509.load_der_x509_certificate(der_bytes)
    not_after = getattr(cert, "not_valid_after_utc", None)
    if not_after is None:
        not_after = cert.not_valid_after.replace(tzinfo=timezone.utc)
    now = datetime.now(timezone.utc)
    return (not_after - now).days


def _fetch_peer_cert_der(hostname: str, port: int = 443, timeout: float = 5.0) -> Optional[bytes]:
    """Fetch raw DER certificate without verification (used when cert is expired/self-signed)."""
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    with socket.create_connection((hostname, port), timeout=timeout) as sock:
        with ctx.wrap_socket(sock, server_hostname=hostname) as ssock:
            return ssock.getpeercert(binary_form=True)


def get_ssl_expiry_days(hostname: str, port: int = 443, timeout: float = 5.0) -> Optional[int]:
    """Retrieve remaining days for SSL certificate on host (negative if expired)."""
    try:
        context = ssl.create_default_context()
        with socket.create_connection((hostname, port), timeout=timeout) as sock:
            with context.wrap_socket(sock, server_hostname=hostname) as ssock:
                cert = ssock.getpeercert()
                if not cert or "notAfter" not in cert:
                    return None
                not_after_str = cert["notAfter"]
                # Format: 'May 26 12:00:00 2026 GMT'
                expire_date = datetime.strptime(not_after_str, "%b %d %H:%M:%S %Y %Z").replace(tzinfo=timezone.utc)
                now = datetime.now(timezone.utc)
                return (expire_date - now).days
    except ssl.SSLCertVerificationError:
        # Certificate may be expired or self-signed; inspect raw DER so expired certs
        # still report negative days_left and trigger critical SSL alerts.
        try:
            der = _fetch_peer_cert_der(hostname, port, timeout)
            if der:
                return _parse_der_cert_expiry_days(der)
        except Exception:
            return None
        return None
    except Exception:
        return None


def get_cached_ssl_expiry_days(hostname: str, port: int = 443, timeout: float = 5.0) -> Optional[int]:
    """Cached wrapper around get_ssl_expiry_days to avoid redundant TLS handshakes."""
    key = (hostname.lower(), port)
    now_mono = time.monotonic()
    cached = _ssl_expiry_cache.get(key)
    if cached is not None:
        expires_at, days = cached
        if now_mono < expires_at:
            return days

    days = get_ssl_expiry_days(hostname, port, timeout)
    if days is not None:
        ttl = _SSL_CACHE_TTL_SECONDS if days > 14 else _SSL_CACHE_NEAR_TTL_SECONDS
        _ssl_expiry_cache[key] = (now_mono + ttl, days)
    return days


def get_ssl_certificate_details(hostname: str, port: int = 443, timeout: float = 5.0) -> Optional[dict]:
    """Retrieve detailed SSL certificate information for a host.

    Returns a dict with issuer/subject/validity/serial info or None on failure.
    """
    try:
        context = ssl.create_default_context()
        with socket.create_connection((hostname, port), timeout=timeout) as sock:
            with context.wrap_socket(sock, server_hostname=hostname) as ssock:
                cert = ssock.getpeercert()
                if not cert:
                    return None

                def short_dn(dn):
                    parts = []
                    def collect(node):
                        if isinstance(node, dict):
                            for k, v in node.items():
                                if isinstance(v, (str, int)):
                                    parts.append(f"{k}={v}")
                                else:
                                    collect(v)
                        elif isinstance(node, (list, tuple)):
                            if len(node) == 2 and isinstance(node[0], str):
                                parts.append(f"{node[0]}={node[1]}")
                            else:
                                for item in node:
                                    collect(item)
                    collect(dn)
                    return ", ".join(parts) if parts else "Unknown"

                not_before_str = cert.get("notBefore", "")
                not_after_str = cert.get("notAfter", "")
                now = datetime.now(timezone.utc)

                def parse_date(date_str):
                    try:
                        return datetime.strptime(date_str, "%b %d %H:%M:%S %Y %Z").replace(tzinfo=timezone.utc)
                    except Exception:
                        return None

                nb = parse_date(not_before_str)
                na = parse_date(not_after_str)
                valid_days = None
                expired_days = None
                if na:
                    days = (na - now).days
                    if days < 0:
                        expired_days = -days
                    else:
                        valid_days = days
                elif nb:
                    if nb > now:
                        valid_days = int((nb - now).total_seconds() / 86400)

                return {
                    "subject": short_dn(cert.get("subject")),
                    "issuer": short_dn(cert.get("issuer")),
                    "serial_number": cert.get("serialNumber", "Unknown"),
                    "version": cert.get("version", "Unknown"),
                    "not_before": not_before_str,
                    "not_after": not_after_str,
                    "days_remaining": valid_days,
                    "days_expired": expired_days,
                    "is_expired": bool(expired_days),
                    "sig_alg": cert.get("signatureAlgorithm", "Unknown"),
                    "san": cert.get("subjectAltName"),
                }
    except Exception:
        return None


class CheckerService:
    _session: Optional[aiohttp.ClientSession] = None
    _session_loop: Optional[asyncio.AbstractEventLoop] = None

    @classmethod
    def _get_session(cls) -> aiohttp.ClientSession:
        """Return a reusable aiohttp.ClientSession bound to the current event loop."""
        loop = asyncio.get_running_loop()
        if cls._session is None or cls._session.closed or cls._session_loop is not loop:
            connector = aiohttp.TCPConnector(limit=100, ttl_dns_cache=300)
            cls._session = aiohttp.ClientSession(connector=connector)
            cls._session_loop = loop
        return cls._session

    @classmethod
    async def close_session(cls) -> None:
        """Close the shared aiohttp.ClientSession on application shutdown."""
        if cls._session is not None and not cls._session.closed:
            await cls._session.close()
        cls._session = None
        cls._session_loop = None

    @staticmethod
    async def check_http(
        url: str,
        method: str = "GET",
        headers_json: Optional[str] = None,
        body: Optional[str] = None,
        accepted_status_codes: str = "200-299",
        keyword: Optional[str] = None,
        timeout_seconds: int = 30,
        check_cert: bool = True,
    ) -> Tuple[bool, float, str, Optional[int]]:
        """
        Check an HTTP/HTTPS endpoint.
        Returns: (is_up, response_time_ms, message, ssl_expiry_days)
        """
        if not url.startswith(("http://", "https://")):
            url = "http://" + url

        valid_codes = parse_status_codes(accepted_status_codes)
        parsed_headers = {}
        if headers_json:
            try:
                parsed_headers = json.loads(headers_json)
                if not isinstance(parsed_headers, dict):
                    parsed_headers = {}
            except Exception:
                pass

        # Set standard User-Agent if none provided
        if "User-Agent" not in parsed_headers and "user-agent" not in parsed_headers:
            parsed_headers["User-Agent"] = f"UptimeAurora/{settings.app_version} (+https://github.com/gmolina75/uptime-aurora)"

        ssl_days = None
        parsed_url = urlparse(url)
        if parsed_url.scheme == "https" and check_cert and parsed_url.hostname:
            try:
                port = parsed_url.port or 443
                ssl_days = await asyncio.to_thread(get_cached_ssl_expiry_days, parsed_url.hostname, port, 5.0)
            except Exception:
                pass

        timeout = aiohttp.ClientTimeout(total=timeout_seconds, connect=10.0)
        start_time = time.perf_counter()

        try:
            # SSL verification setting for aiohttp
            ssl_context = None if check_cert else False

            session = CheckerService._get_session()
            req_kwargs: Dict[str, Any] = {
                "headers": parsed_headers,
                "ssl": ssl_context,
                "allow_redirects": True,
                "timeout": timeout,
            }
            if body and method.upper() in ["POST", "PUT", "PATCH"]:
                req_kwargs["data"] = body

            async with session.request(method.upper(), url, **req_kwargs) as resp:
                resp_time_ms = round((time.perf_counter() - start_time) * 1000, 2)
                status_code = resp.status

                # Check HTTP status code
                if status_code not in valid_codes:
                    return False, resp_time_ms, f"HTTP {status_code} {resp.reason}", ssl_days

                # Check keyword if specified
                if keyword:
                    text_content = await resp.text(errors="ignore")
                    if keyword not in text_content:
                        return False, resp_time_ms, f"HTTP {status_code} - Keyword '{keyword}' not found", ssl_days
                    return True, resp_time_ms, f"HTTP {status_code} - Keyword match OK", ssl_days

                return True, resp_time_ms, f"HTTP {status_code} {resp.reason}", ssl_days

        except aiohttp.ClientConnectorCertificateError as e:
            resp_time_ms = round((time.perf_counter() - start_time) * 1000, 2)
            return False, resp_time_ms, f"SSL Certificate Error: {str(e)}", ssl_days
        except aiohttp.ClientConnectorError as e:
            resp_time_ms = round((time.perf_counter() - start_time) * 1000, 2)
            return False, resp_time_ms, f"Connection Failed: {str(e)}", ssl_days
        except asyncio.TimeoutError:
            resp_time_ms = round((time.perf_counter() - start_time) * 1000, 2)
            return False, resp_time_ms, f"Timeout after {timeout_seconds}s", ssl_days
        except Exception as e:
            resp_time_ms = round((time.perf_counter() - start_time) * 1000, 2)
            return False, resp_time_ms, f"Error: {str(e)}", ssl_days

    @staticmethod
    async def check_port(host: str, port: int, timeout_seconds: int = 15) -> Tuple[bool, float, str]:
        """
        Check TCP Port availability.
        Returns: (is_up, response_time_ms, message)
        """
        # Clean host if schema was given
        clean_host = host.replace("http://", "").replace("https://", "").split("/")[0].split(":")[0]
        start_time = time.perf_counter()

        try:
            conn = asyncio.open_connection(clean_host, port)
            reader, writer = await asyncio.wait_for(conn, timeout=timeout_seconds)
            resp_time_ms = round((time.perf_counter() - start_time) * 1000, 2)
            writer.close()
            try:
                await writer.wait_closed()
            except Exception:
                pass
            return True, resp_time_ms, f"Port {port} Open"
        except asyncio.TimeoutError:
            resp_time_ms = round((time.perf_counter() - start_time) * 1000, 2)
            return False, resp_time_ms, f"Port {port} Timeout after {timeout_seconds}s"
        except Exception as e:
            resp_time_ms = round((time.perf_counter() - start_time) * 1000, 2)
            return False, resp_time_ms, f"Port {port} Closed: {str(e)}"

    @staticmethod
    async def check_udp(host: str, port: int, timeout_seconds: int = 15) -> Tuple[bool, float, str]:
        """
        Check UDP Port availability.

        UDP is connectionless, so "open" means we did NOT receive an ICMP
        Port Unreachable response after sending a small datagram within the
        timeout. If the service replies with any data, we treat it as open.

        Returns: (is_up, response_time_ms, message)
        """
        clean_host = host.replace("http://", "").replace("https://", "").split("/")[0].split(":")[0]
        start_time = time.perf_counter()

        loop = asyncio.get_running_loop()
        received = asyncio.Event()
        error = {"msg": ""}

        class _UDPProtocol(asyncio.DatagramProtocol):
            def datagram_received(self, data, addr):
                received.set()
                self.data = data
            def error_received(self, exc):
                error["msg"] = str(exc)
                received.set()

        transport = None
        try:
            transport, _ = await asyncio.wait_for(
                loop.create_datagram_endpoint(_UDPProtocol, remote_addr=(clean_host, port)),
                timeout=timeout_seconds
            )
            transport.sendto(b"uptime-aurora-probe")

            try:
                await asyncio.wait_for(received.wait(), timeout=timeout_seconds)
            except asyncio.TimeoutError:
                resp_time_ms = round((time.perf_counter() - start_time) * 1000, 2)
                # No ICMP unreachable and no reply -> assume the UDP port is reachable/open
                return True, resp_time_ms, f"UDP Port {port} Open (no error)"

            resp_time_ms = round((time.perf_counter() - start_time) * 1000, 2)
            if error["msg"]:
                return False, resp_time_ms, f"UDP Port {port} Closed: {error['msg']}"
            return True, resp_time_ms, f"UDP Port {port} Responded"
        except asyncio.TimeoutError:
            resp_time_ms = round((time.perf_counter() - start_time) * 1000, 2)
            return False, resp_time_ms, f"UDP Port {port} Timeout after {timeout_seconds}s"
        except Exception as e:
            resp_time_ms = round((time.perf_counter() - start_time) * 1000, 2)
            return False, resp_time_ms, f"UDP Port {port} Closed: {str(e)}"
        finally:
            if transport is not None:
                transport.close()

    @staticmethod
    async def check_ping(host: str, timeout_seconds: int = 5) -> Tuple[bool, float, str]:
        """
        Check network ping (ICMP / System ping / Socket fallback).
        Returns: (is_up, response_time_ms, message)
        """
        clean_host = host.replace("http://", "").replace("https://", "").split("/")[0].split(":")[0]
        start_time = time.perf_counter()

        system_platform = platform.system().lower()

        if "windows" in system_platform:
            cmd = ["ping", "-n", "1", "-w", str(int(timeout_seconds * 1000)), clean_host]
        else:
            cmd = ["ping", "-c", "1", "-W", str(max(1, int(timeout_seconds))), clean_host]

        try:
            proc = await asyncio.create_subprocess_exec(
                *cmd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE
            )
            stdout_data, _ = await asyncio.wait_for(proc.communicate(), timeout=timeout_seconds + 2)
            output = stdout_data.decode("utf-8", errors="ignore")

            if proc.returncode == 0:
                # Try to extract time=XXms
                match = re.search(r"time[=<](\d+(?:\.\d+)?)ms", output, re.IGNORECASE) or \
                        re.search(r"tiempo[=<](\d+(?:\.\d+)?)ms", output, re.IGNORECASE) or \
                        re.search(r"=(\d+(?:\.\d+)?)ms", output, re.IGNORECASE)
                if match:
                    ms = float(match.group(1))
                    return True, ms, f"Ping OK ({ms:.1f}ms)"
                resp_time_ms = round((time.perf_counter() - start_time) * 1000, 2)
                return True, resp_time_ms, "Ping OK"
            else:
                resp_time_ms = round((time.perf_counter() - start_time) * 1000, 2)
                return False, resp_time_ms, "Ping Destination Unreachable / Packet Lost"

        except Exception:
            # Fallback to TCP 80/443 socket attempt
            try:
                conn = asyncio.open_connection(clean_host, 80)
                reader, writer = await asyncio.wait_for(conn, timeout=timeout_seconds)
                resp_time_ms = round((time.perf_counter() - start_time) * 1000, 2)
                writer.close()
                try:
                    await writer.wait_closed()
                except Exception:
                    pass
                return True, resp_time_ms, f"TCP Echo OK ({resp_time_ms:.1f}ms)"
            except Exception as e:
                resp_time_ms = round((time.perf_counter() - start_time) * 1000, 2)
                return False, resp_time_ms, f"Ping Failed: {str(e)}"

    @staticmethod
    async def check_dns(
        hostname: str,
        record_type: str = "A",
        dns_server: Optional[str] = None,
        timeout_seconds: int = 10
    ) -> Tuple[bool, float, str]:
        """
        Check DNS Resolution.
        Returns: (is_up, response_time_ms, message)
        """
        clean_host = hostname.replace("http://", "").replace("https://", "").split("/")[0].split(":")[0]
        start_time = time.perf_counter()

        def _resolve_dns(target: str, rtype: str, server: Optional[str], timeout: float):
            resolver = dns.resolver.Resolver()
            resolver.timeout = timeout
            resolver.lifetime = timeout
            if server:
                resolver.nameservers = [server]
            else:
                resolver.nameservers = ["8.8.8.8", "1.1.1.1"]
            ans = resolver.resolve(target, rtype.upper())
            return [rdata.to_text() for rdata in ans]

        try:
            results = await asyncio.to_thread(_resolve_dns, clean_host, record_type, dns_server, float(timeout_seconds))
            resp_time_ms = round((time.perf_counter() - start_time) * 1000, 2)
            summary = ", ".join(results[:3])
            if len(results) > 3:
                summary += f" (+{len(results)-3} more)"
            return True, resp_time_ms, f"DNS {record_type.upper()} -> {summary}"
        except dns.resolver.NXDOMAIN:
            resp_time_ms = round((time.perf_counter() - start_time) * 1000, 2)
            return False, resp_time_ms, f"Domain not found (NXDOMAIN): {clean_host}"
        except dns.resolver.NoAnswer:
            resp_time_ms = round((time.perf_counter() - start_time) * 1000, 2)
            return False, resp_time_ms, f"No {record_type.upper()} records found"
        except Exception as e:
            resp_time_ms = round((time.perf_counter() - start_time) * 1000, 2)
            return False, resp_time_ms, f"DNS Error: {str(e)}"
