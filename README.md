<div align="center">

# Uptime Aurora

**Tus servicios, siempre a la vista.**

Monitoreo de disponibilidad, alertas y páginas de estado en tu propia infraestructura.

[![Version](https://img.shields.io/badge/Versión-2.13.1-cyan?style=flat-square)](CHANGELOG.md) [![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?style=flat-square&logo=python&logoColor=white)](https://www.python.org/) [![CI](https://github.com/gmolina75/uptime-aurora/actions/workflows/ci.yml/badge.svg)](https://github.com/gmolina75/uptime-aurora/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/License-MIT-10b981?style=flat-square)](LICENSE)

**[Probar la demo](https://portafolio.giancarlomolina.com/uptime-aurora/)** · [Instalar](#instalación) · [Documentación](#documentación) · [Changelog](CHANGELOG.md)

Creado por **Giancarlo Molina**.

</div>

![Demo de Uptime Aurora con servicios, métricas y simulación de incidencias](docs/assets/aurora-demo.png)

*La captura y la demo pública utilizan datos ficticios. Para monitorear servicios reales, instala la aplicación.*

Uptime Aurora permite comprobar servicios, recibir avisos ante problemas y comunicar incidentes desde un mismo panel. Su backend utiliza Python, FastAPI, asyncio y SQLAlchemy; el panel se actualiza mediante WebSockets. Puedes ejecutarlo con Python o Docker, con SQLite por defecto o PostgreSQL opcional.

[Funcionalidades](#funcionalidades) · [Instalación](#instalación) · [Configuración](#configuración) · [Operación](#operación) · [Desarrollo](#desarrollo) · [Documentación](#documentación)

## Funcionalidades

| Área | Qué incluye |
|---|---|
| Monitoreo | Seis tipos: HTTP(s), puertos TCP/UDP, Ping, DNS, búsqueda de palabras clave y Push para recibir señales de procesos externos. |
| Métricas | Disponibilidad de 24 h, 7 y 30 días; latencia media, percentiles p50/p95, gráficos e historial de comprobaciones. |
| Certificados | Consulta de validez SSL y umbrales de aviso por vencimiento. |
| Alertas | Discord, Slack, Telegram, Webhooks, correo SMTP y MQTT. Asignación de canales por monitor y pruebas de envío. |
| Control | Intervalos, reintentos, tiempos de espera, horarios, umbrales de lentitud y detección de fallos N de M. |
| Comunicación | Páginas de estado públicas con temas y CSS personalizado, incidentes y ventanas de mantenimiento para silenciar alertas. |
| Organización | Búsqueda, filtros, etiquetas, pausa/reanudación, región, coordenadas, mapa de red y retención de historial. |
| Equipo | Usuarios y administradores, registro de auditoría, español e inglés, zona horaria y temas claro/oscuro. |
| Integración | API REST, WebSocket autenticado y exportación/importación de configuración en JSON. |
| [Consola visual](#consola-visual-opcional) | Cliente opcional de terminal con usuario y contraseña, filtros, detalle e historial, de solo lectura. |

## Instalación

Necesitas **Git y Python 3.10 o superior** para la instalación directa. Se recomienda Python 3.12; la CI comprueba 3.11 y 3.12. SQLite viene incluido con Python, por lo que no hace falta instalar un servidor de base de datos.

Las descargas de dependencias requieren internet. El panel de la aplicación utiliza bibliotecas desde CDN; la landing de presentación tiene sus estilos, fuentes y JavaScript incrustados.

Los pasos siguientes son para una **instalación nueva**. Si ya tienes `.env` o datos, ve directamente a [actualización](docs/installation.md#actualizar-instalacion).

<a id="instalar-linux"></a>
### Linux (Ubuntu/Debian)

En una terminal Bash, instala las herramientas del sistema. Comprueba que la versión de Python sea al menos 3.10 antes de continuar:

```bash
sudo apt update
sudo apt install -y git python3 python3-pip python3-venv
python3 --version
git --version

git clone https://github.com/gmolina75/uptime-aurora.git
cd uptime-aurora
python3 -m venv venv
source venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python -m pip check
```

Crea una configuración persistente con una clave aleatoria, sin depender de OpenSSL:

```bash
python - <<'PY'
from pathlib import Path
import secrets

config = (
    "HOST=127.0.0.1\n"
    "PORT=3001\n"
    "DATA_DIR=./data\n"
    "UPTIME_ENV=production\n"
    "SECRET_KEY=" + secrets.token_hex(32) + "\n"
)
with Path(".env").open("x", encoding="utf-8") as env_file:
    env_file.write(config)
PY
chmod 600 .env
python run.py
```

La apertura en modo `x` evita sobrescribir un `.env` existente. La clave permanece en ese archivo después de cerrar la terminal; no necesitas generarla en cada arranque.

En otra terminal, comprueba el servicio:

```bash
curl --fail http://127.0.0.1:3001/api/health
```

La respuesta debe incluir `"status":"ok"` y `"db":"ok"`. Para detenerlo, pulsa **Ctrl+C**. Para volver a iniciarlo, entra en `uptime-aurora`, ejecuta `source venv/bin/activate` y después `python run.py`.

En distribuciones sin `apt`, instala Git, Python y el módulo `venv` con el gestor de paquetes correspondiente; los pasos siguientes son iguales. Si `venv` muestra un error sobre `ensurepip`, instala el paquete `python3-venv` de tu versión de Python. No uses `sudo pip install`.

<a id="instalar-windows"></a>
### Windows (PowerShell)

Instala [Python para Windows](https://www.python.org/downloads/windows/) y [Git para Windows](https://git-scm.com/download/win). Abre una **nueva ventana de PowerShell** después de instalarlos.

Verifica que `py -3 --version` muestre Python 3.10 o superior. Si tienes varias versiones, puedes usar `py -3.12` en lugar de `py -3` para crear el entorno con Python 3.12.

```powershell
py -3 --version
git --version

git clone https://github.com/gmolina75/uptime-aurora.git
Set-Location uptime-aurora
py -3 -m venv venv
.\venv\Scripts\python.exe -m pip install --upgrade pip
.\venv\Scripts\python.exe -m pip install -r requirements.txt
.\venv\Scripts\python.exe -m pip check
```

Crea el `.env` con Python, sin instalar OpenSSL, y arranca la aplicación:

```powershell
.\venv\Scripts\python.exe -c "from pathlib import Path; import secrets; Path('.env').open('x', encoding='utf-8').write('HOST=127.0.0.1\nPORT=3001\nDATA_DIR=./data\nUPTIME_ENV=production\nSECRET_KEY=' + secrets.token_hex(32) + '\n')"
.\venv\Scripts\python.exe run.py
```

No necesitas activar el entorno virtual ni cambiar la política de ejecución de PowerShell: los comandos usan directamente su intérprete. La creación del `.env` falla intencionadamente si el archivo ya existe, para conservar su configuración y clave.

En otra ventana de PowerShell, verifica el arranque:

```powershell
Invoke-RestMethod -Uri http://127.0.0.1:3001/api/health
```

Debes recibir `status = ok` y `db = ok`. Abre **http://localhost:3001** para crear el administrador. Para detenerlo, pulsa **Ctrl+C**; para volver a iniciarlo, ejecuta `.\venv\Scripts\python.exe run.py` desde la carpeta del proyecto.

Si `py` no está disponible, verifica `python --version` y utiliza `python -m venv venv` para crear el entorno. Los comandos posteriores con `venv\Scripts\python.exe` no cambian.

<a id="-despliegue-con-docker"></a>
### Docker Compose

Necesitas Docker con el complemento Compose. Esta alternativa no requiere instalar Python en el equipo anfitrión.

```bash
git clone https://github.com/gmolina75/uptime-aurora.git
cd uptime-aurora
```

Si todavía no tienes `.env`, genera una clave con un contenedor temporal. **No repitas este paso en una instalación existente.**

```bash
# Linux/macOS (Bash)
docker run --rm python:3.12-slim python -c "import secrets; print('SECRET_KEY=' + secrets.token_hex(32))" > .env
```

```powershell
# Windows (PowerShell)
docker run --rm python:3.12-slim python -c "import secrets; print('SECRET_KEY=' + secrets.token_hex(32))" | Set-Content -Encoding ascii .env
```

Después, en cualquiera de los dos sistemas:

```bash
docker compose up -d --build
docker compose ps
docker compose logs --tail=50 uptime-aurora
```

Compose usa producción por defecto, publica el puerto 3001 y monta `./data` en `/app/data`. Abre **http://localhost:3001**. Para limitar el puerto al propio equipo, cambia el mapeo de Compose a `127.0.0.1:3001:3001`.

Para detenerlo sin borrar los datos, ejecuta `docker compose down`. Conserva `.env` y `data/` al actualizar.

**Más ayuda:** [instalación detallada, macOS, lanzadores Windows y errores frecuentes](docs/installation.md).

## Consola visual opcional

Consulta tus monitores desde una terminal, con los mismos datos y acceso del servidor. Pide usuario y contraseña y muestra estados, filtros, latencias e historial **sin modificar la configuración**. Verde significa operativo; amarillo, pendiente; rojo, caído; gris, pausado, igual que en el panel web.

Con el backend ya iniciado, abre otra terminal:

```bash
# Linux, con venv activo
python -m pip install -r requirements-console.txt
python console.py --url http://127.0.0.1:3001
```

```powershell
# Windows
.\venv\Scripts\python.exe -m pip install -r requirements-console.txt
.\venv\Scripts\python.exe console.py --url http://127.0.0.1:3001
```

También puedes conectarla a un servidor remoto mediante HTTPS. La lectura se actualiza cada 10 segundos y muestra una advertencia si se pierde la conexión. [Guía de consola, imagen y atajos](docs/console.md).

## Configuración

La aplicación lee `.env` desde la raíz del proyecto. Las variables del proceso tienen prioridad. Las instrucciones anteriores crean una clave persistente; `.env.example` muestra opciones adicionales.

| Variable | Uso |
|---|---|
| `HOST` | Instalación directa: `127.0.0.1` para acceso local; `0.0.0.0` para escuchar en otras interfaces. Compose fija `0.0.0.0` dentro del contenedor. |
| `PORT` | Puerto HTTP y WebSocket; por defecto `3001`. |
| `DATA_DIR` | Directorio de datos; por defecto `data/` en la raíz del proyecto. |
| `SECRET_KEY` | Clave para firmar sesiones JWT. Usa una clave aleatoria y consérvala al reiniciar o actualizar. |
| `UPTIME_ENV` | Usa `production` para exigir la validación de la clave. |
| `CORS_ORIGINS` | Orígenes del navegador permitidos, separados por comas. Ajústalos si cambias el dominio o puerto. |
| `DATABASE_URL` | Conexión PostgreSQL opcional. Si no se define, la aplicación utiliza SQLite. |
| `HEARTBEAT_RETENTION_DAYS` | Retención predeterminada del historial; puede personalizarse por monitor. |

Para acceso desde la LAN, ajusta `HOST`, los orígenes y el acceso al puerto. Para una publicación permanente utiliza [HTTPS y un servicio de sistema o Docker](docs/deployment.md). No publiques `.env` ni los archivos de la base de datos.

## Operación

### Primer monitor

1. Abre **http://localhost:3001** y crea el administrador en el asistente inicial. No hay credenciales predeterminadas.
2. Selecciona **Añadir monitor**, elige un tipo y configura su destino e intervalo.
3. Guarda y consulta el estado y las métricas. Para recibir alertas, configura un canal y asígnalo al monitor.
4. Si necesitas compartir el estado, crea una página pública en `/status/<slug>`.

SQLite y las migraciones se preparan automáticamente al arrancar. En una instalación directa, `python run.py` mantiene el servidor en primer plano; **Ctrl+C** lo detiene. Para arrancar de nuevo, utiliza el mismo entorno virtual y conserva `.env`.

### Comprobar el servicio

El endpoint **`/api/health`** debe responder con `status: ok` y `db: ok`.

```bash
# Linux
curl --fail http://127.0.0.1:3001/api/health
```

```powershell
# Windows
Invoke-RestMethod -Uri http://127.0.0.1:3001/api/health
```

### Actualizaciones y copias de seguridad

Sigue la [guía de actualización](docs/installation.md#actualizar-instalacion), que utiliza el Python del entorno virtual y distingue Windows, Linux y Docker. Conserva `.env`, la clave y `data/`; verifica `/api/health` después de reiniciar.

Los administradores pueden exportar e importar configuración en JSON desde Ajustes. El archivo incluye monitores, canales y sus asociaciones, páginas de estado, incidentes, mantenimiento y ajustes. **No sustituye una copia de la base de datos completa:** no contiene usuarios ni el historial de comprobaciones. Conserva también `.env` por separado.

### API y WebSockets

Con la aplicación en marcha, consulta **http://localhost:3001/docs** o **http://localhost:3001/redoc** para ver la API generada a partir del código. Los endpoints de gestión requieren autenticación; ajustes y copias de seguridad requieren un administrador.

La conexión WebSocket usa `/api/ws` y exige un JWT válido mediante `?token=<jwt>` o la cabecera `Authorization: Bearer <jwt>`. Usa `wss://` cuando publiques el servicio con HTTPS. Las páginas de estado y los endpoints públicos tienen su propio acceso; consulta la [referencia técnica](docs/api-reference.md).

## Desarrollo

Instala las dependencias de desarrollo en el entorno virtual:

```bash
# Linux, con venv activo
python -m pip install -r requirements-dev.txt
python -m pytest -q
```

```powershell
# Windows
.\venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\venv\Scripts\python.exe -m pytest -q
```

Las pruebas usan una base de datos temporal. La CI se ejecuta en servidores de GitHub y comprueba Python 3.11/3.12, sintaxis JavaScript y consistencia de versión.

El backend se despliega manualmente. La landing se publica automáticamente en GitHub Pages mediante un workflow independiente; ese flujo solo publica el HTML y la imagen social. Ninguno necesita un runner self-hosted.

Arquitectura, módulos, migraciones y contribuciones se describen en la [guía de desarrollo](docs/development.md). No se requiere compilar el frontend con Node.js para ejecutar la aplicación.

## Documentación

| Guía | Contenido |
|---|---|
| [Consola visual](docs/console.md) | Acceso desde terminal, estados, teclado y conexión remota. |
| [Instalación y actualización](docs/installation.md) | Pasos ampliados, comprobaciones realizadas y solución de problemas. |
| [Despliegue y operación](docs/deployment.md) | Servicio Linux, proxy, variables y operación del servidor. |
| [Arquitectura](docs/architecture.md) | Componentes y flujo interno. |
| [API](docs/api-reference.md) | Ejemplos de peticiones y WebSockets. |
| [Modelo de datos](docs/data-model.md) | Tablas y relaciones. |
| [Comprobaciones](docs/checks.md) | Funcionamiento de los monitores. |
| [Notificaciones](docs/notifications.md) | Configuración de los canales de alertas. |
| [Telegram](docs/telegram-setup.md) | Configuración del bot y Chat ID. |
| [Desarrollo](docs/development.md) | Entorno, pruebas y extensión del proyecto. |
| [Landing](landingpage/README.md) | Archivo HTML único y publicación en GitHub Pages. |

## Autoría y contribuciones

**Giancarlo Molina** es el creador de Uptime Aurora.

Puedes [reportar errores o proponer mejoras](https://github.com/gmolina75/uptime-aurora/issues), contribuir con código o documentación mediante un pull request, o compartir el proyecto si te resulta útil.

## Licencia

Uptime Aurora se distribuye bajo [licencia MIT](LICENSE). El software se proporciona sin garantías, según esa licencia. Consulta también el [aviso legal](docs/disclaimer.md).
