# Changelog

Todos los cambios notables de **Uptime Aurora** se documentan en este archivo.

El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el
proyecto usa [Versionado Semántico](https://semver.org/lang/es/) (SemVer).

## [Unreleased]

- (vacío — trabajo en curso)

## [2.14.0] - 2026-12-01

### Añadido

- **Actualización desde el panel web (agnóstica al SO, solo administradores)**:
  - Nuevo servicio `app/services/updater.py` compatible con Windows, Linux y macOS (detección automática de `systemd` y Docker).
  - Endpoints `GET /api/system/update-check` (consulta `origin/<branch>` vía Git o GitHub API como respaldo) y `POST /api/system/update-apply` (`git pull --ff-only`, instalación automática de `requirements.txt` si cambia, reinicio desacoplado limpio y registro en `AuditLog`).
  - Parámetro `self_update_enabled` activo por defecto (`ENABLE_SELF_UPDATE=true`) y administrable desde el modal de **Ajustes** en la web con interruptor, vista de commits pendientes, confirmación y recarga automática al volver `/api/health`.
  - Suite de pruebas en `tests/test_updater.py` cubriendo permisos admin, toggle web, detección de Docker/working tree sucio, `git pull --ff-only`, instalación de dependencias y auditoría.

## [2.13.1] - 2026-12-01

### Mantenimiento

- **Frontend modularizado (segunda fase, cero build chain)**: extraídos `charts.js`, `modals-monitors.js`, `modals-notifications.js` y `modals-admin.js` desde `app.js` (reducido de 2.671 a 716 líneas) y enlazados en `app/templates/index.html`.
- **Linting con Ruff en CI y configuración unificada**: creado `pyproject.toml` con `[tool.pytest.ini_options]` (`asyncio_default_fixture_loop_scope = "function"`, eliminando el warning de `pytest-asyncio`) y `[tool.ruff.lint]`, limpiados 57 avisos de código (imports sin uso, variable muerta `auth_method` y `is_(None)` en SQLAlchemy) y añadido paso `python -m ruff check` en `.github/workflows/ci.yml`.
- **Orden del repositorio**: movidas las imágenes sociales `uptime-aurora-instagram.png` y `uptime-aurora-linkedin.png` a `docs/assets/`.

## [2.13.0] - 2026-12-01

### Añadido

- Cliente visual de terminal opcional con Textual (`console.py`), acceso mediante usuario y contraseña contra la API existente y consulta de monitores de solo lectura.
- Tabla con incidencias primero, búsqueda y filtros, detalle, historial, métricas, SSL, actualización periódica sin consultas solapadas y adaptación a terminales pequeñas.
- Paleta de estados coherente con la web: verde operativo, ámbar pendiente, rojo caído y gris pausado, también en contadores e historial.
- Gestión de conexión perdida con datos marcados como desactualizados, cierre de sesión al expirar o revocarse el acceso y descarte del estado de sesión del cliente al salir.

### Mantenimiento

- Dependencias opcionales separadas en `requirements-console.txt`, incluidas en el entorno de pruebas. Documentación de consola con instalación, alcance, captura y atajos.
- Pruebas del cliente HTTP, autenticación, estados de error, filtros, teclado, sesiones y lectura de la configuración real del backend con una cuenta normal.

## [2.12.6] - 2026-12-01

### Mantenimiento

- README reorganizado alrededor de funcionalidades, instalación, configuración, operación, desarrollo y documentación, con una única entrada a la demo pública.
- Instrucciones ampliadas y aviso legal conservados en guías dedicadas; rutas y enlaces internos actualizados. Aclarados el alcance del backup JSON, autenticación de WebSockets y la publicación independiente de la landing.
- Eliminadas referencias comparativas a otro producto y su avatar externo en notificaciones Discord. Guía de desarrollo corregida para usar dependencias de pruebas y migraciones Alembic.

## [2.12.5] - 2026-12-01

### Corregido

- Enlace de acceso a la demo en el README reemplazado por la URL pública de GitHub Pages; retirado el bloque de servidor local de esa presentación.

## [2.12.4] - 2026-12-01

### Corregido

- Dependencia declarada como `sqlalchemy[asyncio]` para instalar `greenlet`, necesario al arrancar una instalación limpia con SQLAlchemy asíncrono.
- Compose corregido para que el mensaje de validación de `SECRET_KEY` no se interprete como un mapa YAML inválido; variables de entorno expresadas como mapa y retirada la clave `version` obsoleta.

### Mantenimiento

- Instrucciones Linux y Windows verificadas en instalaciones aisladas: Windows con Python 3.14.4 y Ubuntu 24.04 (WSL) con Python 3.12.3. Incluyen dependencias del sistema, `.env` persistente, arranque y health check. Windows no depende de OpenSSL ni de activar scripts PowerShell.
- Eliminados ejemplos Docker con claves rechazadas; se utiliza el Compose real del repositorio. Documentadas las rutas de los lanzadores Windows y actualización con el Python del entorno virtual.
- Servicio systemd documentado con usuario propio, permisos de datos y `.env` persistente, sin claves de ejemplo en la unidad.

## [2.12.3] - 2026-12-01

### Mantenimiento

- Publicación automática de la landing en GitHub Pages mediante Actions con runner de GitHub, sin runner self-hosted.
- Empaquetado limitado al HTML público y la imagen social; URL canónica y vistas previas adaptadas a Pages en la copia publicada, preservando el fuente para aurorasi.com.
- README e instrucciones actualizados con la dirección pública y distinción entre la landing automática y el backend de despliegue manual.

## [2.12.2] - 2026-12-01

### Mantenimiento

- Retirados los workflows de despliegue y diagnóstico que dependían de un runner self-hosted y su instalador. Se mantiene la CI en servidores de GitHub.
- Documentación y flujo de desarrollo actualizados al despliegue manual, con instrucciones para actualizar el servidor sin runner. Eliminado el badge del workflow de deploy retirado.

## [2.12.1] - 2026-11-22

### Mantenimiento

- Imagen social renombrada a `docs/assets/uptimeaurora-social.png`; etiquetas Open Graph, Twitter Card e instrucciones actualizadas a `https://aurorasi.com/uptimeaurora-social.png`.
- Versión de la landing sincronizada con la aplicación y el badge del README.

## [2.12.0] - 2026-11-22

### Añadido

- **Autenticación JWT en WebSockets (`/api/ws`)**: valida el token vía `?token=<jwt>` o cabecera `Authorization: Bearer`, rechazando clientes no autenticados con código `1008`, y actualizado el cliente frontend para enviar el token y detener reconexiones tras cerrar sesión.
- **Backup & Restore completo con remapeo de IDs**: exportación e importación de todos los campos extendidos de monitores (`protocol`, `tags`, `slow_threshold_ms`, `ssl_warn_days`, `ndm_*`, `schedule_*`, `push_token`), incidentes, ventanas de mantenimiento, vínculos monitor-notificación y configuración del sistema, remapeando automáticamente los IDs en `status_pages.monitors_json`.
- **Docker endurecido**: añadido `.dockerignore`, ejecución con usuario no-root (`aurora`) y `HEALTHCHECK` sobre `/api/health`.
- **CI ampliado**: `requirements-dev.txt` separado de producción, verificación de sintaxis JS (`node --check`) en todos los módulos y comprobación automática de consistencia de versión (`app/config.py`, `README.md`, `CHANGELOG.md`).

### Corregido

- **Alertas de latencia (`slow_threshold_ms`)**: corregido error de indentación en `app/services/scheduler.py` que impedía disparar alertas de lentitud y recuperación cuando el monitor permanecía en estado `UP`.
- **Retención de historial vs. tope por cantidad**: `max_heartbeats_per_monitor` pasa a ser opcional (`0` por defecto, configurable con `MAX_HEARTBEATS_PER_MONITOR`) para no truncar a ~16 h los historiales y métricas de 24 h / 30 días configurados con `heartbeat_retention_days`.
- **Certificados SSL expirados**: `get_ssl_expiry_days` ahora inspecciona el certificado DER con `cryptography.x509` cuando falla la verificación TLS, devolviendo días negativos y disparando correctamente las alertas críticas de expiración.
- **SQLite `PRAGMA foreign_keys` por conexión**: aplicado mediante listener `connect` en `app/database.py` junto con `PRAGMA busy_timeout = 5000`.

### Mantenimiento

- **Rendimiento del motor y API**: sesión `aiohttp.ClientSession` compartida con cierre limpio en `lifespan`, caché TTL para consultas de expiración SSL, carga perezosa de notificaciones/mantenimiento en el scheduler, y eliminación de consulta N+1 en `GET /api/monitors` usando `ROW_NUMBER()`.
- **Frontend modularizado sin build chain**: extraídos `i18n.js`, `utils.js`, `api.js` y `ws.js` desde `app.js`.
- **Limpieza**: eliminado `passlib[bcrypt]` no utilizado en `requirements.txt`, actualizado `User-Agent` en `checker.py`, corregido test UDP lento en `tests/test_monitors_api.py` y corregidas erratas/duplicados en `README.md`.

## [2.11.4] - 2026-11-22

### Mantenimiento

- Metadatos de la landing mejorados: título, descripción, palabras clave relacionadas con las funcionalidades reales, autoría, tema del navegador y favicon incrustado.
- URL canónica y `og:url` configuradas para `https://aurorasi.com/uptimeaurora.html`.
- Etiquetas Open Graph y Twitter Card con portada pública, dimensiones y texto alternativo, disponibles en el HTML sin ejecutar JavaScript. Portada ligera incorporada al repositorio para publicar como `https://aurorasi.com/aurora-social.png`; instrucciones de publicación incluidas.

## [2.11.3] - 2026-11-21

### Mantenimiento

- Landing renombrada a `landingpage/uptimeaurora.html`, conservando todos sus recursos incrustados. Referencias y direcciones de acceso actualizadas en los README.

## [2.11.2] - 2026-11-21

### Mantenimiento

- Landing consolidada en un único HTML con CSS y JavaScript incrustados, conservando diseño, catálogo, demo y guía interactiva.
- Fuentes e iconos también incrustados para abrir y distribuir la página sin archivos auxiliares ni conexión a CDN. Eliminados los archivos CSS/JS sustituidos y actualizadas las instrucciones.

## [2.11.1] - 2026-11-21

### Mantenimiento

- README renovado con presentación del producto, captura de la demo, tablas de capacidades, acceso a la demo local e índice desplegable, conservando la documentación técnica.
- Créditos a Giancarlo Molina en el README y el pie de la landing; enlaces para participar en la comunidad.
- Documentación sincronizada con MQTT, repositorio real y suite de 51 pruebas. Descripción de capacidad condicionada al entorno en lugar de una cifra sin benchmark.

## [2.11.0] - 2026-11-21

### Añadido

- Demo navegable en la landing con servicios ficticios, filtros de estado, detalle de métricas, simulación de caída/recuperación, pausa y reinicio.
- Guía visual de primer monitor con formulario de práctica HTTP(s), validación y creación temporal en la demo, sin llamadas de red ni cambios en la aplicación.

### Mantenimiento

- Demo accesible con teclado, estados explícitos, adaptación móvil y contenido alternativo sin JavaScript. Versión y badge actualizados.

## [2.10.1] - 2026-11-21

### Mantenimiento

- Landing más visual y profesional conservando la identidad oscura, el enlace a GitHub y las seis características originales. Catálogo ampliado de funcionalidades existentes, vista ilustrativa del panel e instrucciones de inicio.
- Estilos separados, navegación por secciones, adaptación móvil, foco visible, enlace para saltar al contenido y respeto a movimiento reducido. Eliminadas las animaciones que ocultaban contenido al cargar.

### Corregido

- Catálogo de notificaciones actualizado a seis canales, incluyendo MQTT ya disponible en la aplicación.
- Versión de la landing sincronizada y descripción de backup ajustada a la exportación/importación de configuración disponible.

## [2.10.0] - 2026-11-21

### Documentación

- Landing page rediseñada y mejorada: diseño moderno con gradientes, 
  animaciones oscuras y efectos de neón. Se eliminan referencias a 
  otras herramientas para enfatizar la identidad de Uptime Aurora.
  Incluye 6 características principales, estadísticas del producto
  y botón CTA profesional para GitHub.

## [2.8.1] - 2026-11-21

### Documentación

- Se añaden instrucciones de instalación detalladas por sistema operativo
  (Linux, macOS, Windows, Docker) al README.md, con pasos específicos para
  cada plataforma y comandos de ejemplo.

## [2.8.0] - 2026-09-30

### Añadido

- Refuerzo de seguridad en la API: los endpoints de configuración global,
  backup y notificaciones (`GET/POST /api/settings`, `GET/POST
  /api/backup/*`, `GET /api/notifications` y `GET
  /api/notifications/monitor/{id}`) pasan a exigir autenticación de
  **administrador** (`get_current_admin`), impidiendo que usuarios
  no-admin inspeccionen secretos de notificación o la configuración general.
- Validación del esquema de URLs de monitores: se rechazan esquemas
  peligrosos (`javascript:`, `data:`, `vbscript:`, `file:`) que podrían
  ejecutarse en el cliente al renderizar el enlace del monitor
  (prevención de XSS vía `href`).
- Nueva utilidad `app/core/ip_utils.py`: resolución de cliente
  (`client_ip`) que solo confía en `X-Forwarded-For` si el peer directo es
  un proxy de confianza (loopback por defecto, configurable vía
  `TRUSTED_PROXIES`). Se aplica al rate limiter de login y al de push,
  cerrando el vector de spoofing de IP que permitía saltarse los límites.
- Migración a **Alembic** para la gestión del esquema de la base de datos
  (`migrations/`), con adopción segura de bases de datos pre-Alembic
  existentes y fallo controlado ante esquemas legacy incompatibles.

### Corregido

- `migrations/env.py` ejecutaba `PRAGMA foreign_keys = ON` dentro de la
  transacción abierta de Alembic; en SQLite ese pragma no se aplica (ni
  puede conmutarse en transacción), y dejaba la tabla `alembic_version`
  sin estampar — el siguiente arranque re-ejecutaba la migración inicial y
  fallaba con `table ... already exists`. Se elimina el pragma del entorno
  de migraciones (la app ya activa FK/WAL en `init_db`).
- `docker-compose.yml` ya no define un `SECRET_KEY` placeholder hardcodeado;
  ahora es obligatorio proveerlo (`SECRET_KEY=${SECRET_KEY:?...}`) para
  arrancar en producción, evitando firmar tokens JWT con una clave pública
  conocida.
- Endurecimiento de la validación de `SECRET_KEY` en producción: se rechaza
  un conjunto de claves placeholder conocidas y cualquier valor que contenga
  `change-me`/`change_me` o el prefijo inseguro.
- Los enlaces externos con `target="_blank"` en el dashboard ahora incluyen
  `rel="noopener noreferrer"` (prevención de reverse tabnabbing).
- Escapado de `hb.msg`/`h.msg` en los tooltips de heartbeats del dashboard
  y de la página de estado pública (prevención de XSS almacenado).

## [2.7.3] - 2026-09-08

### Documentación

- Se añaden badges de estado de CI/CD en la parte superior del `README.md`
  (`[![CI]...`, `[![Deploy]...`) para visualizar al instante el estado de los
  pipelines de GitHub Actions tras cada push a `main`. Esto permite verificar
  rápidamente si los tests pasaron y el despliegue se inició, sin necesidad de
  entrar a la pestaña de Actions.

## [2.7.2] - 2026-09-08

### Corregido

- Los archivos JS y CSS servidos desde la aplicación no incluían
  cabeceras de cache explícitas; navegadores que cachingaban agresivamente
  `app.js` continuaban ejecutando el código anterior al fix de timezone y
  el gráfico "Response Time History" mostraba los timestamps en UTC.
  Solución: se añade un parámetro de cache-busting con la versión
  (`?v={{ app_version }}`) a todas las referencias de `<link>` y `<script>`
  en las plantillas `index.html` y `status_page.html`, garantizando que
  siempre se descargue la versión actualizada del JS/CSS tras cada deploy.

## [2.7.1] - 2026-09-08

### Corregido

- La línea de tiempo del gráfico de tiempo de respuesta (y los demás
  timestamps del dashboard: último check, mini heartbeats, tooltips de barras,
  mantenimiento y log de auditoría) se mostraban en hora UTC (hora 0) ignorando
  la zona horaria configurada. La causa: la base de datos guarda los timestamps
  como **UTC naive** (sin offset) y el navegador los interpretaba como hora
  local, desplazando todo. Ahora `formatInTz`/`formatTimeAgo` y el tooltip de
  las barras de la página de estado pública tratan las cadenas naive como UTC
  antes de convertir a la zona horaria del usuario.

## [2.7.0] - 2026-09-08

### Añadido

- **PostgreSQL opcional**: la aplicación puede usar PostgreSQL sin dejar de
  soportar SQLite. Se activa definiendo `DATABASE_URL` en el entorno
  (se aceptan URLs `postgres://` o `postgresql://`, que se convierten
  automáticamente al driver asyncpg). El motor de base de datos y las
  migraciones ahora son compatibles con ambos dialectos. Nuevo driver
  `asyncpg` en requirements.
- **Retención de heartbeats configurable**: nuevo ajuste global
  `heartbeat_retention_days` (configurable desde **Ajustes → Data Retention**
  o mediante la variable de entorno `HEARTBEAT_RETENTION_DAYS`, por defecto
  30 días). Cada monitor puede sobrescribirlo con su propio campo
  `retention_days`. Una tarea programada en el scheduler purga diariamente los
  heartbeats que superan la ventana de retención.
- **Mapa de red / geolocalización**: los monitores pueden incluir región,
  latitud y longitud (campos nuevos en el formulario del monitor; la región
  también se muestra en las tarjetas del listado). La nueva vista **Network
  Map** (Leaflet) muestra todos los monitores con coordenadas en un mapa
  interactivo, coloreados según su estado actual.
- Los campos de retención y geolocalización se incluyen en el export/import de
  backups JSON y en `GET /api/settings` (bloque `defaults`).

## [2.6.2] - 2026-09-07

### Corregido

- Guardar la zona horaria fallaba en Windows con "Unknown IANA timezone":
  se añadió el paquete `tzdata` a los requirements para que `zoneinfo` pueda
  resolver las zonas IANA en el servidor.

## [2.6.1] - 2026-09-07

### Corregido

- Selector de zona horaria en Ajustes: ya no guarda al cambiar la selección;
  ahora se muestra un botón explícito **Guardar** para confirmar el cambio.

## [2.6.0] - 2026-09-07

### Añadido

- Configuración de **zona horaria por usuario** (`users.timezone`): cada cuenta
  puede elegir su zona horaria (IANA, ej. `America/Guayaquil`) desde
  **Ajustes → Zona horaria**.
- Todas las fechas y horas del dashboard (gráfico de tiempo de respuesta, barras
  de heartbeat, hora del último check, reloj superior, mantenimientos, log de
  auditoría) se muestran ahora en la zona horaria del usuario que inició sesión.
- Endpoint `POST /api/auth/timezone` para guardar la zona horaria del usuario.

## [2.5.1] - 2026-09-07

### Corregido

- Gráfico "Response Time History (ms)": los puntos ahora se ordenan
  cronológicamente y los checks caídos (DOWN) se muestran como huecos en vez de
  dibujarse en `0 ms`, evitando que la línea parezca desordenada.

## [2.5.0] - 2026-09-07

### Añadido

- Reloj en vivo con la hora actual en la barra superior del dashboard.
- Hora del último check del monitor seleccionado en la barra superior (con
  tiempo relativo, e.g. "última verificación 10:23:45 (2m atrás)").
- Hora del último check en cada tarjeta de la lista lateral de monitores.
- Generación automática de `.env` de producción con `SECRET_KEY` aleatoria en
  el primer deploy (workflow `deploy.yml`).
- Detección y reparación automática de un `.env` corrupto en el servidor
  (`tools/create-production-env.ps1`).
- Workflow de diagnóstico del servidor (`diagnose.yml`, activado manualmente).

### Corregido

- Deploy: el `.env` generado inline en el workflow se escribía corrupto
  (líneas partidas) y rompía el arranque con `ValueError: invalid literal for
  int()`; ahora la generación vive en un script dedicado.

## [2.4.0] - 2026-09-06

### Añadido

- Alertas de fallo **N-of-M**: un monitor pasa a DOWN cuando fallan N de las
  últimas M comprobaciones (`ndm_enabled`, `ndm_threshold`, `ndm_window`).
- Detalle de certificado SSL desde el dashboard (GET `/api/monitors/{id}/ssl`
  + botón "View Certificate").
- Canal de notificación **MQTT** (broker configurable, autenticación, QoS,
  TLS) publicando alertas JSON.
- Rate-limit del endpoint público de push y cabeceras de seguridad endurecidas
  (CSP, X-Frame-Options, HSTS).

### Corregido

- Envío de email: campos SMTP faltantes (modo TLS/SSL, múltiples destinatarios,
  remitente, método de autenticación).
- Proteger la marca "Uptime Aurora" de la traducción i18n por subcadenas.

## [2.3.0]

### Añadido

- Rate limiting en login/setup y validación estricta de `SECRET_KEY` en
  producción.
- Tooltips de ayuda (es/en) en todos los campos del formulario de monitores.

## [2.2.0]

### Añadido

- Canal de notificación **MQTT** (broker, auth, QoS, TLS).
- Badges SSL con semáforo y fecha en las páginas de estado.

## [2.1.0]

### Añadido

- Ver detalles del certificado SSL desde el dashboard (endpoint SSL + botón).

## [2.0.6]

### Mantenimiento

- Bump de versión y correcciones menores tras el ciclo v2.0.

## [2.0.0]

### Añadido

- Tags en monitores, umbral de latencia lenta (slow threshold).
- Alerta SSL en dos niveles (crítico expirado / aviso por expirar).
- Ventanas de mantenimiento y horarios por monitor.
- Estadísticas p50/p95 y disponibilidad a 7 días.
- Notificaciones por monitor y auditoría de acceso (audit log).
- Gestión de usuarios (listar, crear, editar rol y estado) solo admin.
- Cambio de contraseña en Ajustes.

## [1.5.0]

### Añadido

- Gestión de usuarios: listar, crear, editar rol y estado (solo admin).

## [1.4.0]

### Añadido

- Opción para cambiar la contraseña desde Ajustes.

## [1.3.0]

### Añadido

- Soporte de puertos TCP/UDP y franja horaria de monitoreo por monitor.

### Corregido

- Panel de detalles siempre visible y protección de errores en stats y chart.

## [1.2.0]

### Corregido

- Proteger handlers/ids al traducir para que la edición/eliminación de
  monitores no se rompa.

## [1.1.0]

### Añadido

- Idioma por usuario (es/en) en web y notificaciones.
- Idioma global (es/en) configurable desde el panel de Ajustes.

## [1.0.0]

### Añadido

- Monitorización de servicios de red en tiempo real con Telegram.
- Workflows de CI + deploy automático con runner self-hosted.
- Documentación inicial.