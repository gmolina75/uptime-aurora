# Instalación y actualización

[Volver al README](../README.md)

## 🛠️ Requisitos Previos

- **Python 3.10 o superior.** Se recomienda Python 3.12; la CI del repositorio comprueba 3.11 y 3.12.
- **Git** para clonar y actualizar el repositorio.
- **Acceso a internet** para descargar dependencias. La interfaz utiliza bibliotecas externas desde CDN.
- **SQLite incluido con Python**: no necesitas instalar un servidor de base de datos para comenzar. PostgreSQL es opcional.
- **Docker con el complemento Compose**, solo si eliges la instalación en contenedor.

La [landing pública](https://portafolio.giancarlomolina.com/uptime-aurora/) es una presentación con demo. Para monitorear servicios reales debes instalar y ejecutar la aplicación siguiendo los pasos de abajo.

---

## 🚀 Inicio Rápido

Elige las instrucciones para [Linux](#instalar-linux), [Windows](#instalar-windows) o [Docker](#-despliegue-con-docker). Cada ruta incluye creación del entorno, instalación, configuración y arranque.

Las instrucciones de instalación son para una **copia nueva** del repositorio. Si ya tienes datos o un archivo `.env`, conserva ambos y utiliza la sección [actualizar una instalación existente](#actualizar-instalacion).

Al terminar, abre **http://localhost:3001** y crea la cuenta de administrador. No hay usuario ni contraseña predeterminados.

---

## 📋 Instrucciones de Instalación por Sistema Operativo

<a id="instalar-linux"></a>
### 🐧 Linux (Ubuntu/Debian)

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
### 🪟 Windows (PowerShell)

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

#### Lanzadores opcionales de Windows

- `start.bat` utiliza la carpeta `venv`, puede instalar dependencias y abre el navegador en el puerto 3001. No crea por sí mismo una configuración de producción; úsalo después de completar la instalación anterior.
- `tools/create-production-env.ps1` está pensado para servidores y usa `C:\uptime-aurora` si no defines `PROJECT_DIR`. Para usarlo en otra carpeta, establece antes `$env:PROJECT_DIR = (Get-Location).Path`. Si ya existe un `.env` válido, se conserva; revisa sus opciones antes de usarlo en una instalación existente.
- `restart-server.ps1` también requiere `PROJECT_DIR`, `PYTHON` y, si cambiaste el puerto, `PORT` para apuntar a tu instalación. Consulta [actualizar una instalación existente](#actualizar-instalacion).

### 🍎 macOS

Instala Git y Python 3.12 o superior mediante tu método habitual. Después sigue los comandos de Linux **desde `git clone`**, sin ejecutar los comandos `apt`. La creación del entorno, el `.env` y el arranque con `python run.py` son iguales. Esta revisión verificó Windows y Ubuntu; no se ejecutó una instalación en macOS.

### Verificación de estas instrucciones

Revisión del 1 de diciembre de 2026, con entornos virtuales aislados y únicamente las dependencias de producción:

| Entorno probado | Resultado |
|---|---|
| Windows, Python 3.14.4 | Instalación de dependencias y `pip check`, creación de `.env`, arranque, SQLite, `/api/health` y asistente inicial correctos. |
| Ubuntu 24.04 sobre WSL, Python 3.12.3 | Las mismas comprobaciones correctas, utilizando los comandos de configuración de Linux. |
| Docker | Configuración Compose revisada; no se ejecutó un contenedor en esta revisión. |

### Solución de problemas de instalación

| Mensaje o síntoma | Qué revisar |
|---|---|
| `git` o `py` no se reconoce en Windows | Instala Git/Python y abre una terminal nueva; comprueba `git --version` y `py -3 --version`. |
| `externally-managed-environment` en Linux | Crea y utiliza `venv`; no instales paquetes en el Python del sistema. |
| `ensurepip` no está disponible | Instala el paquete `python3-venv` correspondiente al intérprete utilizado. |
| Falta `greenlet` o un módulo de la aplicación | Vuelve a instalar el `requirements.txt` actualizado con el Python de `venv`. SQLAlchemy se instala con su extra `asyncio`. |
| `.env` ya existe | Conserva el archivo; no repitas el comando de creación ni cambies la clave al reiniciar. |
| El puerto está ocupado | Detén la otra instancia o cambia `PORT` y `CORS_ORIGINS` en `.env`; usa el nuevo puerto para abrir el panel y comprobar health. |
| Error de escritura en `data/` | Ejecuta el proceso con un usuario que tenga permisos sobre su directorio de datos. |

### 🔐 Primer inicio y acceso desde otros equipos

- La primera visita abre el asistente de administrador; la base SQLite y sus migraciones se preparan automáticamente al arrancar.
- Las instrucciones anteriores escuchan en `127.0.0.1`: solo el equipo local puede conectarse. Para acceso por LAN, cambia `HOST=0.0.0.0` en `.env`, ajusta `CORS_ORIGINS` y permite el puerto únicamente en la red prevista.
- `SECRET_KEY` firma las sesiones: consérvala al actualizar. `.env.example` documenta opciones adicionales; no publiques tu archivo `.env`.
- Para ejecución permanente, utiliza un servicio de sistema o Docker. El arranque en terminal se detiene al cerrar la sesión.

---

## 🐳 Despliegue con Docker

Utiliza el [docker-compose.yml](../docker-compose.yml) incluido en el repositorio. Desde la carpeta del proyecto, prepara primero el `.env` con una de las instrucciones anteriores: para generar la clave basta Python, sin instalar las dependencias de la aplicación. Compose lee `SECRET_KEY` y `UPTIME_ENV` de ese archivo.

```bash
docker compose version
docker compose up -d --build
docker compose ps
docker compose logs --tail=50 uptime-aurora
```

Estos comandos son iguales en Linux y PowerShell. El contenedor escucha en el puerto 3001 y conserva SQLite en `./data`. Comprueba `http://localhost:3001/api/health` y abre `http://localhost:3001`.

El archivo Compose incluido publica `3001:3001` y configura `HOST=0.0.0.0` **dentro del contenedor**, independientemente del valor de `HOST` en `.env`. Si necesitas limitar el acceso al equipo local, cambia el mapeo a `127.0.0.1:3001:3001`.

No pegues claves de ejemplo en el YAML: el Compose incluido requiere `SECRET_KEY` y la aplicación valida su fortaleza en producción. En Linux, si un volumen existente causa `Permission denied`, revisa que el usuario del contenedor tenga escritura en `./data`; evita resolverlo con permisos globales de escritura.

Para detener los contenedores sin borrar los datos:

```bash
docker compose down
```

---


## Actualización

<a id="actualizar-instalacion"></a>
### Actualizar una instalación existente

Antes de actualizar, exporta la configuración desde la aplicación y respalda la base de datos con el servicio detenido. Conserva `.env`, la clave secreta y `data/`. Ejecuta `git status` y resuelve cambios locales antes de actualizar; no utilices un reinicio destructivo del repositorio.

**Windows (PowerShell, en la carpeta del proyecto):**

```powershell
git pull --ff-only origin main
.\venv\Scripts\python.exe -m pip install -r requirements.txt
$env:PROJECT_DIR = (Get-Location).Path
$env:PYTHON = (Resolve-Path .\venv\Scripts\python.exe).Path
$env:PORT = '3001' # Usa el puerto real de tu .env si es distinto.
.\restart-server.ps1
```

El script reinicia el proceso que escucha en ese puerto y guarda el log en `data/server.log`; comprueba que ese puerto pertenezca a Aurora. Si ejecutas la aplicación en primer plano, detén ese proceso con Ctrl+C y vuelve a arrancarlo con el intérprete del entorno, sin usar el script.

**Linux (instalación systemd del ejemplo):**

```bash
sudo systemctl stop uptime-aurora
sudo -u aurora git -C /opt/uptime-aurora pull --ff-only origin main
sudo -u aurora /opt/uptime-aurora/venv/bin/python -m pip install -r /opt/uptime-aurora/requirements.txt
sudo systemctl start uptime-aurora
curl --fail http://127.0.0.1:3001/api/health
```

Si usas Docker, actualiza el código y ejecuta `docker compose up -d --build`. Verifica siempre `/api/health` y conserva la copia de respaldo hasta confirmar el arranque.

El script `tools/create-production-env.ps1` sigue disponible para preparar el entorno de producción. No se necesita registrar un runner ni configurar variables de Actions para desplegar manualmente.

---

