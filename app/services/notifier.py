import json
import logging
import ssl as ssl_module
from datetime import datetime, timezone
from typing import Dict, Any, Optional
import aiohttp
import aiosmtplib
import aiomqtt
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

from app.models.notification import Notification, NotificationType
from app.i18n import tr, DEFAULT_LANGUAGE

logger = logging.getLogger("uptime_aurora.notifier")


class NotifierService:

    @staticmethod
    async def test_notification(notification: Notification, lang: str = DEFAULT_LANGUAGE) -> Dict[str, Any]:
        """Send a test notification to verify settings."""
        dummy_monitor = {
            "name": "Test Service",
            "url": "https://example.com",
            "type": "http"
        }
        return await NotifierService.send_alert(
            notification=notification,
            monitor_name=dummy_monitor["name"],
            monitor_url=dummy_monitor["url"],
            is_up=True,
            status_msg=tr(lang, "test_msg"),
            ping_ms=42.5,
            is_test=True,
            lang=lang
        )

    @staticmethod
    async def send_alert(
        notification: Notification,
        monitor_name: str,
        monitor_url: Optional[str],
        is_up: bool,
        status_msg: str,
        ping_ms: Optional[float] = None,
        is_test: bool = False,
        lang: str = DEFAULT_LANGUAGE,
        alert_title: Optional[str] = None
    ) -> Dict[str, Any]:
        """Dispatch an alert message based on the notification type."""
        if not notification.active and not is_test:
            return {"success": False, "message": "Notification is disabled"}

        try:
            config = json.loads(notification.config) if isinstance(notification.config, str) else notification.config
        except Exception as e:
            return {"success": False, "message": f"Invalid config JSON: {str(e)}"}

        ntype = notification.type.lower()
        now_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
        if is_test:
            state_title = tr(lang, "test_title")
        elif alert_title:
            state_title = alert_title
        elif is_up:
            state_title = tr(lang, "service_up_title")
        else:
            state_title = tr(lang, "service_down_title")
        state_color = 0x28a745 if (is_up or is_test) else 0xdc3545

        if ntype == NotificationType.DISCORD:
            return await NotifierService._send_discord(config, state_title, monitor_name, monitor_url, is_up, status_msg, ping_ms, now_str, state_color, lang)
        elif ntype == NotificationType.SLACK:
            return await NotifierService._send_slack(config, state_title, monitor_name, monitor_url, is_up, status_msg, ping_ms, now_str, lang)
        elif ntype == NotificationType.TELEGRAM:
            return await NotifierService._send_telegram(config, state_title, monitor_name, monitor_url, is_up, status_msg, ping_ms, now_str, lang)
        elif ntype == NotificationType.WEBHOOK:
            return await NotifierService._send_webhook(config, state_title, monitor_name, monitor_url, is_up, status_msg, ping_ms, now_str, lang)
        elif ntype == NotificationType.SMTP:
            return await NotifierService._send_smtp(config, state_title, monitor_name, monitor_url, is_up, status_msg, ping_ms, now_str, lang)
        elif ntype == NotificationType.MQTT:
            return await NotifierService._send_mqtt(config, state_title, monitor_name, monitor_url, is_up, status_msg, ping_ms, now_str, lang)
        else:
            return {"success": False, "message": f"Unsupported notification type: {ntype}"}

    @staticmethod
    async def _send_discord(config: dict, title: str, name: str, url: Optional[str], is_up: bool, msg: str, ping: Optional[float], time_str: str, color: int, lang: str = DEFAULT_LANGUAGE):
        webhook_url = config.get("webhook_url")
        if not webhook_url:
            return {"success": False, "message": "Discord webhook URL missing"}

        fields = [
            {"name": tr(lang, "service"), "value": name, "inline": True},
            {"name": tr(lang, "status"), "value": tr(lang, "up") if is_up else tr(lang, "down"), "inline": True},
            {"name": tr(lang, "time"), "value": time_str, "inline": False},
            {"name": tr(lang, "details"), "value": msg or tr(lang, "none"), "inline": False},
        ]
        if url:
            fields.insert(1, {"name": tr(lang, "target"), "value": url, "inline": True})
        if ping is not None:
            fields.append({"name": tr(lang, "response_time"), "value": f"{ping} ms", "inline": True})

        payload = {
            "username": "Uptime Aurora",
            "avatar_url": "https://raw.githubusercontent.com/louislam/uptime-kuma/master/public/icon.png",
            "embeds": [{
                "title": f"[{title}] {name}",
                "color": color,
                "fields": fields,
                "footer": {"text": tr(lang, "footer")}
            }]
        }

        try:
            async with aiohttp.ClientSession() as session:
                async with session.post(webhook_url, json=payload, timeout=aiohttp.ClientTimeout(total=10)) as resp:
                    if resp.status in (200, 204):
                        return {"success": True, "message": "Discord notification sent"}
                    body = await resp.text()
                    return {"success": False, "message": f"Discord error {resp.status}: {body}"}
        except Exception as e:
            return {"success": False, "message": f"Discord Connection Error: {str(e)}"}

    @staticmethod
    async def _send_slack(config: dict, title: str, name: str, url: Optional[str], is_up: bool, msg: str, ping: Optional[float], time_str: str, lang: str = DEFAULT_LANGUAGE):
        webhook_url = config.get("webhook_url")
        if not webhook_url:
            return {"success": False, "message": "Slack webhook URL missing"}

        color = "#28a745" if is_up else "#dc3545"
        payload = {
            "text": f"*{title}: {name}*",
            "attachments": [{
                "color": color,
                "fields": [
                    {"title": tr(lang, "service"), "value": name, "short": True},
                    {"title": tr(lang, "target"), "value": url or tr(lang, "none"), "short": True},
                    {"title": tr(lang, "status"), "value": tr(lang, "up") if is_up else tr(lang, "down"), "short": True},
                    {"title": tr(lang, "response_time"), "value": f"{ping} ms" if ping is not None else tr(lang, "none"), "short": True},
                    {"title": tr(lang, "details"), "value": msg or tr(lang, "none"), "short": False},
                    {"title": tr(lang, "time"), "value": time_str, "short": False}
                ]
            }]
        }

        try:
            async with aiohttp.ClientSession() as session:
                async with session.post(webhook_url, json=payload, timeout=aiohttp.ClientTimeout(total=10)) as resp:
                    if resp.status == 200:
                        return {"success": True, "message": "Slack notification sent"}
                    body = await resp.text()
                    return {"success": False, "message": f"Slack error {resp.status}: {body}"}
        except Exception as e:
            return {"success": False, "message": f"Slack Connection Error: {str(e)}"}

    @staticmethod
    async def get_telegram_updates(bot_token: str) -> Dict[str, Any]:
        """Fetch recent chat IDs from Telegram bot updates."""
        if not bot_token:
            return {"success": False, "message": "Bot token is required", "chats": []}

        api_url = f"https://api.telegram.org/bot{bot_token}/getUpdates"
        try:
            async with aiohttp.ClientSession() as session:
                async with session.get(api_url, timeout=aiohttp.ClientTimeout(total=10)) as resp:
                    data = await resp.json()
                    if not data.get("ok"):
                        return {"success": False, "message": data.get("description", "Error fetching Telegram updates"), "chats": []}

                    chats_found = {}
                    for update in data.get("result", []):
                        chat = None
                        if "message" in update and "chat" in update["message"]:
                            chat = update["message"]["chat"]
                        elif "channel_post" in update and "chat" in update["channel_post"]:
                            chat = update["channel_post"]["chat"]
                        elif "my_chat_member" in update and "chat" in update["my_chat_member"]:
                            chat = update["my_chat_member"]["chat"]

                        if chat and "id" in chat:
                            cid = str(chat["id"])
                            cname = chat.get("title") or chat.get("username") or f"{chat.get('first_name', '')} {chat.get('last_name', '')}".strip() or "Private Chat"
                            ctype = chat.get("type", "chat")
                            chats_found[cid] = {"id": cid, "name": cname, "type": ctype}

                    return {
                        "success": True,
                        "chats": list(chats_found.values())
                    }
        except Exception as e:
            return {"success": False, "message": f"Connection error: {str(e)}", "chats": []}

    @staticmethod
    async def _send_telegram(config: dict, title: str, name: str, url: Optional[str], is_up: bool, msg: str, ping: Optional[float], time_str: str, lang: str = DEFAULT_LANGUAGE):
        bot_token = config.get("bot_token")
        chat_id = config.get("chat_id")
        thread_id = config.get("message_thread_id") or config.get("thread_id")
        if not bot_token or not chat_id:
            return {"success": False, "message": "Telegram Bot Token and Chat ID required"}

        emoji = "🟢" if is_up else "🔴"
        text = (
            f"<b>{emoji} {title}</b>\n\n"
            f"<b>{tr(lang, 'service')}:</b> {name}\n"
            f"<b>{tr(lang, 'target')}:</b> {url or tr(lang, 'none')}\n"
            f"<b>{tr(lang, 'status')}:</b> {tr(lang, 'up') if is_up else tr(lang, 'down')}\n"
            f"<b>{tr(lang, 'response_time')}:</b> {ping or tr(lang, 'none')} ms\n"
            f"<b>{tr(lang, 'details')}:</b> <code>{msg}</code>\n"
            f"<b>{tr(lang, 'time')}:</b> {time_str}"
        )

        api_url = f"https://api.telegram.org/bot{bot_token}/sendMessage"
        payload = {
            "chat_id": chat_id,
            "text": text,
            "parse_mode": "HTML"
        }
        if thread_id:
            try:
                payload["message_thread_id"] = int(thread_id)
            except ValueError:
                pass

        try:
            async with aiohttp.ClientSession() as session:
                async with session.post(api_url, json=payload, timeout=aiohttp.ClientTimeout(total=10)) as resp:
                    try:
                        data = await resp.json()
                    except Exception:
                        return {"success": False, "message": f"Unexpected Telegram API response (HTTP {resp.status})"}
                    if data.get("ok"):
                        return {"success": True, "message": "Telegram notification sent"}
                    return {"success": False, "message": f"Telegram API error: {data.get('description')}"}
        except Exception as e:
            return {"success": False, "message": f"Telegram Connection Error: {str(e)}"}

    @staticmethod
    async def _send_webhook(config: dict, title: str, name: str, url: Optional[str], is_up: bool, msg: str, ping: Optional[float], time_str: str, lang: str = DEFAULT_LANGUAGE):
        post_url = config.get("url") or config.get("webhook_url")
        if not post_url:
            return {"success": False, "message": "Webhook URL missing"}

        payload = {
            "title": title,
            "monitor": {
                "name": name,
                "url": url,
            },
            "status": "up" if is_up else "down",
            "is_up": is_up,
            "message": msg,
            "ping": ping,
            "timestamp": time_str
        }

        try:
            async with aiohttp.ClientSession() as session:
                async with session.post(post_url, json=payload, timeout=aiohttp.ClientTimeout(total=10)) as resp:
                    if resp.status in (200, 201, 202, 204):
                        return {"success": True, "message": f"Webhook response: {resp.status}"}
                    return {"success": False, "message": f"Webhook status code: {resp.status}"}
        except Exception as e:
            return {"success": False, "message": f"Webhook Connection Error: {str(e)}"}

    @staticmethod
    async def _send_smtp(config: dict, title: str, name: str, url: Optional[str], is_up: bool, msg: str, ping: Optional[float], time_str: str, lang: str = DEFAULT_LANGUAGE):
        hostname = config.get("hostname")
        port = int(config.get("port", 587))
        username = config.get("username")
        password = config.get("password")
        from_email = config.get("from_email", username)
        to_email_raw = config.get("to_email", "")
        security = config.get("security", "starttls")  # starttls, ssl, none
        auth_method = config.get("auth_method", "plain")  # plain, xoauth2

        # Parse comma-separated recipients
        to_emails = [e.strip() for e in to_email_raw.split(",") if e.strip()]
        if not hostname or not to_emails:
            return {"success": False, "message": "SMTP hostname and at least one recipient (to_email) required"}

        state_phrase = tr(lang, "is_up") if is_up else tr(lang, "is_down")
        subject = f"[{title}] {name} {state_phrase}"
        color = "#10b981" if is_up else "#ef4444"

        html_body = f"""
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
            <div style="background-color: {color}; color: white; padding: 18px 24px; font-size: 20px; font-weight: bold;">
                {title}: {name}
            </div>
            <div style="padding: 24px; background: #ffffff; color: #374151;">
                <p style="font-size: 16px; margin-top: 0;"><b>{tr(lang, 'service')}:</b> {name}</p>
                <p style="font-size: 14px;"><b>{tr(lang, 'target')}:</b> {url or tr(lang, 'none')}</p>
                <p style="font-size: 14px;"><b>{tr(lang, 'status')}:</b> <span style="color: {color}; font-weight: bold;">{tr(lang, 'up') if is_up else tr(lang, 'down')}</span></p>
                <p style="font-size: 14px;"><b>{tr(lang, 'response_time')}:</b> {ping or tr(lang, 'none')} ms</p>
                <p style="font-size: 14px;"><b>{tr(lang, 'details')}:</b> {msg or tr(lang, 'none')}</p>
                <p style="font-size: 12px; color: #6b7280; margin-bottom: 0; margin-top: 20px;">{tr(lang, 'time')}: {time_str}</p>
            </div>
            <div style="background: #f9fafb; padding: 12px 24px; text-align: center; font-size: 12px; color: #9ca3af;">
                {tr(lang, 'app_footer')}
            </div>
        </div>
        """

        message = MIMEMultipart("alternative")
        message["Subject"] = subject
        message["From"] = from_email
        message["To"] = ", ".join(to_emails)
        message.attach(MIMEText(html_body, "html"))

        # Determine TLS settings based on security mode
        if security == "ssl":
            # SSL/TLS from start (implicit TLS, port 465)
            use_tls = True
            start_tls = False
        elif security == "starttls":
            # STARTTLS (explicit TLS, port 587)
            use_tls = False
            start_tls = True
        else:  # none
            use_tls = False
            start_tls = False

        try:
            await aiosmtplib.send(
                message,
                hostname=hostname,
                port=port,
                username=username if username else None,
                password=password if password else None,
                start_tls=start_tls,
                use_tls=use_tls,
            )
            return {"success": True, "message": f"Email sent successfully to {len(to_emails)} recipient(s)"}
        except Exception as e:
            return {"success": False, "message": f"SMTP Error: {str(e)}"}

    @staticmethod
    async def _send_mqtt(config: dict, title: str, name: str, url: Optional[str], is_up: bool, msg: str, ping: Optional[float], time_str: str, lang: str = DEFAULT_LANGUAGE):
        host = config.get("host") or config.get("hostname")
        port = int(config.get("port", 1883) or 1883)
        topic = config.get("topic")
        if not host or not topic:
            return {"success": False, "message": "MQTT broker host and topic required"}

        username = config.get("username")
        password = config.get("password")
        qos = int(config.get("qos", 0) or 0)
        qos = max(0, min(2, qos))
        client_id = config.get("client_id") or "uptime-aurora"
        use_tls = bool(config.get("tls", False))

        payload = {
            "type": "alert",
            "event": "test" if msg and "[TEST]" in msg or "[PRUEBA]" in msg else ("up" if is_up else "down"),
            "title": title,
            "monitor": {
                "name": name,
                "url": url,
            },
            "status": "up" if is_up else "down",
            "is_up": is_up,
            "message": msg,
            "ping_ms": ping,
            "timestamp": time_str,
            "source": "uptime-aurora"
        }

        tls_context = None
        if use_tls:
            try:
                tls_context = ssl_module.create_default_context()
            except Exception as e:
                return {"success": False, "message": f"MQTT TLS setup error: {str(e)}"}

        try:
            async with aiomqtt.Client(
                hostname=host,
                port=port,
                username=username or None,
                password=password or None,
                identifier=client_id,
                tls_context=tls_context,
            ) as client:
                await client.publish(topic, payload=json.dumps(payload), qos=qos)
            return {"success": True, "message": f"MQTT message published to {topic}"}
        except Exception as e:
            return {"success": False, "message": f"MQTT Error: {str(e)}"}