# 📢 Canales de Notificación — Configuración y Payloads

> Campo `config` de una notificación es una **string JSON** con las claves de
> cada proveedor. Los envíos ocurren en transiciones UP↔DOWN; puedes probarlos
> con el botón **Test** o `POST /api/notifications/test`.

Todos los envíos incluyen un monitor ficticio en la prueba:
`name="Test Service"`, `url="https://example.com"`, `ping=42.5ms`.

## 1. Discord (`type: discord`)

```json
// config
{ "webhook_url": "https://discord.com/api/webhooks/ID/TOKEN" }
```

Payload: `username: "Uptime Aurora"`, `avatar_url` de Uptime Kuma, un embed con
`color` (verde `0x28a745` / rojo `0xdc3545`), campos Service, URL/Target, Status,
Time, Details y Response Time. Éxito con HTTP `200|204`.

## 2. Slack (`type: slack`)

```json
{ "webhook_url": "https://hooks.slack.com/services/T/B/X" }
```

Mensaje `*<TITLE>: <name>*` más un attachment con `color` (`#28a745`/`#dc3545`)
y campos Service, Target, Status, Response Time, Message y Timestamp.
Éxito con HTTP `200`.

## 3. Telegram (`type: telegram`)

```json
{
  "bot_token": "123456789:AA...",
  "chat_id": "-100123456789",
  "message_thread_id": 123
}
```

- `chat_id`: ID numérico (ej. `-100...` supergrupos, `987654321` privado) o
  `@canal`.
- `message_thread_id` *(opcional)*: topic de foro / hilo de supergrupo.
- Mensaje con `parse_mode=HTML`: `🟢/🔴`, Service, Target, Status, Response
  Time, Details (`<code>`) y Time.

### Auto-detect de Chat ID
`GET /api/notifications/telegram/get-updates?bot_token=...` consulta
`getUpdates` y devuelve `{ success, chats: [{id, name, type}] }` deduplicados.
En la UI, el botón **Auto-detect Chat ID** hace esto y rellena el campo.

### Nota `getUpdates`
Solo devuelve updates recientes: **escribe `/start` al bot** (o envía un
mensaje desde el chat) antes de invocar el auto-detect.

## 4. Webhook Genérico (`type: webhook`)

```json
{ "url": "https://mi-sistema.example/webhook", "webhook_url": "..." }
```

`url` (o `webhook_url` como alias). Payload JSON:

```json
{
  "title": "SERVICE DOWN 🔴",
  "monitor": { "name": "...", "url": "..." },
  "status": "up|down",
  "is_up": true,
  "message": "...",
  "ping": 24.8,
  "timestamp": "2026-08-27 10:15:30 UTC"
}
```
Éxito con HTTP `200|201|202|204`.

## 5. Email SMTP (`type: smtp`)

```json
{
  "hostname": "smtp.gmail.com",
  "port": 587,
  "username": "alerts@example.com",
  "password": "...",
  "from_email": "alerts@example.com",
  "to_email": "admin@example.com",
  "tls": true
}
```

- `port 587` → `startTLS`. `port 465` → TLS implícito (`use_tls`). `tls:false`
  desactiva `start_tls` en 587.
- Asunto: `[SERVICE DOWN 🔴] <name> is DOWN`.
- Cuerpo HTML con plantilla profesional (header de color, campos, footer).

## 6. Modelo de envío (`notifier.py`)

| etapa | detalle |
|---|---|
| `send_alert` | deserializa config; calcula `now_str` (ISO UTC), `state_title` (`TEST NOTIFICATION` / `SERVICE UP 🟢` / `SERVICE DOWN 🔴`), `state_color` |
| despacho | `type` → `_send_discord/_send_slack/_send_telegram/_send_webhook/_send_smtp` |
| resultado | `{"success": bool, "message": str}` |
| fire-and-forget | el scheduler lanza cada envío en `asyncio.create_task` con timeout 10 s por proveedor |

`test_notification` pasa `is_test=True`, por lo que se envía aunque
`notification.active=False`.