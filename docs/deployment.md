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

## Ejecución local

```bash
python -m venv venv
# Windows: .\venv\Scripts\Activate.ps1   ·  Linux/mac: source venv/bin/activate
pip install -r requirements.txt
python run.py
```

- Dashboard: `http://localhost:3001`
- Swagger UI: `http://localhost:3001/docs`
- En el primer arranque aparece el asistente de creación de admin.

> En Windows con consola CP1252, `run.py` reconfigure stdout/stderr a UTF-8
> para que el banner con emoji no rompa el proceso.

## Docker

```bash
docker compose up -d          # o: docker build -t uptime-aurora . && docker run ...
```

`docker-compose.yml` monta `./data` → `/app/data` (persistencia). La imagen
`python:3.12-slim` incluye `iputils-ping` y `curl` para los checks de ping/push.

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
Environment="SECRET_KEY=clave-secreta-potente"
# opcional: Environment="DATA_DIR=/var/lib/uptime-aurora" "PORT=3001"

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
- Chequea `/api/auth/setup-check` (200, `need_setup=false`) como health-check.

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
python -m pip install -r requirements.txt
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