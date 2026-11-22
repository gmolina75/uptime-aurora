<div align="center">

# Uptime Aurora

### Tus servicios, siempre a la vista.

Monitoreo de disponibilidad, alertas y páginas de estado en tu propia infraestructura.

**Código abierto · Licencia MIT · Backend en Python · Desarrollado por Giancarlo Molina**

<br/>

[![Python](https://img.shields.io/badge/Python-3.10%20%7C%203.11%20%7C%203.12%20%7C%203.13%20%7C%203.14-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-005571?style=for-the-badge&logo=fastapi)](https://fastapi.tiangolo.com/)
[![SQLite WAL](https://img.shields.io/badge/SQLite-WAL%20Async-003B57?style=for-the-badge&logo=sqlite&logoColor=white)](https://www.sqlite.org/)
[![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-emerald?style=for-the-badge)](LICENSE)
[![Version](https://img.shields.io/badge/Versión-2.11.3-cyan?style=for-the-badge)](CHANGELOG.md)
[![CI](https://github.com/gmolina75/uptime-aurora/actions/workflows/ci.yml/badge.svg)](https://github.com/gmolina75/uptime-aurora/actions/workflows/ci.yml)
[![Deploy](https://github.com/gmolina75/uptime-aurora/actions/workflows/deploy.yml/badge.svg)](https://github.com/gmolina75/uptime-aurora/actions/workflows/deploy.yml)

<br/>

[Características](#-características-principales) •
[Inicio Rápido](#-inicio-rápido) •
[Despliegue con Docker](#-despliegue-con-docker) •
[Tipos de Monitores](#-tipos-de-monitores-soportados) •
[Notificaciones](#-canales-de-notificación) •
[API REST & WebSockets](#-api-rest-y-websockets) •
[Páginas de Estado](#-páginas-de-estado-públicas) •
[Changelog](CHANGELOG.md)

</div>

---

## Conoce Aurora de un vistazo

![Demo interactiva de Uptime Aurora con selección de servicios, métricas y simulación de incidencias](docs/assets/aurora-demo.png)

*Captura de la demo de la landing. Servicios, disponibilidad y latencias ficticios.*

| Monitorea | Recibe alertas | Comparte el estado |
|---|---|---|
| HTTP(s), puertos TCP/UDP, Ping, DNS, palabras clave y Push. | Discord, Slack, Telegram, Webhooks, correo SMTP y MQTT. | Páginas públicas personalizables, incidentes y avisos de mantenimiento. |

| Para tu operación | Para tu equipo | En tu infraestructura |
|---|---|---|
| Métricas de 24 h, 7 y 30 días; latencia p50/p95, certificados SSL, mapa y retención de historial. | Usuarios y administradores, registro de auditoría, español e inglés, temas claro y oscuro. | Python o Docker; SQLite o PostgreSQL; API REST, WebSockets y configuración exportable en JSON. |

### Explora antes de instalar

La [landing](landingpage/uptimeaurora.html) se distribuye en un único `uptimeaurora.html`, con CSS, JavaScript, fuentes e iconos incrustados. Incluye una demo navegable y una guía visual para crear tu primer monitor. Puedes filtrar servicios, simular una caída, pausar un monitor y añadir un ejemplo HTTP(s).

Para abrirla localmente:

```bash
python -m http.server 3002 --directory landingpage
```

Visita [http://localhost:3002/uptimeaurora.html](http://localhost:3002/uptimeaurora.html). La demo usa datos temporales en el navegador; no realiza comprobaciones de red ni envía alertas.

**¿Quieres empezar con la aplicación?** Sigue el [inicio rápido](#-inicio-rápido), el [despliegue con Docker](#-despliegue-con-docker) o la [guía de producción](docs/deployment.md).

---

<details>
<summary><strong>Índice de instalación y documentación técnica</strong></summary>

## 📖 Tabla de Contenidos

1. [Visión General & Filosofía](#-visión-general--filosofía)
2. [Características Principales](#-características-principales)
3. [Arquitectura del Sistema](#-arquitectura-del-sistema)
4. [Requisitos Previos](#-requisitos-previos)
5. [Inicio Rápido (Local)](#-inicio-rápido)
6. [Despliegue con Docker y Docker Compose](#-despliegue-con-docker)
7. [Tipos de Monitores Soportados](#-tipos-de-monitores-soportados)
   - [HTTP(s) & Keyword & SSL](#1-https--keyword--expiración-ssl)
   - [TCP Port](#2-tcp-port)
   - [Ping (ICMP / Socket Ping)](#3-ping-icmp--socket-fallback)
   - [DNS Resolution](#4-resolución-dns)
   - [Push Monitor (Heartbeat Inverso)](#5-push-monitor-heartbeat-inverso)
8. [Canales de Notificación](#-canales-de-notificación)
9. [Páginas de Estado Públicas & Incidentes](#-páginas-de-estado-públicas)
10. [API REST y WebSockets en Tiempo Real](#-api-rest-y-websockets)
11. [Copias de Seguridad (Backup & Restore)](#-copias-de-seguridad-backup--restore)
12. [Variables de Entorno](#-variables-de-entorno)
13. [Despliegue en Producción (Nginx + Systemd)](#-despliegue-en-producción)
14. [CI/CD con GitHub Actions (Auto-Deploy)](#-cicd-con-github-actions-auto-deploy)
15. [Suite de Pruebas Automatizadas](#-suite-de-pruebas)
16. [Estructura del Proyecto](#-estructura-del-proyecto)
17. [Documentación Técnica Detallada](#-documentación-técnica-detallada)
18. [Changelog](CHANGELOG.md)
19. [Licencia](#-licencia)
20. [Autoría y comunidad](#autoría-y-comunidad)
21. [Aviso Legal y Descargo de Responsabilidad](#-aviso-legal-y-descargo-de-responsabilidad)

---

</details>

## 🎯 Visión General & Filosofía

**Uptime Aurora** nace para ofrecer una alternativa nativa en Python que replique la experiencia de usuario, reactividad y elegancia de **Uptime Kuma**, eliminando la necesidad del ecosistema Node.js / Vue build chains en entornos donde Python es el estándar de infraestructura.

Construido sobre **FastAPI**, **Asyncio** y **SQLAlchemy Async**, Uptime Aurora combina la facilidad de despliegue de un único comando (`python run.py`) con un motor de comprobaciones concurrentes. La capacidad depende de los recursos del servidor, los intervalos y el tipo de monitor.

---

## ✨ Características Principales

- **⚡ Motor Asíncrono de Ultra Alto Rendimiento:** Monitoreo concurrente no bloqueante mediante corrutinas de `asyncio` y `aiohttp`.
- **📊 Interfaz Reactiva y Pulida:**
  - Modo Oscuro nativo con soporte para Modo Claro.
  - Barras interactivas de **Heartbeats** (últimos 60 pings) con tooltips que detallan latencia, fecha y mensajes de error.
  - Gráfico de latencia en tiempo real interactivo impulsado por **Chart.js**.
  - Filtro y búsqueda instantánea de monitores por nombre, URL o estado.
- **🔄 Conexión Bidireccional WebSocket:** Actualización en vivo de métricas y estados sin recargar la página.
- **🌐 6 Tipos de Monitores:** HTTP(s), TCP Port, Ping (ICMP/TCP fallback), DNS, Búsqueda de palabras clave (*Keyword*) y Push (Heartbeat pasivo).
- **🔒 Monitoreo de Certificados SSL:** Detección automática y cuenta regresiva de días restantes de validez del certificado TLS/SSL.
- **📢 Múltiples Canales de Notificación:** Alertas instantáneas a Discord, Slack, Telegram, Webhooks genéricos, Correo SMTP y MQTT con botón de prueba interactivo.
- **📄 Páginas de Estado Públicas:** Generación de páginas públicas accesibles en `/status/<slug>` con temas personalizables, CSS personalizado y módulos de incidencias activas.
- **📝 Gestión de Incidentes:** Publicación de avisos de mantenimiento y caídas programadas.
- **💾 Copias de Seguridad en 1 Clic:** Exportación e importación de la configuración completa en JSON.
- **🛡️ Autenticación y Seguridad:** Hash seguro de contraseñas con **Bcrypt** y tokens **JWT (JSON Web Tokens)**.

---

## 🏗️ Arquitectura del Sistema

```
                      +------------------------------------------+
                      |           Frontend SPA Dashboard         |
                      |  (HTML5 + Tailwind CSS + Chart.js + JS)  |
                      +--------------------+---------------------+
                                           |
                                 REST API  |  WebSockets (/api/ws)
                                           v
+-----------------------------------------------------------------------------------+
|                                  FASTAPI SERVER                                   |
|                                                                                   |
|  +--------------------+  +----------------------+  +---------------------------+  |
|  |   Auth & Security  |  |    REST API Routes   |  |   WebSocket Manager       |  |
|  |   (JWT + Bcrypt)   |  | (Monitors, Heartbeat)|  |   (Live Broadcasts)       |  |
|  +--------------------+  +----------------------+  +---------------------------+  |
|                                                                                   |
|  +-----------------------------------------------------------------------------+  |
|  |                       ASYNC MONITOR SCHEDULER                               |  |
|  |   +-----------------+  +-----------------+  +----------------------------+  |  |
|  |   | HTTP/SSL Engine |  | TCP Port Engine |  | Ping / DNS Resolution Engine|  |  |
|  |   +-----------------+  +-----------------+  +----------------------------+  |  |
|  +-----------------------------------------------------------------------------+  |
+-----------------------------------------------------------------------------------+
             |                                              |
             v                                              v
+-----------------------------+               +-------------------------------------+
|    SQLAlchemy Async Engine  |               |       NOTIFIER DISPATCHER           |
|    SQLite (WAL Mode)        |               | (Discord, Telegram, Slack, Webhook) |
+-----------------------------+               +-------------------------------------+
```

---

## 🛠️ Requisitos Previos

- **Python:** 3.10 o superior (Probado en 3.10, 3.11, 3.12, 3.13 y 3.14).
- **Sistema Operativo:** Linux, macOS o Windows.
- **Opcional:** Docker & Docker Compose.

---

## 🚀 Inicio Rápido

### 1. Clonar el repositorio y acceder al directorio

```bash
git clone https://github.com/gmolina75/uptime-aurora.git
cd uptime-aurora
```

### 2. Crear un entorno virtual (Recomendado)

```bash
# En Linux / macOS
python3 -m venv venv
source venv/bin/activate

# En Windows (PowerShell)
python -m venv venv
.\venv\Scripts\Activate.ps1
```

### 3. Instalar las dependencias

```bash
pip install -r requirements.txt
```

### 4. Ejecutar la aplicación

```bash
python run.py
```

### 5. Acceder al Dashboard

Abre tu navegador en:
👉 **[http://localhost:3001](http://localhost:3001)**

> *En el primer inicio, se presentará automáticamente el asistente de configuración para crear la cuenta de administrador.*

---

## 📋 Instrucciones de Instalación por Sistema Operativo

> **Requisitos:** Python 3.10+ y pip.

### 🐧 Linux (Ubuntu/Debian)

```bash
# 1. Instalar Python 3 y pip
sudo apt update && sudo apt install -y python3 python3-pip python3-venv

# 2. Clonar el repositorio
git clone https://github.com/gmolina75/uptime-aurora.git
cd uptime-aurora

# 3. Crear entorno virtual
python3 -m venv venv
source venv/bin/activate

# 4. Instalar dependencias
pip install -r requirements.txt

# 5. Generar SECRET_KEY (imprescinding)
export SECRET_KEY=$(openssl rand -hex 64)

# 6. Ejecutar
python run.py
# Acceder: http://localhost:3001
```

### 🍎 macOS (Apple Silicon / Intel)

```bash
# 1. Instalar Homebrew (si no lo tienes)
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# 2. Instalar Python 3
brew install python@3.12  # o python@3.11/3.13 según prefieras

# 3. Clonar el repositorio
git clone https://github.com/gmolina75/uptime-aurora.git
cd uptime-aurora

# 4. Crear entorno virtual
python3 -m venv venv
source venv/bin/activate

# 5. Instalar dependencias
pip install -r requirements.txt

# 6. Generar SECRET_KEY
export SECRET_KEY=$(openssl rand -hex 64)

# 7. Ejecutar
python run.py
# Acceder: http://localhost:3001
```

### 🪟 Windows

#### Método 1: PowerShell (Recomendado)

```powershell
# 1. Clonar el repositorio
git clone https://github.com/gmolina75/uptime-aurora.git
Set-Location uptime-aurora

# 2. Crear entorno virtual
python -m venv venv
.\venv\Scripts\Activate.ps1

# 3. Instalar dependencias
pip install -r requirements.txt

# 4. Generar SECRET_KEY (en PowerShell)
$env:SECRET_KEY = (openssl rand -hex 64)

# 5. Ejecutar
python run.py
# Acceder: http://localhost:3001
```

#### Método 2: Script de instalación automático

```powershell
# Descargar y ejecutar el script de instalación
Invoke-WebRequest -Uri "https://github.com/gmolina75/uptime-aurora/raw/main/tools/install-windows.ps1" -OutFile "install.ps1"
.\install.ps1
```

### 🐳 Alternativa: Docker (Todos los OS)

```bash
# Generar SECRET_KEY
export SECRET_KEY=$(openssl rand -hex 64)

# Ejecutar con Docker Compose
git clone https://github.com/gmolina75/uptime-aurora.git
cd uptime-aurora
docker compose up -d
# Acceder: http://localhost:3001
```

### 🔐 Primer Inicio

En el primer acceso a `http://localhost:3001`, se mostrará automáticamente el **asistente de configuración** para crear la cuenta de administrador.

---

## 🐳 Despliegue con Docker

### Opción A: Docker Compose (Recomendado)

Crea un archivo `docker-compose.yml` o utiliza el incluido en el repositorio:

```yaml
version: '3.8'

services:
  uptime-aurora:
    build: .
    image: uptime-aurora:latest
    container_name: uptime-aurora
    restart: always
    ports:
      - "3001:3001"
    volumes:
      - ./data:/app/data
    environment:
      - PORT=3001
      - HOST=0.0.0.0
      - DATA_DIR=/app/data
      - SECRET_KEY=tu-clave-secreta-super-segura-en-produccion
```

Inicia el contenedor en segundo plano:

```bash
docker-compose up -d
```

### Opción B: Docker CLI Directo

```bash
# Construir la imagen
docker build -t uptime-aurora .

# Ejecutar el contenedor
docker run -d \
  --name uptime-aurora \
  -p 3001:3001 \
  -v $(pwd)/data:/app/data \
  -e SECRET_KEY="clave-segura" \
  --restart always \
  uptime-aurora
```

---

## 🌐 Tipos de Monitores Soportados

### 1. HTTP(s) / Keyword / Expiración SSL
- **Métodos HTTP:** `GET`, `POST`, `HEAD`, `PUT`, `PATCH`, `DELETE`.
- **Códigos de estado aceptados:** Rangos flexibles como `200-299`, `200,301,302` o `200-399`.
- **Cabeceras y Cuerpo:** Soporte completo de cabeceras JSON personalizadas (`Authorization`, `User-Agent`, etc.) y payload body.
- **Búsqueda de palabras clave (*Keyword*):** Comprueba que una palabra o frase específica esté presente en la respuesta del servidor.
- **Certificados SSL:** Inspecciona la validez del certificado TLS y alerta si está próximo a vencer.

### 2. TCP Port
- Comprueba si un puerto TCP está abierto y aceptando conexiones en un host o IP remota (ej. puertos `22` (SSH), `3306` (MySQL), `5432` (PostgreSQL), `6379` (Redis)).

### 3. Ping (ICMP / Socket Fallback)
- Mide la latencia de red en milisegundos mediante paquetes ICMP directos (`ping`).
- Dispone de fallback automático mediante socket TCP si el entorno restringe privilegios ICMP.

### 4. Resolución DNS
- Valida la resolución de nombres en servidores DNS.
- Soporta registros: **A**, **AAAA**, **CNAME**, **MX**, **TXT**.
- Permite especificar servidores DNS personalizados (ej. `1.1.1.1`, `8.8.8.8`, o DNS interno corporativo).

### 5. Push Monitor (Heartbeat Inverso)
Ideal para tareas en segundo plano, respaldos, scripts de mantenimiento y daemons que no exponen puertos. Cada monitor push genera una URL única:

```
http://tu-servidor:3001/api/push/<push_token>?status=up&msg=BackupOK&ping=12.5
```

#### Ejemplos de Integración:

**En Bash / Crontab:**
```bash
0 2 * * * /scripts/backup.sh && curl -fsS "http://localhost:3001/api/push/TU_TOKEN_AQUI?status=up&msg=Backup+OK" || curl -fsS "http://localhost:3001/api/push/TU_TOKEN_AQUI?status=down&msg=Backup+Failed"
```

**En Python:**
```python
import httpx

try:
    ejecutar_tarea_pesada()
    httpx.get("http://localhost:3001/api/push/TU_TOKEN_AQUI", params={"status": "up", "msg": "Tarea completada"})
except Exception as e:
    httpx.get("http://localhost:3001/api/push/TU_TOKEN_AQUI", params={"status": "down", "msg": str(e)})
```

---

## 📢 Canales de Notificación

Uptime Aurora despacha notificaciones automáticas ante transiciones de estado (`UP` ➡️ `DOWN` y `DOWN` ➡️ `UP`):

| Proveedor | Parámetros Requeridos | Características |
|---|---|---|
| **Discord** | `Webhook URL` | Embeds con código de color (verde/rojo), nombre de servicio, URL, latencia y detalles del error. |
| **Slack** | `Webhook URL` | Formato de tarjeta con adjuntos de estado y tiempos de respuesta. |
| **Telegram** | `Bot Token`, `Chat ID` | Mensajes HTML con emojis de estado, botón **Auto-detect Chat ID** y soporte de `message_thread_id` (foros/temas). |
| **Webhook Genérico** | `URL` | Payload JSON con información completa del monitor y evento para integración con sistemas propios. |
| **Email (SMTP)** | `Host`, `Port`, `User`, `Password`, `To Email` | Correo electrónico con plantilla HTML profesional y soporte TLS/STARTTLS. |
| **MQTT** | Broker, puerto, topic, credenciales opcionales y QoS | Publicación de alertas en JSON, con opción de TLS. |
| **MQTT Broker** | `Host`, `Port`, `Topic` | Publica alertas en formato JSON en el topic configurado, con autenticación opcional, QoS 0-2 y soporte TLS. |

---

## 📄 Páginas de Estado Públicas

Crea tantas páginas de estado públicas como necesites desde el botón **Status Pages**:

- **Ruta Personalizada:** Accesibles directamente en `/status/<slug>` (ej. `/status/produccion`).
- **Control de Visibilidad:** Elige qué monitores mostrar públicamente o muestra todos automáticamente.
- **Anuncios de Incidentes:** Publica incidencias activas, trabajos de mantenimiento planificados y mensajes informativos con estilos diferenciados (*Info*, *Warning*, *Danger*, *Primary*).
- **Personalización Visual:** Soporte para modo oscuro/claro y campo de **CSS Personalizado** para adaptar colores y estilos a la identidad de tu marca.

---

## 🔌 API REST y WebSockets

Uptime Aurora incluye una API REST completa documentada automáticamente con Swagger UI y OpenAPI:

- **Documentación Interactiva:** `http://localhost:3001/docs`
- **Especificación OpenAPI (Redoc):** `http://localhost:3001/redoc`

### Principales Endpoints REST:

| Método | Endpoint | Descripción | Autenticación |
|---|---|---|---|
| `GET` | `/api/auth/setup-check` | Verifica si se requiere el asistente inicial | Pública |
| `POST` | `/api/auth/setup` | Crea el administrador inicial | Pública |
| `POST` | `/api/auth/login` | Inicia sesión y retorna token JWT | Pública |
| `GET` | `/api/health` | Health-check de liveness/readiness (DB incluida) | Pública |
| `GET` | `/api/monitors` | Lista todos los monitores con pings y estadísticas | JWT |
| `POST` | `/api/monitors` | Crea un nuevo monitor y lo agenda | JWT |
| `GET` | `/api/monitors/{id}` | Obtiene los detalles de un monitor | JWT |
| `PUT` | `/api/monitors/{id}` | Modifica la configuración de un monitor | JWT |
| `DELETE` | `/api/monitors/{id}` | Elimina un monitor y su historial | JWT |
| `POST` | `/api/monitors/{id}/pause` | Pausa las comprobaciones de un monitor | JWT |
| `POST` | `/api/monitors/{id}/resume` | Reanuda las comprobaciones de un monitor | JWT |
| `POST` | `/api/monitors/{id}/check` | Ejecuta un chequeo manual inmediato | JWT |
| `GET` | `/api/push/{push_token}` | Registra un heartbeat de tipo Push | Pública |
| `GET` | `/api/heartbeats/{id}/stats` | Métricas de disponibilidad 24h, 30d y promedio | JWT |
| `GET` | `/api/status-pages/public/{slug}` | Datos JSON para la página de estado pública | Pública |
| `GET` | `/api/notifications/telegram/get-updates` | Auto-detecta el Chat ID del bot (getUpdates) | JWT |
| `POST` | `/api/monitors/{id}/clear-heartbeats` | Borra el historial de pings de un monitor | JWT |
| `GET/POST` | `/api/incidents` | CRUD de incidentes / anuncios | JWT |
| `GET/POST` | `/api/settings` | Configuración del sistema (clave/valor) | JWT |
| `GET` | `/api/backup/export` | Descarga copia de seguridad en JSON | JWT |
| `POST` | `/api/backup/import` | Restaura configuración desde un archivo JSON | JWT |
| `GET` | `/api/ws` | WebSocket en tiempo real (heartbeats, status changes) | Pública* |

<small>*El WebSocket no exige token; los datos sensibles llegan solo vía las rutas JWT.</small>

### WebSocket en Tiempo Real (`/api/ws`)

Los clientes se conectan a `ws://localhost:3001/api/ws` para recibir eventos en vivo:

```json
{
  "event": "heartbeat",
  "data": {
    "id": 142,
    "monitor_id": 3,
    "status": 1,
    "msg": "HTTP 200 OK",
    "ping": 24.8,
    "timestamp": "2026-08-27T10:15:30Z",
    "cert_expiry_days": 85
  }
}
```

---

## 💾 Copias de Seguridad (Backup & Restore)

1. Abre el panel de **Settings & Backup** en la esquina superior derecha.
2. Haz clic en **Export JSON Backup** para descargar un archivo `.json` que contiene todos los monitores, canales de notificación, páginas de estado e incidencias.
3. Para restaurar en otra máquina o servidor, utiliza el botón **Import JSON Backup**.

---

## ⚙️ Variables de Entorno

Puedes configurar Uptime Aurora mediante variables de entorno o un archivo `.env`:

| Variable | Tipo | Valor por Defecto | Descripción |
|---|---|---|---|
| `PORT` | `int` | `3001` | Puerto en el que escucha el servidor HTTP/WS. |
| `HOST` | `string` | `0.0.0.0` | Dirección IP de enlace de la aplicación. |
| `DATA_DIR` | `string` | `./data` | Directorio de almacenamiento de la base de datos SQLite. |
| `SECRET_KEY` | `string` | `uptime-aurora-insecure...` | Clave criptográfica para la firma de tokens JWT. |

---

## 🌐 Despliegue en Producción

### 1. Configuración de Nginx (Reverse Proxy con WebSockets)

```nginx
server {
    listen 80;
    server_name status.tudominio.com;

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        
        # Soporte para WebSockets
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

### 2. Servicio Systemd (`/etc/systemd/system/uptime-aurora.service`)

```ini
[Unit]
Description=Uptime Aurora Monitoring Service
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/opt/uptime-aurora
ExecStart=/opt/uptime-aurora/venv/bin/python run.py
Restart=always
RestartSec=5
Environment="PORT=3001"
Environment="DATA_DIR=/opt/uptime-aurora/data"
Environment="SECRET_KEY=clave_de_produccion_super_secreta"

[Install]
WantedBy=multi-user.target
```

Activar e iniciar el servicio:
```bash
sudo systemctl daemon-reload
sudo systemctl enable --now uptime-aurora
```

---

## 🤖 CI/CD con GitHub Actions (Auto-Deploy)

El repositorio incluye dos pipelines de **GitHub Actions** listos para usar. Cuando publicas cambios en `main`, se ejecutan de forma automática: primero la **CI** (tests), y al mismo tiempo el **deploy** a tu servidor de producción.

### Pipeline 1 — CI (`ci.yml`)

- **Se ejecuta** en cada `push` a `main` y en cada pull request.
- **Funciona en la nube de GitHub** (no necesita configuración previa).
- Instala dependencias y ejecuta los tests en **Python 3.11 y 3.12** (`python -m pytest -q`).

### Pipeline 2 — Deploy (`deploy.yml`)

- **Se ejecuta** en cada `push` a `main`, o manualmente con el botón **Run workflow** en GitHub.
- **Corre en un runner self-hosted** de tu servidor Windows (etiquetas `self-hosted`, `prod`).
- Pasos automatizados:
  1. Sincroniza el código con `origin/main` (clona la primera vez, luego `fetch + reset --hard`).
  2. Genera un **`.env` de producción con `SECRET_KEY` aleatoria** la primera vez (si ya existe, lo conserva).
  3. Instala dependencias con `pip install -r requirements.txt`.
  4. Reinicia el servidor con `restart-server.ps1` y comprueba el **health check** (`/api/health`).

### Configurar tu servidor Windows (una sola vez)

El runner se instala **en el servidor de producción**, no en tu máquina de desarrollo. Desde la consola del servidor (como Administrador):

```powershell
# 1) Genera el token de registro (expira en 1 hora) desde TU máquina de desarrollo:
gh api -X POST repos/gmolina75/uptime-aurora/actions/runners/registration-token --jq .token

# 2) En el SERVIDOR, ejecuta el script de instalación automática:
powershell -NoProfile -ExecutionPolicy Bypass -File C:\uptime-aurora\tools\remote-runner-setup.ps1 -Token "<TOKEN>"
```

O manualmente:

```powershell
# a) Descargar el runner (sustituye <VERSION> por la última de
#    https://github.com/actions/runner/releases, p.ej. 2.323.0)
cd C:\
Invoke-WebRequest -Uri "https://github.com/actions/runner/releases/download/v<VERSION>/actions-runner-win-x64-<VERSION>.zip" -OutFile runner.zip
Expand-Archive -Path runner.zip -DestinationPath C:\actions-runner -Force

# b) Registrar el runner (genera el TOKEN en GitHub: Settings → Actions → Runners → New)
cd C:\actions-runner
.\config.cmd --url https://github.com/gmolina75/uptime-aurora --token <TOKEN> --name <NombreServidor> --labels self-hosted,prod --work _work

# c) Arrancarlo en la sesión actual (verificación rápida)
.\run.cmd
#    ...o instalarlo como servicio Windows para que arranque solo:
.\svc.cmd install --service-name "GitHub Action Runner (Uptime Aurora)"
```

> ⚠️ **Importante**: el runner debe quedar **`Online`** y con las etiquetas `self-hosted` y `prod`, o el job de deploy no encontrará dónde ejecutarse.

### Variables del repositorio (GitHub → Settings → Secrets and variables → Actions)

El workflow usa **Variables** (no secrets) con estos valores por defecto; créalas solo si quieres personalizarlas:

| Variable | Default | Descripción |
|---|---|---|
| `PROJECT_DIR` | `C:\uptime-aurora` | Carpeta del código en el servidor |
| `PYTHON` | `python` | Comando de Python en el servidor |
| `PORT` | `3001` | Puerto de la aplicación |

### Secrets del repositorio

No hace falta crear ningún secret: el workflow usa el `GITHUB_TOKEN` automático que GitHub inyecta en cada job para clonar el repositorio privado.

### Scripts de utilidad en `tools/`

| Script | Uso |
|---|---|
| `tools/remote-runner-setup.ps1` | Instala y registra el self-hosted runner en el servidor automáticamente (descarga la última versión, configura etiquetas `prod,self-hosted`, añade autostart en el arranque de sesión) |
| `tools/create-production-env.ps1` | Genera un `.env` de producción con `SECRET_KEY` aleatoria segura en `C:\uptime-aurora\.env` |

---

## 🧪 Suite de Pruebas

El proyecto cuenta con una cobertura completa de pruebas automatizadas que validan motores de chequeo, hashing seguro, tokens JWT, operaciones CRUD, notificaciones, endpoints push y páginas de estado:

```bash
python -m pytest -v
```

La suite cubre autenticación, monitores, notificaciones, páginas de estado, mantenimiento, permisos, auditoría y otras funciones. Los tests utilizan una base de datos temporal.

```text
51 passed
```

Resultado verificado durante la actualización a la versión 2.11.1; el tiempo de ejecución depende del entorno.

> 🔧 Los tests corren contra una **base de datos temporal aislada**
> (`tests/conftest.py`), por lo que nunca contaminan tu `data/`
> con datos de prueba.

---

## 📂 Estructura del Proyecto

```
uptime-aurora/
├── app/
│   ├── api/                     # Routers de la API REST y WebSockets
│   │   ├── auth.py              # Login, registro y verificación inicial
│   │   ├── monitors.py          # CRUD de monitores y push endpoints
│   │   ├── heartbeats.py        # Métricas, historial y porcentajes de uptime
│   │   ├── notifications.py     # Canales de alerta y pruebas
│   │   ├── status_pages.py      # Páginas de estado públicas y privadas
│   │   ├── incidents.py         # Anuncios y gestión de incidentes
│   │   ├── settings.py          # Configuración y backup import/export
│   │   └── ws.py                # Servidor WebSocket en vivo
│   ├── core/                    # Lógica central del sistema
│   │   ├── dependencies.py      # Inyección de dependencias y validación JWT
│   │   ├── security.py          # Hashing Bcrypt y generación de tokens
│   │   └── ws_manager.py        # Gestor de conexiones WebSocket y broadcast
│   ├── models/                  # Modelos relacionales de SQLAlchemy
│   │   ├── user.py              # Usuarios administradores
│   │   ├── monitor.py           # Configuración de servicios monitorizados
│   │   ├── heartbeat.py         # Historial de pings y estados
│   │   ├── notification.py      # Proveedores de alertas
│   │   ├── status_page.py       # Páginas de estado
│   │   ├── incident.py          # Registro de incidentes
│   │   └── setting.py           # Parámetros clave-valor
│   ├── schemas/                 # Validación de esquemas Pydantic V2
│   ├── services/                # Motores de ejecución en segundo plano
│   │   ├── checker.py           # Chequeadores HTTP, Port, Ping, DNS, SSL
│   │   ├── scheduler.py         # Programador de tareas asíncronas
│   │   └── notifier.py          # Despachadores de Discord, Slack, Telegram, SMTP
│   ├── static/                  # Recursos estáticos
│   │   ├── css/style.css        # Estilos, animaciones y barras de heartbeat
│   │   ├── js/app.js            # Lógica SPA, WebSocket client y Chart.js
│   │   └── favicon.svg          # Logotipo vectorial
│   ├── templates/               # Plantillas HTML Jinja2
│   │   ├── index.html           # Panel de control SPA principal
│   │   └── status_page.html     # Vista pública de página de estado
│   ├── config.py                # Configuración global y rutas
│   ├── database.py              # Motor Async SQLAlchemy y SQLite WAL
│   └── main.py                  # Punto de entrada de la aplicación FastAPI
├── tests/                       # Suite de pruebas con Pytest
├── Dockerfile                   # Imagen para despliegue en contenedor
├── docker-compose.yml           # Archivo de orquestación Docker
├── run.py                       # Script ejecutable de inicio
├── requirements.txt             # Dependencias del proyecto
└── README.md                    # Documentación del proyecto
```

---

## 📖 Documentación Técnica Detallada

La documentación profunda del proyecto vive en [docs/](docs/):

| Documento | Contenido |
|---|---|
| [docs/architecture.md](docs/architecture.md) | Arquitectura interna, concurrencia, flujo de una comprobación, WebSockets y seguridad. |
| [docs/api-reference.md](docs/api-reference.md) | Referencia completa de la API REST y WebSockets con ejemplos request/response. |
| [docs/data-model.md](docs/data-model.md) | Esquema SQLite: tablas, columnas, relaciones y nota de timezone naive/aware. |
| [docs/checks.md](docs/checks.md) | El motor de chequeos HTTP/SSL, TCP, Ping, DNS y Push + lógica de reintentos. |
| [docs/notifications.md](docs/notifications.md) | Configuración y payloads de Discord, Slack, Telegram, Webhook y SMTP. |
| [docs/telegram-setup.md](docs/telegram-setup.md) | Guía paso a paso para configurar el bot de Telegram y auto-detectar el Chat ID. |
| [docs/deployment.md](docs/deployment.md) | Despliegue (Docker, Nginx + Systemd), variables de entorno y hardening. |
| [docs/development.md](docs/development.md) | Guía de desarrollo: estructura, tests y cómo extender monitores/notificadores. |

---

## Autoría y comunidad

**Giancarlo Molina** — creador de Uptime Aurora.

El proyecto se comparte con la comunidad para que puedas probarlo, estudiar su funcionamiento, adaptarlo y contribuir a su evolución.

- **Código y versiones:** [gmolina75/uptime-aurora](https://github.com/gmolina75/uptime-aurora).
- **Reportar un problema o proponer una mejora:** [abrir un issue](https://github.com/gmolina75/uptime-aurora/issues).
- **Contribuir con código o documentación:** revisa la [guía de desarrollo](docs/development.md) y envía un pull request.
- **Inspiración:** [Uptime Kuma](https://github.com/louislam/uptime-kuma), con reconocimiento a su comunidad.

Si te resulta útil, comparte el proyecto o deja una estrella en GitHub para ayudar a que otras personas lo descubran.

---

## 📜 Licencia

Este proyecto está publicado bajo la licencia **MIT**. Consulta el archivo `LICENSE` para más detalles.

---

## ⚠️ Aviso Legal y Descargo de Responsabilidad

**Uptime Aurora se entrega en buena fe, de forma gratuita y abierta a la comunidad, y se encuentra en constante construcción y evolución.** Es un software de monitoreo desarrollado con el propósito de ser útil y de aprendizaje, no un producto comercial certificado.

Al utilizar Uptime Aurora aceptas:

- Que **el autor no es responsable del uso ni del mal uso** de este software, ni de las consecuencias (directas o indirectas) derivadas de su utilización, configuración, pérdida de datos, fallos, alertas erróneas o ausencia de alertas.
- Que el software se proporciona **"tal cual" (AS IS)** y **sin garantía de ningún tipo**, incluyendo, sin limitación, garantías de comerciabilidad, idoneidad para un propósito particular o no infracción.
- Que las decisiones tomadas a partir de los datos, alertas o salidas de este software son **responsabilidad exclusiva de cada usuario** en su propio entorno.
- Que, al estar **en constante construcción**, pueden existir errores, cambios de comportamiento, funciones experimentales o incompatibilidades entre versiones sin previo aviso.

### 🧾 Obligaciones de la Licencia MIT

Este proyecto está publicado bajo la **Licencia MIT**. Esto significa que cualquier persona es libre de **usar, copiar, modificar, fusionar, publicar, distribuir, sublicenciar y/o vender copias** del software, siempre que cumpla con las siguientes **obligaciones**:

1. **Inclusión del aviso de copyright:** todas las copias del software, o partes sustanciales del mismo, deben conservar el aviso de copyright tal como aparece en el archivo `LICENSE`.
2. **Sin garantía:** el software se proporciona "TAL CUAL", sin garantía de ningún tipo, expresa o implícita.
3. **Sin responsabilidad por daños:** en ningún caso los autores o titulares del copyright serán responsables ante reclamaciones, daños u otras responsabilidades (contractuales, extracontractuales o de otro tipo) que surjan del uso o de la imposibilidad de uso del software.

> **En resumen:** puedes usarlo, copiarlo y modificarlo libremente (incluso en proyectos comerciales), pero **hazlo bajo tu propia responsabilidad**, el software no tiene garantías, y **el autor no responde del uso o mal uso** que se haga del mismo.

---

<div align="center">
  <sub>Creado por <strong>Giancarlo Molina</strong> para la comunidad de código abierto y DevOps.</sub>
</div>
