import asyncio
import logging
from datetime import datetime, timezone, timedelta
from typing import Dict, Optional

from sqlalchemy import select, delete, func, update
from app.database import AsyncSessionLocal
from app.models.monitor import Monitor, MonitorStatus, MonitorType
from app.models.heartbeat import Heartbeat
from app.models.notification import Notification, MonitorNotification
from app.models.maintenance import Maintenance
from app.models.setting import Setting
from app.services.checker import CheckerService
from app.services.notifier import NotifierService
from app.i18n import get_default_language, tr
from app.core.ws_manager import ws_manager
from app.config import settings

logger = logging.getLogger("uptime_aurora.scheduler")


def ssl_alert_level(days_left, ssl_warn_days):
    """Return the SSL alert level for a certificate: 'critical' if expired,
    'warning' if expiring within ssl_warn_days, otherwise None."""
    if days_left is None or not ssl_warn_days:
        return None
    if days_left < 0:
        return "critical"
    if days_left <= ssl_warn_days:
        return "warning"
    return None


class MonitorScheduler:
    def __init__(self):
        self._tasks: Dict[int, asyncio.Task] = {}
        self._notif_tasks: set = set()
        self._running = False
        self._purge_task: Optional[asyncio.Task] = None
        self._slow_state: Dict[int, bool] = {}  # monitor_id -> currently slow?
        self._ssl_warned: set = set()  # monitor_ids that already warned about SSL
        self._ssl_critical: set = set()  # monitor_ids already alerted about expired SSL
        self._ndm_window: Dict[int, list] = {}  # monitor_id -> rolling list of recent success (True/False)

    async def start(self):
        """Start monitoring loop for all active monitors."""
        self._running = True
        logger.info("Starting Uptime Aurora Monitoring Engine...")

        async with AsyncSessionLocal() as session:
            result = await session.execute(select(Monitor).where(Monitor.active == True))
            monitors = result.scalars().all()
            for m in monitors:
                self._schedule_monitor(m.id, m.interval)

        # Start the periodic retention purge task
        self._purge_task = asyncio.create_task(self._purge_loop())

    async def stop(self):
        """Stop all background monitor tasks gracefully."""
        self._running = False
        logger.info("Stopping Uptime Aurora Monitoring Engine...")
        for monitor_id, task in list(self._tasks.items()):
            task.cancel()
        self._tasks.clear()
        for task in list(self._notif_tasks):
            task.cancel()
        self._notif_tasks.clear()
        if self._purge_task:
            self._purge_task.cancel()
            self._purge_task = None

    def _schedule_monitor(self, monitor_id: int, interval_seconds: int = 60):
        """Schedule or restart a monitor loop."""
        if monitor_id in self._tasks:
            self._tasks[monitor_id].cancel()

        if self._running:
            task = asyncio.create_task(self._monitor_loop(monitor_id))
            self._tasks[monitor_id] = task

    def remove_monitor(self, monitor_id: int):
        """Cancel and remove monitor task."""
        if monitor_id in self._tasks:
            self._tasks[monitor_id].cancel()
            del self._tasks[monitor_id]
        self._ndm_window.pop(monitor_id, None)
        self._slow_state.pop(monitor_id, None)
        self._ssl_warned.discard(monitor_id)
        self._ssl_critical.discard(monitor_id)

    async def _get_global_retention_days(self, session) -> int:
        """Read the global heartbeat retention (days) from the settings table."""
        setting = await session.get(Setting, "heartbeat_retention_days")
        if setting and setting.value:
            try:
                return max(1, int(setting.value))
            except (ValueError, TypeError):
                pass
        return settings.heartbeat_retention_days

    async def _purge_old_heartbeats(self):
        """Delete heartbeats older than the configured retention window.

        Global retention comes from the settings table (days); each monitor can
        override it with its own ``retention_days`` column. Purges per-monitor so
        overrides are respected.
        """
        try:
            async with AsyncSessionLocal() as session:
                global_days = await self._get_global_retention_days(session)
                mons = (await session.execute(select(Monitor.id, Monitor.retention_days))).all()
                now = datetime.now(timezone.utc)
                purged = 0

                async def _purge(monitor_id, days):
                    nonlocal purged
                    cutoff = now - timedelta(days=days)
                    res = await session.execute(
                        delete(Heartbeat).where(
                            Heartbeat.monitor_id == monitor_id,
                            Heartbeat.timestamp < cutoff,
                        )
                    )
                    purged += res.rowcount or 0

                for mon_id, override in mons:
                    days = override if override and override > 0 else global_days
                    await _purge(mon_id, days)

                await session.commit()
                if purged:
                    logger.info(f"Retention purge: removed {purged} old heartbeat(s)")
        except Exception as e:
            logger.error(f"Retention purge failed: {e}", exc_info=True)

    async def _purge_loop(self):
        """Background task that prunes heartbeats exceeding the retention window."""
        # Purge shortly after startup (catches pre-existing old data), then daily.
        while True:
            try:
                await asyncio.sleep(60)
                await self._purge_old_heartbeats()
                await asyncio.sleep(3600 * 24)
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Purge loop error: {e}", exc_info=True)

    def update_monitor(self, monitor_id: int, active: bool = True, interval: int = 60):
        """Update scheduling when monitor configuration or active status changes."""
        if not active:
            self.remove_monitor(monitor_id)
        else:
            # Config change: reset N-of-M window so it doesn't carry stale state
            self._ndm_window.pop(monitor_id, None)
            self._schedule_monitor(monitor_id, interval)

    async def trigger_manual_check(self, monitor_id: int) -> Optional[dict]:
        """Perform an immediate check for a monitor and return the result."""
        return await self._execute_check(monitor_id)

    @staticmethod
    def _in_schedule_window(monitor) -> bool:
        """Return True if the current time falls inside the monitor's schedule."""
        if not monitor.schedule_enabled:
            return True

        now_local = datetime.now()
        current_day = now_local.isoweekday()  # 1=Mon ... 7=Sun

        try:
            days = [int(d.strip()) for d in (monitor.schedule_days or "1,2,3,4,5,6,7").split(",") if d.strip() != ""]
        except ValueError:
            days = [1, 2, 3, 4, 5, 6, 7]

        if current_day not in days:
            return False

        start = monitor.schedule_start
        end = monitor.schedule_end
        if start is None or end is None:
            return True

        hour = now_local.hour
        # Overnight window (e.g. 22:00 -> 06:00)
        if start > end:
            return hour >= start or hour <= end
        return start <= hour <= end

    @staticmethod
    def _resolve_notifications(notifications, monitor_notifs, monitor_id):
        """Return default notifications plus per-monitor associations."""
        ids = {n.id for n in monitor_notifs}
        return [n for n in notifications if n.is_default or n.id in ids]

    async def _maintenance_active(self, monitor_id: int, now_utc) -> bool:
        """Return True if there is an active maintenance window covering `now` for this monitor."""
        try:
            async with AsyncSessionLocal() as session:
                result = await session.execute(
                    select(Maintenance).where(
                        Maintenance.monitor_id == monitor_id,
                        Maintenance.active == True,
                        Maintenance.start <= now_utc,
                        Maintenance.end >= now_utc,
                    )
                )
                return result.scalars().first() is not None
        except Exception:
            return False

    async def _monitor_loop(self, monitor_id: int):
        """Background loop for an individual monitor."""
        try:
            while self._running:
                try:
                    # Read monitor to get current interval and settings
                    async with AsyncSessionLocal() as session:
                        monitor = await session.get(Monitor, monitor_id)
                        if not monitor or not monitor.active:
                            break

                        interval = monitor.interval if monitor.interval and monitor.interval >= 5 else 60
                        retry_interval = monitor.retry_interval if monitor.retry_interval and monitor.retry_interval >= 5 else interval

                        # Time-scheduled monitoring: skip the check (no alerts)
                        # when outside the configured active window.
                        if not self._in_schedule_window(monitor):
                            await asyncio.sleep(interval)
                            continue

                    # Execute check
                    result = await self._execute_check(monitor_id)

                    # Determine sleep time based on whether we are retrying
                    sleep_seconds = interval
                    if result and result.get("is_retrying"):
                        sleep_seconds = retry_interval

                    await asyncio.sleep(sleep_seconds)

                except asyncio.CancelledError:
                    break
                except Exception as e:
                    logger.error(f"Error in monitor loop {monitor_id}: {e}", exc_info=True)
                    await asyncio.sleep(15)
        finally:
            # Drop the finished task from the registry (only if still ours)
            if self._tasks.get(monitor_id) is asyncio.current_task():
                self._tasks.pop(monitor_id, None)

    async def _execute_check(self, monitor_id: int) -> Optional[dict]:
        """Perform the actual check, record heartbeat, and notify if status changed."""
        async with AsyncSessionLocal() as session:
            monitor = await session.get(Monitor, monitor_id)
            if not monitor or not monitor.active:
                return None

            now = datetime.now(timezone.utc)
            is_up = False
            ping_ms: Optional[float] = None
            msg: str = ""
            ssl_days: Optional[int] = None

            # Handle Monitor Types
            if monitor.type == MonitorType.HTTP:
                is_up, ping_ms, msg, ssl_days = await CheckerService.check_http(
                    url=monitor.url or "",
                    method=monitor.method or "GET",
                    headers_json=monitor.headers,
                    body=monitor.body,
                    accepted_status_codes=monitor.accepted_statuscodes or "200-299",
                    keyword=monitor.keyword,
                    timeout_seconds=monitor.timeout or 30,
                    check_cert=monitor.check_cert if monitor.check_cert is not None else True,
                )
                if ssl_days is not None:
                    monitor.cert_expiry_days = ssl_days

            elif monitor.type == MonitorType.KEYWORD:
                is_up, ping_ms, msg, ssl_days = await CheckerService.check_http(
                    url=monitor.url or "",
                    method=monitor.method or "GET",
                    headers_json=monitor.headers,
                    body=monitor.body,
                    accepted_status_codes=monitor.accepted_statuscodes or "200-299",
                    keyword=monitor.keyword or "",
                    timeout_seconds=monitor.timeout or 30,
                    check_cert=monitor.check_cert if monitor.check_cert is not None else True,
                )
                if ssl_days is not None:
                    monitor.cert_expiry_days = ssl_days

            elif monitor.type == MonitorType.PORT:
                host = monitor.url or "localhost"
                port = monitor.port or 80
                if (monitor.protocol or "tcp").lower() == "udp":
                    is_up, ping_ms, msg = await CheckerService.check_udp(
                        host=host,
                        port=port,
                        timeout_seconds=monitor.timeout or 15,
                    )
                else:
                    is_up, ping_ms, msg = await CheckerService.check_port(
                        host=host,
                        port=port,
                        timeout_seconds=monitor.timeout or 15,
                    )

            elif monitor.type == MonitorType.PING:
                host = monitor.url or "localhost"
                is_up, ping_ms, msg = await CheckerService.check_ping(
                    host=host,
                    timeout_seconds=monitor.timeout or 5,
                )

            elif monitor.type == MonitorType.DNS:
                host = monitor.url or "localhost"
                is_up, ping_ms, msg = await CheckerService.check_dns(
                    hostname=host,
                    record_type=monitor.dns_resolve_type or "A",
                    dns_server=monitor.dns_resolve_server,
                    timeout_seconds=monitor.timeout or 10,
                )

            elif monitor.type == MonitorType.PUSH:
                # Push monitor: check last heartbeat timestamp
                # (last_check_time read from SQLite is naive; normalize to aware UTC)
                grace_period = 30
                allowed_gap = (monitor.interval or 60) + grace_period
                last_check = monitor.last_check_time
                if last_check is not None and last_check.tzinfo is None:
                    last_check = last_check.replace(tzinfo=timezone.utc)
                if last_check and (now - last_check).total_seconds() <= allowed_gap:
                    is_up = True
                    ping_ms = monitor.last_ping_ms or 1.0
                    msg = "Heartbeat received on schedule"
                else:
                    is_up = False
                    ping_ms = 0.0
                    msg = "Push heartbeat timed out (no ping received)"

            prev_status = monitor.status
            is_retrying = False
            new_status = MonitorStatus.UP if is_up else MonitorStatus.DOWN

            # N-of-M failure alerting: decide DOWN only when N of the last M
            # checks failed. This tolerates occasional blips.
            if monitor.ndm_enabled:
                window = int(monitor.ndm_window or 5)
                threshold = int(monitor.ndm_threshold or 3)
                window = max(1, min(window, 30))
                threshold = max(1, min(threshold, window))

                rolling = self._ndm_window.setdefault(monitor.id, [])
                rolling.append(is_up)
                if len(rolling) > window:
                    rolling.pop(0)

                failures = rolling.count(False)
                # Once DOWN, require a clear majority to recover (threshold satisfied or fewer than N fail)
                if not is_up and prev_status == MonitorStatus.UP:
                    # flip only once enough failures accumulate in the window
                    if failures >= threshold:
                        monitor.current_retry = 0
                        new_status = MonitorStatus.DOWN
                    else:
                        is_retrying = True
                        monitor.current_retry += 1
                        new_status = MonitorStatus.PENDING
                elif is_up:
                    monitor.current_retry = 0
                    new_status = MonitorStatus.UP
            else:
                # Logic for max_retries before flipping to DOWN (consecutive)
                if not is_up and prev_status == MonitorStatus.UP:
                    max_retries = monitor.max_retries or 1
                    if monitor.current_retry < max_retries:
                        monitor.current_retry += 1
                        is_retrying = True
                        # Keep status as pending or up until retries exhausted
                        new_status = MonitorStatus.PENDING
                    else:
                        monitor.current_retry = 0
                        new_status = MonitorStatus.DOWN
                elif is_up:
                    monitor.current_retry = 0
                    new_status = MonitorStatus.UP

            # Record Heartbeat entry
            heartbeat = Heartbeat(
                monitor_id=monitor.id,
                status=new_status,
                msg=msg[:490] if msg else "",
                ping=ping_ms,
                timestamp=now
            )
            session.add(heartbeat)

            # Update Monitor record
            monitor.status = new_status
            monitor.last_ping_ms = ping_ms
            monitor.last_check_time = now

            # An alert-worthy transition: any change that involves a definitive
            # UP or DOWN state (PENDING retry heartbeats are silent, but the
            # flip to DOWN after retries and the recovery to UP both notify).
            status_changed = (
                prev_status != new_status
                and (
                    new_status in (MonitorStatus.UP, MonitorStatus.DOWN)
                    or prev_status in (MonitorStatus.UP, MonitorStatus.DOWN)
                )
            )
            if status_changed:
                monitor.last_status_change = now

            # Record downtime duration when the monitor recovers to UP
            if new_status == MonitorStatus.UP and prev_status in (MonitorStatus.DOWN, MonitorStatus.PENDING):
                last_down = await session.execute(
                    select(Heartbeat.id, Heartbeat.timestamp)
                    .where(
                        Heartbeat.monitor_id == monitor.id,
                        Heartbeat.status.in_([MonitorStatus.DOWN, MonitorStatus.PENDING]),
                    )
                    .order_by(Heartbeat.timestamp.desc())
                    .limit(1)
                )
                row = last_down.first()
                if row:
                    down_ts = row[1]
                    if down_ts is not None and down_ts.tzinfo is None:
                        down_ts = down_ts.replace(tzinfo=timezone.utc)
                    await session.execute(
                        update(Heartbeat)
                        .where(Heartbeat.id == row[0])
                        .values(duration=round((now - down_ts).total_seconds(), 2))
                    )

            await session.commit()

            # Clean old heartbeats if exceeding max
            try:
                hb_count = await session.scalar(
                    select(func.count(Heartbeat.id)).where(Heartbeat.monitor_id == monitor.id)
                )
                if hb_count and hb_count > settings.max_heartbeats_per_monitor:
                    subq = select(Heartbeat.id).where(Heartbeat.monitor_id == monitor.id).order_by(Heartbeat.timestamp.desc()).offset(settings.max_heartbeats_per_monitor)
                    old_ids = (await session.execute(subq)).scalars().all()
                    if old_ids:
                        await session.execute(delete(Heartbeat).where(Heartbeat.id.in_(old_ids)))
                        await session.commit()
            except Exception as e:
                logger.debug(f"Old heartbeat purge skipped: {e}")

            # Prepare real-time payload
            hb_data = {
                "id": heartbeat.id,
                "monitor_id": monitor.id,
                "status": new_status,
                "msg": msg,
                "ping": ping_ms,
                "timestamp": now.isoformat(),
                "cert_expiry_days": monitor.cert_expiry_days
            }

            # Broadcast to WebSockets
            await ws_manager.broadcast("heartbeat", hb_data)

            # Query default + per-monitor associated notifications (used by
            # status transitions, slow-threshold and SSL alerts below)
            notif_res = await session.execute(
                select(Notification).where(Notification.active == True)
            )
            all_notifications = notif_res.scalars().all()

            # Per-monitor associations
            assoc_res = await session.execute(
                select(MonitorNotification.notification_id).where(
                    MonitorNotification.monitor_id == monitor.id
                )
            )
            notif_ids = set(assoc_res.scalars().all())
            notifications = [
                n for n in all_notifications if n.is_default or n.id in notif_ids
            ]

            notif_lang = await get_default_language(session)

            # Suppress alerts during maintenance windows
            in_maint = await self._maintenance_active(monitor.id, now)

            # Trigger Notifications on transition (UP -> DOWN or DOWN -> UP).
            # A PENDING blip that never reached DOWN recovers to UP silently
            # (no unpaired "UP" notification). Only real DOWN events and
            # recovery from a real DOWN trigger alerts.
            transition_down = (new_status == MonitorStatus.DOWN and prev_status != MonitorStatus.DOWN)
            transition_up = (new_status == MonitorStatus.UP and prev_status == MonitorStatus.DOWN)
            if transition_down or transition_up:
                await ws_manager.broadcast("status_change", {
                    "monitor_id": monitor.id,
                    "monitor_name": monitor.name,
                    "old_status": prev_status,
                    "new_status": new_status,
                    "timestamp": now.isoformat()
                })

                if notifications and not in_maint:
                    for notif in notifications:
                        task = asyncio.create_task(
                            NotifierService.send_alert(
                                notification=notif,
                                monitor_name=monitor.name,
                                monitor_url=monitor.url,
                                is_up=transition_up,
                                status_msg=msg,
                                ping_ms=ping_ms,
                                lang=notif_lang
                            )
                        )
                        self._notif_tasks.add(task)
                        task.add_done_callback(self._notif_tasks.discard)

                # Slow threshold alerts (only when UP and not in maintenance)
                slow_threshold = monitor.slow_threshold_ms
                if slow_threshold and notifications and not in_maint and new_status == MonitorStatus.UP:
                    is_slow_now = (ping_ms or 0) > slow_threshold
                    was_slow = self._slow_state.get(monitor.id, False)
                    if is_slow_now and not was_slow:
                        for notif in notifications:
                            task = asyncio.create_task(
                                NotifierService.send_alert(
                                    notification=notif,
                                    monitor_name=monitor.name,
                                    monitor_url=monitor.url,
                                    is_up=True,
                                    status_msg=f"SLOW: response {ping_ms}ms > {slow_threshold}ms threshold",
                                    ping_ms=ping_ms,
                                    lang=notif_lang
                                )
                            )
                            self._notif_tasks.add(task)
                            task.add_done_callback(self._notif_tasks.discard)
                        self._slow_state[monitor.id] = True
                    elif not is_slow_now and was_slow:
                        # Recovered from slow
                        for notif in notifications:
                            task = asyncio.create_task(
                                NotifierService.send_alert(
                                    notification=notif,
                                    monitor_name=monitor.name,
                                    monitor_url=monitor.url,
                                    is_up=True,
                                    status_msg=f"Speed recovered: {ping_ms}ms below {slow_threshold}ms threshold",
                                    ping_ms=ping_ms,
                                    lang=notif_lang
                                )
                            )
                            self._notif_tasks.add(task)
                            task.add_done_callback(self._notif_tasks.discard)
                        self._slow_state[monitor.id] = False

            # SSL alerts (evaluated on every check, not only on status change):
            #   critical: certificate already expired (cert_expiry_days < 0)
            #   warning : certificate expiring within ssl_warn_days
            # Fired once per crossing; state resets when the cert is healthy again.
            ssl_warn_days = monitor.ssl_warn_days
            if ssl_warn_days and notifications and not in_maint and monitor.cert_expiry_days is not None:
                days_left = monitor.cert_expiry_days
                level = ssl_alert_level(days_left, ssl_warn_days)

                if level == "critical" and monitor.id not in self._ssl_critical:
                    for notif in notifications:
                        task = asyncio.create_task(
                            NotifierService.send_alert(
                                notification=notif,
                                monitor_name=monitor.name,
                                monitor_url=monitor.url,
                                is_up=False,
                                status_msg=f"SSL certificate EXPIRED {-days_left} day(s) ago",
                                ping_ms=ping_ms,
                                lang=notif_lang,
                                alert_title=tr(notif_lang, "ssl_expired_title")
                            )
                        )
                        self._notif_tasks.add(task)
                        task.add_done_callback(self._notif_tasks.discard)
                    self._ssl_critical.add(monitor.id)

                elif level == "warning" and monitor.id not in self._ssl_warned:
                    for notif in notifications:
                        task = asyncio.create_task(
                            NotifierService.send_alert(
                                notification=notif,
                                monitor_name=monitor.name,
                                monitor_url=monitor.url,
                                is_up=True,
                                status_msg=f"SSL certificate expires in {days_left} days",
                                ping_ms=ping_ms,
                                lang=notif_lang,
                                alert_title=tr(notif_lang, "ssl_expiring_title")
                            )
                        )
                        self._notif_tasks.add(task)
                        task.add_done_callback(self._notif_tasks.discard)
                    self._ssl_warned.add(monitor.id)

                elif level is None:
                    # Healthy again -> allow future alerts if it crosses again
                    self._ssl_warned.discard(monitor.id)
                    self._ssl_critical.discard(monitor.id)

            return {
                "success": is_up,
                "status": new_status,
                "ping": ping_ms,
                "msg": msg,
                "is_retrying": is_retrying,
                "cert_expiry_days": monitor.cert_expiry_days
            }

scheduler = MonitorScheduler()
