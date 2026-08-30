# 📚 Referencia de la API REST y WebSockets

> Base URL: `http://<host>:3001` · Autenticación: `Authorization: Bearer <jwt>`
> Documentación interactiva: `/docs` (Swagger UI) y `/redoc`.

## 1. Autenticación

### `GET /api/auth/setup-check` — Pública
Indica si es necesario ejecutar el asistente inicial.
```json
{ "need_setup": true, "app_version": "1.0.0" }
```

### `POST /api/auth/setup` — Pública (una sola vez)
Crea el administrador inicial. `400` si ya existe.
```json
// request
{ "username": "admin", "password": "Admin12345!" }
// response 200
{ "access_token": "eyJ...", "token_type": "bearer",
  "user": { "id": 1, "username": "admin", "is_active": true, "is_admin": true } }
```

### `POST /api/auth/login` — Pública
Idéntico contrato de respuesta con `access_token` + `user`.

### `GET /api/auth/me` — JWT
Devuelve el usuario autenticado actual.

## 2. Monitores

### `GET /api/monitors` — JWT
Lista ordenada por `id`. Cada monitor incluye `uptime_24h`, `uptime_30d` y los
últimos 50 `recent_heartbeats`.

### `POST /api/monitors` — JWT
Crea monitor, lo agenda y ejecuta el **primer chequeo inmediato**.
```json
// mínima (HTTP)
{ "name": "Web Principal", "type": "http", "url": "https://example.com",
  "interval": 60, "accepted_statuscodes": "200-299", "timeout": 30 }
// push
{ "name": "Backup Cron", "type": "push", "interval": 120 }
// dns / port / ping / keyword  →  campos específicos (ver docs/checks.md)
```

### `GET /api/monitors/{id}` — JWT
Detalle de un monitor (`recent_heartbeats`, `cert_expiry_days`, ...).

### `PUT /api/monitors/{id}` — JWT
Actualiza configuración (PATCH-like: solo campos enviados) y re-planifica.

### `DELETE /api/monitors/{id}` — JWT
Elimina el monitor y sus heartbeats (cascade) y cancela su tarea.

### `POST /api/monitors/{id}/pause` · `/resume` — JWT
Pausa (detiene tarea, status `3=PAUSED`) / reanuda (agenda + chequeo inmediato).

### `POST /api/monitors/{id}/check` — JWT
Chequeo manual inmediato. Devuelve `{ "success": true, "result": {...} }`.

### `POST /api/monitors/{id}/clear-heartbeats` — JWT
Borra todo el historial de heartbeats del monitor.

### `GET|POST /api/push/{push_token}` — Pública
Registra un heartbeat de un monitor tipo push.
```
/api/push/<token>?status=up&msg=BackupOK&ping=12.5
```
- `status`: `up` (por defecto) o `down`
- `msg`: mensaje (máx. 490 chars)
- `ping`: ms de respuesta (por defecto `1.0`)
Respuesta: `{"ok": true, "msg": "Heartbeat recorded"}`

## 3. Heartbeats

### `GET /api/heartbeats/{monitor_id}?limit=60` — JWT
Últimos heartbeats (1–1000, por defecto 60), orden descendente por timestamp.

### `GET /api/heartbeats/{monitor_id}/stats` — JWT
Estadísticas de disponibilidad:
```json
{ "monitor_id": 1, "uptime_24h": 99.9, "uptime_30d": 99.3,
  "avg_ping_24h": 24.8, "heartbeats_count": 351,
  "cert_expiry_days": 85, "heartbeats": [ ... últimos 60 ... ] }
```

## 4. Notificaciones

### `GET /api/notifications` · `POST /api/notifications` · `PUT /{id}` · `DELETE /{id}` — JWT
CRUD de canales. Body de creación:
```json
{ "name": "Discord Alerts", "type": "discord",
  "config": "{\"webhook_url\":\"https://...\"}",
  "is_default": true, "active": true }
```
`config` es una **string JSON**. Claves por tipo en `docs/notifications.md`.

### `POST /api/notifications/test` — JWT
Prueba un canal existente (`{ "id": 3 }`) o parámetros temporales
(`{ "type": "telegram", "config": "{\"bot_token\":\"...\",\"chat_id\":\"...\"}" }`).

### `GET /api/notifications/telegram/get-updates?bot_token=<TOKEN>` — JWT
Auto-detecta IDs de chat desde los updates del bot.
```json
{ "success": true, "chats": [ { "id": "-100123456789", "name": "Mi Grupo", "type": "supergroup" } ] }
```

## 5. Páginas de Estado e Incidentes

### `GET|POST /api/status-pages` · `GET|PUT|DELETE /api/status-pages/{id}` — JWT
CRUD. Campos: `slug`, `title`, `description`, `icon`, `theme` (`dark|light|auto`),
`published`, `custom_css`, `show_tags`, `show_certificate`,
`monitors_json` (JSON array de IDs).

### `GET /api/status-pages/public/{slug}` — Pública
Datos para la página pública:
```json
{ "page": { "slug": "demo", "title": "Demo Status", ... },
  "monitors": [ { "id": 1, "name": "Web", "type": "http", "status": 1,
                  "uptime_24h": 100.0, "uptime_30d": 95.5,
                  "last_ping_ms": 24.8, "cert_expiry_days": 85,
                  "heartbeats": [ ... últimos 40 ... ] } ],
  "incidents": [ { "id": 1, "title": "...", "style": "warning", ... } ],
  "all_up": true }
```

### `GET|POST /api/incidents` · `PUT|DELETE /api/incidents/{id}` — JWT
CRUD. Body: `{ "title", "content", "style": "info|warning|danger|primary",
"pin": true, "status_page_id": null }`. Filtro por `?status_page_id=`.

## 6. Settings y Backup

### `GET /api/settings` — JWT
```json
{ "app_name": "Uptime Aurora", "app_version": "1.0.0",
  "custom_settings": { "clave": "valor" },
  "user": { "id": 1, "username": "admin", "is_admin": true } }
```

### `POST /api/settings` — JWT
Guarda pares clave/valor arbitrarios.

### `GET /api/backup/export` — JWT
Devuelve un `application/json` descargable (`Content-Disposition: attachment`)
con `monitors`, `notifications`, `status_pages`, `incidents`.

### `POST /api/backup/import` — JWT
Multipart `file=...` con el JSON de backup. Recrea monitores y re-agenda los
activos; re-importa notificaciones, status pages e incidentes (no duplica slugs).

## 7. WebSockets — `GET /api/ws`

Mensajes del servidor (JSON `{ "event", "data" }`):

| event | data (resumen) | disparado cuando |
|---|---|---|
| `connected` | `{ status: "ready" }` | handshake inicial |
| `pong` | — | tras enviarle `{"event":"ping"}` |
| `heartbeat` | `{ id, monitor_id, status, msg, ping, timestamp, cert_expiry_days }` | cada chequeo |
| `status_change` | `{ monitor_id, monitor_name, old_status, new_status, timestamp }` | transición UP↔DOWN |
| `monitor_created/updated/deleted/paused/resumed` | `{ monitor_id, ... }` | acciones CRUD |

## 8. Códigos de Estado de Monitor

| valor | estado |
|---|---|
| 0 | DOWN |
| 1 | UP |
| 2 | PENDING (reintentando, no notifica) |
| 3 | PAUSED |