# 🛠️ Guía de Desarrollo

## Entorno

```bash
python -m venv venv && source venv/bin/activate   # Windows: .\venv\Scripts\Activate.ps1
python -m pip install -r requirements-dev.txt
```

Sin variables de entorno, la app usa `./data` y `PORT=3001`.

## Estructura

```
uptime-aurora/
├── run.py                     # lanzador uvicorn (UTF-8 seguro en Windows)
├── requirements.txt
├── .env.example               # plantilla de configuración
├── Dockerfile / docker-compose.yml
├── data/                      # BD SQLite (gitignored)
│
├── app/
│   ├── main.py                # FastAPI + lifespan + rutas de páginas
│   ├── config.py              # Settings (env, DATA_DIR, BD)
│   ├── database.py            # motor async, sesiones, init_db (WAL+FK)
│   │
│   ├── models/                # SQLAlchemy models (ver docs/data-model.md)
│   │   ├── user.py, monitor.py, heartbeat.py,
│   │   ├── notification.py, status_page.py, incident.py, setting.py
│   │
│   ├── schemas/               # Pydantic V2 (CRUD + respuestas)
│   │   ├── auth.py, monitor.py, heartbeat.py,
│   │   ├── notification.py, status_page.py, incident.py
│   │
│   ├── api/                   # routers (ver docs/api-reference.md)
│   │   ├── auth.py, monitors.py, heartbeats.py, notifications.py,
│   │   ├── status_pages.py, incidents.py, settings.py, ws.py
│   │
│   ├── core/
│   │   ├── security.py        # Bcrypt + JWT HS256
│   │   ├── dependencies.py    # get_current_user / get_optional_user
│   │   └── ws_manager.py      # broadcast a clientes WebSocket
│   │
│   ├── services/
│   │   ├── checker.py         # HTTP/SSL, TCP, Ping, DNS
│   │   ├── scheduler.py       # tareas por monitor + reintentos + notifica
│   │   └── notifier.py        # Discord, Slack, Telegram, Webhook, SMTP
│   │
│   ├── templates/             # index.html (SPA) y status_page.html (pública)
│   └── static/                # css/, js/app.js (SPA), favicon
│
└── tests/                     # pytest (BD aislada en temp, ver conftest.py)
```

## Correr las pruebas

```bash
python -m pytest -v
```

- `tests/conftest.py` fuerza `DATA_DIR` a un directorio temporal **antes** de
  importar `app`, de modo que la suite **nunca toca** `data/`.
- Expone el fixture `admin_headers` (usuario `testadmin` + JWT) para tests de
  API autenticados.
- Ejemplos: `test_checker·parse_status_codes/check_port/check_dns`,
  `test_auth·hashing/jwt/api flow`, `test_monitors_api·CRUD+push`,
  `test_notifier·webhook/telegram`, `test_status_pages`, `test_backup`.

## Cómo añadir un nuevo tipo de monitor

1. **Modelo** (`app/models/monitor.py`): añadir constantes y columnas (si hacen
   falta). Migración: el esquema se gestiona con Alembic (`migrations/`). Añade y revisa una migración para los cambios de esquema; no borres la base existente para actualizarla.
2. **Checker** (`app/services/checker.py`): método estático `async check_xxx`
   devolviendo la tupla esperada.
3. **Scheduler** (`app/services/scheduler.py`): rama nueva en `_execute_check`
   despachando al checker.
4. **Schemas** (`app/schemas/monitor.py`): campos de validación.
5. **Frontend** (`app/static/js/app.js`): opción en el modal de monitores.
6. Test en `tests/`.

## Cómo añadir un canal de notificación

1. Constante en `app/models/notification.py` (`NotificationType.X`).
2. Método `_send_<canal>` en `app/services/notifier.py` (devuelve
   `{success, message}`) y rama en `send_alert`.
3. Opción en el `<select>` + grupo de campos en `openAddNotificationForm()` y
   parseo en `handleSaveNotification()` de `app.js`.
4. Documentación en `docs/notifications.md` y README.

## Buenas prácticas del repo

- **Fechas**: siempre UTC. Recuerda que SQLite devuelve naives: normaliza
  `replace(tzinfo=timezone.utc)` antes de restar (ver `scheduler.py` push).
- **Async**: no llamar APIs bloqueantes en el event loop; usa `aiohttp`,
  `asyncio.to_thread` o `aiosmtplib`.
- **Config**: almacenar claves de notificación como JSON string (columna
  `config`) — nunca en código.
- **Tests**: todo nuevo endpoint/checker lleva prueba con el fixture
  `admin_headers` y la DB temporal.