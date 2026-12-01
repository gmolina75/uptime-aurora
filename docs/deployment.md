# 🌐 Despliegue y Operación

## Variables de Entorno

La aplicación lee desde variables de entorno o un `.env` (copiar
`.env.example` → `.env`):

| variable | tipo | default | descripción |
|---|---|---|---|
| `HOST` | string | `0.0.0.0` | interfaz de escucha |
| `PORT` | int | `3001` | puerto HTTP/WS |
| `DATA_DIR` | string | `./data` | directorio de la BD SQLite |
| `SECRET_KEY` | string | `uptime-aurora-insecure-...` | firma JWT; **cámbiala en producción** |

## Instalación en Linux y Windows

Sigue las instrucciones verificadas del README para [Linux](../README.md#instalar-linux) o [Windows](../README.md#instalar-windows). Incluyen Git, entorno virtual, dependencias, creación persistente de `.env` sin OpenSSL, arranque y verificación de `/api/health`.

En Windows puedes ejecutar directamente `venv\Scripts\python.exe` sin activar scripts PowerShell. En Linux activa el entorno con `source venv/bin/activate`. Instala las dependencias con el intérprete del entorno: `python -m pip install -r requirements.txt`.

- Dashboard: `http://localhost:3001`.
- API: `http://localhost:3001/docs`.
- En el primer arranque aparece el asistente de administrador y se inicializa SQLite automáticamente.
- Las instrucciones iniciales usan `HOST=127.0.0.1`. Para otras máquinas, configura la interfaz, los orígenes y el acceso de red previsto.

## Docker

Prepara primero `.env` con una clave real y persistente; consulta la [guía Docker](../README.md#-despliegue-con-docker). El Compose incluido exige `SECRET_KEY` y activa producción por defecto.

```bash
docker compose up -d --build
docker compose ps
docker compose logs --tail=50 uptime-aurora
```

`docker-compose.yml` monta `./data` en `/app/data`. La imagen incluye las herramientas de red y se ejecuta como usuario sin privilegios. En Linux, revisa los permisos del volumen si un directorio preexistente no permite escribir. No se necesita un runner self-hosted.

## Producción: Nginx + Systemd

### Nginx (reverse proxy + websockets)
```nginx
server {
    listen 80;
    server_name status.tudominio.com;

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;      # WebSocket
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

### Systemd

El ejemplo supone una instalación completa en `/opt/uptime-aurora`, con su `venv` y `.env` creados como en la [guía Linux](installation.md#instalar-linux). Ajusta todas las rutas si utilizas otra ubicación. Prepara el usuario y los permisos:

```bash
id -u aurora >/dev/null 2>&1 || sudo useradd --system --home /opt/uptime-aurora --shell /usr/sbin/nologin aurora
sudo chown -R aurora:aurora /opt/uptime-aurora
sudo chmod 600 /opt/uptime-aurora/.env
```

Guarda la unidad en `/etc/systemd/system/uptime-aurora.service`:

```ini
[Unit]
Description=Uptime Aurora Monitoring Service
After=network.target

[Service]
Type=simple
User=aurora
Group=aurora
WorkingDirectory=/opt/uptime-aurora
ExecStart=/opt/uptime-aurora/venv/bin/python run.py
Restart=always
RestartSec=5
EnvironmentFile=/opt/uptime-aurora/.env

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload && sudo systemctl enable --now uptime-aurora
```

## Resiliencia y monitorización del propio servicio

- Uvicorn no auto-recarga en producción (`reload=False`); reiniciar con
  systemd (`Restart=always`) para self-healing.
- Para hacer **accesibles** las urls de los monitores del propio servicio,
  crea un monitor `push` que llame al endpoint `/api/push` desde un cron.
- Comprueba `/api/health`: debe responder 200, `status=ok` y `db=ok`. `/api/auth/setup-check` indica si falta crear el administrador; no sustituye la comprobación de la base de datos.

## Backup y migración

- **Export**: `GET /api/backup/export` descarga monitores, notificaciones,
  status pages e incidentes.
- **Import**: `POST /api/backup/import` multipart.
- La BD se puede copiar con el servicio detenido o con `sqlite3 .backup`
  (WAL es seguro en frío).

## CI con GitHub Actions y despliegue manual

`ci.yml` ejecuta las pruebas en Python 3.11/3.12 sobre `ubuntu-latest`, con comprobaciones de JavaScript y versión, para pushes a `main` y pull requests. No requiere runner self-hosted.

Los workflows de despliegue y diagnóstico remoto y el instalador del runner se retiraron. Un push ya no actualiza la aplicación en producción.

Para actualizar una instalación Windows, abre PowerShell en la carpeta del proyecto del servidor y comprueba que no haya cambios locales pendientes. Después ejecuta:

```powershell
git pull --ff-only origin main
.\venv\Scripts\python.exe -m pip install -r requirements.txt
$env:PROJECT_DIR = (Get-Location).Path
$env:PYTHON = (Resolve-Path .\venv\Scripts\python.exe).Path
$env:PORT = '3001' # Ajusta al puerto de tu instalación.
.\restart-server.ps1
```

Verifica `/api/health` en el puerto configurado. Mantén intactos `.env` y `data/`; no sustituyas la clave secreta al actualizar. Las opciones Docker y systemd siguen disponibles en las secciones anteriores.

### Retirar una instalación anterior del runner

Retirar el registro en GitHub no desinstala por sí solo los archivos o el arranque automático del equipo donde se instaló. Para limpiar ese equipo, sigue las instrucciones de eliminación de GitHub para el runner correspondiente. El antiguo instalador de este proyecto lo ubicaba en `%LOCALAPPDATA%\actions-runner\uptime-aurora` y creaba el acceso de inicio `uptime-aurora-runner.lnk`. No confundas el runner con el servicio de Uptime Aurora.

Referencia: [eliminar runners self-hosted](https://docs.github.com/en/actions/how-tos/manage-runners/self-hosted-runners/remove-runners).

## Escala

- Los checks son asíncronos: un solo proceso sondea cientos de objetivos.
- Para desacoplar cargas extremas se puede ejecutar una segunda instancia en
  otro `PORT` con la BD compartida en un volumen NFS (no probado; el modelo de
  un solo scheduler por BD evita doble envío de notificaciones).

## Seguridad

1. Cambiar `SECRET_KEY`.
2. No exponer `/api/notifications/telegram/get-updates` sin auth (ya está
   protegido por JWT).
3. Usar TLS frente al mundo (certbot / Nginx).
4. Activar solo los canales de notificación que se usan y no guardar tokens en
   código.