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

## CI/CD con GitHub Actions (deploy a servidor Windows)

El repositorio incluye dos workflows:

1. **`ci.yml`** — tests en Python 3.11/3.12 (cloud runner), en cada push a `main` y PR.
2. **`deploy.yml`** — auto-deploy a un **runner self-hosted** de Windows (labels
   `self-hosted, prod`) en cada push a `main` o manual con **Run workflow**.

El deploy hace: `git fetch + reset --hard origin/main`, genera `.env` de
producción con `SECRET_KEY` aleatoria (solo la primera vez), instala deps y
reinicia el server con `restart-server.ps1` verificando `/api/health`.

### Instalar el runner (una vez, en el servidor)

Vía script automático (descarga la última versión y configura todo):

```powershell
# 1) Desde la máquina de desarrollo, genera el token de registro (expira en 1 h):
gh api -X POST repos/gmolina75/uptime-aurora/actions/runners/registration-token --jq .token

# 2) En el SERVIDOR, ejecuta:
powershell -NoProfile -ExecutionPolicy Bypass -File C:\uptime-aurora\tools\remote-runner-setup.ps1 -Token "<TOKEN>"
```

O manual:

```powershell
cd C:\
Invoke-WebRequest -Uri "https://github.com/actions/runner/releases/download/v<VERSION>/actions-runner-win-x64-<VERSION>.zip" -OutFile runner.zip
Expand-Archive runner.zip C:\actions-runner -Force
cd C:\actions-runner
.\config.cmd --url https://github.com/gmolina75/uptime-aurora --token <TOKEN> --name <ServerName> --labels self-hosted,prod
.\run.cmd   # o: .\svc.cmd install  para servicio Windows
```

El `<TOKEN>` se genera en GitHub → Settings → Actions → Runners → New
self-hosted runner (validez ~1 h). `tools/create-production-env.ps1` genera un
`.env` de producción con `SECRET_KEY` aleatoria si prefieres crearlo aparte.

### Variables del repositorio (opcionales)

`PROJECT_DIR` (default `C:\uptime-aurora`), `PYTHON` (default `python`),
`PORT` (default `3001`). Se definen en GitHub → Settings → Secrets and
variables → Actions → Variables. No se requieren secrets adicionales
(GitHub inyecta `GITHUB_TOKEN` automáticamente).

### Notas

- `data/`, `.env` y `*.db` están en `.gitignore`: el `reset --hard` del deploy
  **no** borra tu base de datos ni la configuración del servidor.
- Tras el primer deploy se crea `C:\uptime-aurora\.env` con una `SECRET_KEY`
  aleatoria. Guárdala en un gestor de contraseñas; si la pierdes, invalidarías
  los tokens JWT de los usuarios.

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