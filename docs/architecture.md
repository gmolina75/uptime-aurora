# 🏗️ Arquitectura Interna de Uptime Aurora

> Nivel: profundo. Documenta el flujo de datos, el modelo de concurrencia, el
> ciclo de vida del servidor y los contratos entre los distintos módulos.

## 1. Vista de Componentes

```
                        +------------------------------------------+
                        |   SPA (app/templates/index.html)          |
                        |   + Tailwind CSS + Chart.js + app.js      |
                        +-------------------+----------------------+
                                            |
                              REST /api/*  |  WS /api/ws
                                            v
+----------------------------------------------------------------------------------+
|                              STARLETTE / FASTAPI                                  |
|                                                                                  |
|   +---------------------+   +----------------------+   +---------------------+   |
|   |  app/core/security  |   |  app/api/* routers   |   |  app/core/ws_manager|   |
|   |  (JWT + Bcrypt)     |   |  (monitors, ...)     |   |  (broadcast live)   |   |
|   +---------------------+   +----------------------+   +---------------------+   |
|                                                                                  |
|   +----------------------------------------------------------------------------+ |
|   |                  app/services/scheduler (MonitorScheduler)                 | |
|   |                                                                            | |
|   |   por monitor activo → asyncio.Task → loop:                                | |
|   |     1. lee Monitor de la BD                                                | |
|   |     2. ejecuta CheckerService.<tipo>()                                     | |
|   |     3. persiste Heartbeat + actualiza Monitor                              | |
|   |     4. broadcast WS (heartbeat / status_change)                            | |
|   |     5. si hubo transición → NotifierService.send_alert() por canal         | |
|   |     6. duerme `interval` (o `retry_interval` en reintentos)               | |
|   +----------------------------------------------------------------------------+ |
+----------------------------------------------------------------------------------+
            |                                          |
            v                                          v
+--------------------------------+     +-----------------------------------+
|  SQLAlchemy Async (aiosqlite)  |     |  aiohttp / aiosmtplib / dns...   |
|  SQLite WAL  (data/*.db)       |     |  (Discord, Telegram, Slack, SMTP) |
+--------------------------------+     +-----------------------------------+
```

## 2. Concurrencia

El stack es **100 % asíncrono** sobre `asyncio`:

- **FastAPI/uvicorn** atiende HTTP y WebSockets en el event loop.
- **SQLAlchemy Async + aiosqlite** ejecuta la DB en un *thread pool* de aio
  sqlite, sin bloquear el loop.
- **Scheduler**: cada monitor activo tiene su propia `asyncio.Task`
  (`_monitor_loop`). Los checks de E/S (`check_http`, `check_dns`,
  `get_ssl_expiry_days`) se ejecutan con `asyncio.to_thread` o clientes async
  (`aiohttp`), de modo que cientos de monitores se sondean de forma concurrente
  sin hilos por monitor.
- El **CPU-bound** del hashing Bcrypt/verificación JWT se hace en llamadas
  bloqueantes cortas; para cargas altas se puede migrar a `run_in_executor`.

## 3. Ciclo de Vida del Servidor (lifespan)

1. `run.py` → `uvicorn app.main:app`.
2. **Startup** (`lifespan` en `app/main.py`):
   - `init_db()`: crea tablas, activa `PRAGMA foreign_keys=ON` y `journal_mode=WAL`.
   - `scheduler.start()`: carga monitores `active=True` y crea una tarea por monitor.
3. **Requests**: routers `/api/*` (autenticados salvo públicos), páginas
   `/status/{slug}` y la SPA `/`.
4. **Shutdown**: `scheduler.stop()` cancela todas las tareas de monitor
   y espera una parada limpia.

## 4. Flujo de una Comprobación

Dentro de `_execute_check(monitor_id)` (`app/services/scheduler.py`):

1. Carga el `Monitor` desde la BD; si falta o está inactivo, aborta.
2. Según `monitor.type` despacha al checker adecuado:
   - `http` / `keyword` → `CheckerService.check_http(...)`
   - `port` → `check_port(...)`
   - `ping` → `check_ping(...)`
   - `dns` → `check_dns(...)`
   - `push` → evaluación del *heartbeat window* (último ping recibido ←)
3. Aplica la **lógica de reintentos** (`max_retries`):
   - Fallo con estado previo UP y `current_retry < max_retries` →
     `current_retry++`, estado intermedio `PENDING` (no notifica).
   - Fallo con reintentos agotados → `DOWN` (notifica solo si hay transición).
   - Éxito → `current_retry=0`, `UP`.
4. Inserta `Heartbeat` y actualiza `Monitor` (`status`, `last_ping_ms`,
   `last_check_time`, `last_status_change`, `cert_expiry_days`).
5. Purgado de históricos: si se supera `max_heartbeats_per_monitor`
   (1000), elimina los más antiguos.
6. `ws_manager.broadcast("heartbeat", hb_data)` — siempre.
7. Si hubo **transición de estado** (`UP→DOWN` o `DOWN→UP`):
   - broadcast `status_change`.
   - envía `NotifierService.send_alert(...)` en *fire-and-forget* un
     `asyncio.create_task` por canal activo.

## 5. Notificaciones

`app/services/notifier.py` normaliza el envío:

- `send_alert(...)` lee `config` (JSON), calcula `time_str`, `state_title`,
  `state_color` y despacha por `notification.type`.
- Cada proveedor es una función `async` que devuelve
  `{"success": bool, "message": str}`.
- `test_notification(...)` usa un monitor ficticio `test.html`.
  `✓` para probar canales sin tocar monitores reales.

## 6. WebSockets y Tiempo Real

`app/core/ws_manager.py` mantiene un `Set[WebSocket]`.

- **`/api/ws`**: al conectarse envía `{"event":"connected",...}`, responde
  `pong` a `{"event":"ping"}`, y recibe *broadcasts*.
- **Eventos emitidos**: `connected | pong | heartbeat | status_change |
  monitor_created | monitor_updated | monitor_deleted | monitor_paused |
  monitor_resumed`.
- El cliente (`app/static/js/app.js`) reconduce estos eventos a la UI
  (barras de heartbeats, badges, toasts) sin recargar.

## 7. Seguridad

- **Passwords**: Bcrypt (`verify_password`, `get_password_hash`) con truncado
  a 72 bytes (límite de Bcrypt).
- **JWT**: HS256 firmado con `SECRET_KEY`. Payload: `sub` (username) y
  `user_id`, vigencia `access_token_expire_minutes` (7 días por defecto).
- **Dependencia `get_current_user`**: valida el token Bearer y carga el
  usuario. `get_optional_user`: para rutas mixtas.
- **Endpoints públicos**: `/api/auth/setup-check`, `/api/auth/setup`,
  `/api/auth/login`, `/api/push/{push_token}`, `/api/status-pages/public/{slug}`.
- **Push**: protegido por token único de 32 hex (`push_token`), sin auth.

## 8. Persistencia y Backups

- DB única SQLite en `DATA_DIR/uptime_aurora.db`, modo **WAL**.
- `app/api/settings.py` exporta la configuración completa (monitores,
  notificaciones, status pages, incidentes) en JSON y la restaura.
- El backup **no** incluye heartbeats ni usuarios (solo configuración).