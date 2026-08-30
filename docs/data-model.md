# 🗄️ Modelo de Datos (SQLite)

> La aplicación usa una única base SQLite con journaling **WAL**.
> Todas las fechas se escriben en UTC. SQLite devuelve `datetime` *naive*;
> el código que resta fechas debe normalizar a UTC (ver nota al final).

## Diagrama de tablas

```
users ──┐
        │
monitors ┼──< heartbeats (monitor_id, ON DELETE CASCADE)
        │
        ├── push_token (único) → /api/push/<token>
        │
status_pages ┼──< incidents (status_page_id, ON DELETE CASCADE)
             │
             └── monitors_json (JSON array de ids, texto)
```

## Tabla `users`

| columna | tipo | notas |
|---|---|---|
| id | INTEGER PK | autoincrement |
| username | STRING(50) UNIQUE | índice |
| password_hash | STRING(255) | Bcrypt |
| is_active | BOOLEAN | |
| is_admin | BOOLEAN | |
| created_at | DATETIME | UTC |

## Tabla `monitors`

| columna | tipo | nota |
|---|---|---|
| id | INTEGER PK | |
| name | STRING(150) | índice |
| type | STRING(30) | `http|port|ping|dns|keyword|push` |
| url | STRING(500) | URL o hostname/IP |
| port | INTEGER | tipo `port` |
| keyword | STRING(255) | tipo `keyword` |
| interval | INTEGER | segundos (def. 60) |
| retry_interval | INTEGER | segundos entre reintentos |
| max_retries | INTEGER | 0..10 (def. 1) |
| timeout | INTEGER | segundos (def. 30) |
| active | BOOLEAN | si está programado |
| status | INTEGER | 0=down 1=up 2=pending 3=paused |
| accepted_statuscodes | STRING(100) | `200-299`, `200,301` |
| method | STRING(10) | GET/POST/HEAD/PUT/PATCH/DELETE |
| body | TEXT | payload HTTP |
| headers | TEXT | JSON string |
| dns_resolve_type | STRING(10) | A/AAAA/CNAME/MX/TXT |
| dns_resolve_server | STRING(100) | servidor DNS opcional |
| check_cert | BOOLEAN | validación SSL en HTTP(s) |
| cert_expiry_days | INTEGER | días restantes del cert |
| push_token | STRING(64) UNIQUE | 32 hex (uuid4) |
| description | TEXT | |
| current_retry | INTEGER | contador de reintentos |
| last_ping_ms | FLOAT | |
| last_check_time | DATETIME | |
| last_status_change | DATETIME | |
| created_at / updated_at | DATETIME | |

## Tabla `heartbeats`

| columna | tipo | nota |
|---|---|---|
| id | INTEGER PK | |
| monitor_id | FK→monitors.id | CASCADE, índice compuesto (monitor_id, timestamp) |
| status | INTEGER | 0=DOWN 1=UP 2=PENDING |
| msg | STRING(500) | resumen del resultado |
| ping | FLOAT | ms |
| duration | FLOAT | reservado para duración de caída |
| timestamp | DATETIME | índice |

Retención: se limitan a `settings.max_heartbeats_per_monitor` = 1000 filas por
monitor (purga automática en el scheduler).

## Tabla `notifications`

| columna | tipo | nota |
|---|---|---|
| id | INTEGER PK | |
| name | STRING(100) | |
| type | STRING(30) | `discord|slack|telegram|webhook|smtp` |
| config | TEXT | **JSON string** con credenciales |
| is_default | BOOLEAN | aplica a todos los monitores |
| active | BOOLEAN | |
| created_at | DATETIME | |

## Tabla `status_pages`

| columna | tipo | nota |
|---|---|---|
| id | INTEGER PK | |
| slug | STRING(80) UNIQUE | ruta pública `/status/<slug>` |
| title | STRING(150) | |
| description | TEXT | |
| icon | STRING(255) | |
| theme | STRING(20) | `dark|light|auto` |
| published | BOOLEAN | |
| custom_css | TEXT | CSS libre |
| show_tags / show_certificate | BOOLEAN | |
| monitors_json | TEXT | `[1,2,3]`; vacío ⇒ todos los activos |
| created_at / updated_at | DATETIME | |

## Tabla `incidents`

| columna | tipo | nota |
|---|---|---|
| id | INTEGER PK | |
| status_page_id | FK→status_pages.id NULL | NULL = global |
| title | STRING(200) | |
| content | TEXT | |
| style | STRING(20) | `info|warning|danger|primary` |
| pin | BOOLEAN | |
| created_at / updated_at | DATETIME | |

## Tabla `settings`

| columna | tipo | nota |
|---|---|---|
| key | STRING(100) PK | |
| value | TEXT | |

## Importante: timezone en SQLite

SQLAlchemy + aiosqlite devuelve columnas `DateTime` como `datetime` **naive**.
El código escribe aware (UTC) pero lee naive. Por eso `scheduler.py` normaliza
`last_check_time` a UTC antes de restar (`replace(tzinfo=timezone.utc)`).
Al añadir nuevas comparaciones de fechas en Python, haz lo mismo en ambos lados.