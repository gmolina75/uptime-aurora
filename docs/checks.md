# 🧪 Motor de Chequeos (`app/services/checker.py` + `scheduler.py`)

## 1. HTTP(s) — `check_http`

Soporta métodos `GET|POST|HEAD|PUT|PATCH|DELETE`, headers personalizados (JSON),
body (para POST/PUT/PATCH) y redirects (`allow_redirects=True`).

- Timeout por defecto 30 s (connect 10 s).
- Si no se indica `User-Agent`, se fija `UptimeAurora/1.0`.
- `User-Agent` presente en headers JSON → se respeta.

### Parsing de códigos de estado — `parse_status_codes`
- `"200-299"` → `{200..299}` (default si vacío/inválido).
- `"200,301,302"` → conjunto exacto.
- `"200-399, 500"` → mezcla.
- Si el parseo no produce nada → fallback `200-299`.

### Keyword
Si `keyword` está configurado, el texto de respuesta debe contenerlo
(case-sensitive) para considerar el monitor UP.

### SSL (`check_cert=True`)
Ejecuta en thread (`asyncio.to_thread`) `get_ssl_expiry_days`:
- conecta al hostname/443, obtiene el certificado y parsea `notAfter`
  (`%b %d %H:%M:%S %Y %Z`), devolviendo días restantes (mín. 0).
- El *check* de estado HTTP **no falla** por cert; solo reporta `cert_expiry_days`.

### Valor de retorno (tupla)
`(is_up: bool, resp_time_ms: float, msg: str, ssl_days: int|None)`

### Errores capturados
`ClientConnectorCertificateError` (error de cert), `ClientConnectorError`
(conexión), `TimeoutError`, y cualquier otra excepción → mensaje descriptivo.

## 2. Puerto TCP — `check_port`

- Limpia el host (`http://…`, rutas, esquemas) y abre conexión TCP.
- `asyncio.open_connection(host, port)` con `wait_for(timeout)`.
- UP ⇒ `Port {port} Open`; timeout ⇒ mensaje claro; excepción ⇒ `Closed`.

## 3. Ping — `check_ping`

- Windows: `ping -n 1 -w <timeout_ms> <host>`.
- Linux/macOS: `ping -c 1 -W <timeout> <host>`.
- Extrae latencia con regex (`time=XXms`, `tiempo=XXms` o el primer `=XXms`).
- **Fallback**: si ping no está disponible (IP restringida) abre TCP a 80/443
  y reporta `TCP Echo OK`.

## 4. DNS — `check_dns`

- Resolución en thread con `dnspython`; tipos `A|AAAA|CNAME|MX|TXT`.
- Servidores por defecto `8.8.8.8`, `1.1.1.1`; se puede fijar uno propio
  (`dns_resolve_server`).
- Errores: `NXDOMAIN` (dominio no existe), `NoAnswer` (sin registros), genérico.

## 5. Push — (evaluación en `scheduler.py`)

No se ejecuta I/O: el monitor está **UP** si el último heartbeat llegó dentro de
`interval + 30 s` (grace period). En otro caso **DOWN** con
`Push heartbeat timed out`.

> El monitor push genera su `interval` para la ventana, pero la ejecución de
> los heartbeats la realizan agentes externos que llaman a `/api/push/<token>`.

## 6. Lógica de reintentos (`max_retries`)

El scheduler evita falsos positivos:

```
si no is_up y prev_status == UP:
    si current_retry < max_retries:
        current_retry += 1
        status = PENDING          # no dispara notificación
    else:
        current_retry = 0
        status = DOWN             # transición → notifica
si is_up:
    current_retry = 0
    status = UP
```

- La notificación SOLO se envía en transición real
  (`prev != status` y ninguno es PENDING).
- En estado de reintento, el sleep es `retry_interval` (def. igual a `interval`).

## 7. Intervalos y programación

- `interval` mínimo efectivo: **5 s** (los valores <5 se sustituyen por 60
  para proteger la BD y librerías externas).
- Al crear/actualizar/reanudar un monitor, el scheduler hace una **primera
  comprobación inmediata** (`trigger_manual_check`).
- Al eliminar o pausar, cancela la tarea del monitor.

## 8. Métricas calculadas

- `uptime_24h / uptime_30d` = `count(status==UP) / count(*) * 100`.
  Sin datos → `100.0`.
- `avg_ping_24h` = media de pings válidos (>0) en 24 h; `None` si no hay.
- `recent_heartbeats` = 50 últimos (dashboard) u 60 (stats), en orden asc.