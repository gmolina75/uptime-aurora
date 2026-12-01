# AGENTS.md — Uptime Aurora

## Reglas de desarrollo obligatorias

### 1. Versionado SEMPRE (regla crítica)

**Cada vez que se toque código (feat, fix, refactor, docs, ci), se DEBE incrementar
la versión de la aplicación.**

- Archivo único donde vive la versión: `app/config.py` → campo `app_version`.
- El versionado sigue **SemVer** (`MAJOR.MINOR.PATCH`):
  - `feat:` (nueva funcionalidad) → incrementar **MINOR** → `2.4.0` → `2.5.0`
  - `fix:` / `refactor:` / `chore:` / `ci:` (sin funcionalidad nueva) → incrementar **PATCH** → `2.4.0` → `2.4.1`
  - Cambios incompatibles / breaking → incrementar **MAJOR**
- **Nunca** se hace commit de código sin haber actualizado `app_version` en
  `app/config.py`.
- Al actualizar la versión, incluir el bump en el mismo commit (o commit
  inmediatamente anterior) con mensaje tipo:
  `chore(release): bump version to X.Y.Z`.
- Cada versión nueva debe añadir su entrada en `CHANGELOG.md` (sección con la
  versión, fechada, categorías Añadido/Corregido/Mantenimiento).
- Actualizar el badge de versión en `README.md` con la nueva versión cuando
  cambie `app_version`.

### 2. Comandos de verificación

Antes de terminar cualquier cambio:

```powershell
node --check app/static/js/app.js   # si tocaste JS
python -m pytest -q                 # siempre
```

### 3. Flujo de trabajo

1. Hacer los cambios de código.
2. Bump `app_version` según la regla.
3. Correr tests.
4. Commit + push (CI corre automáticamente en `main`; el backend se despliega manualmente y la landing se publica automáticamente en GitHub Pages, sin runner self-hosted).