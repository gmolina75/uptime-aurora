#Requires -Version 5.1
# =============================================================================
#  Uptime Aurora - Genera un .env de producción seguro en C:\uptime-aurora\.env
#  Uso (en el servidor):
#      powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\create-production-env.ps1
# =============================================================================
$ErrorActionPreference = 'Stop'

$envDir = "C:\uptime-aurora"
if ($env:PROJECT_DIR) { $envDir = $env:PROJECT_DIR }

New-Item -ItemType Directory -Force -Path $envDir | Out-Null
$envFile = Join-Path $envDir '.env'

# Genera una SECRET_KEY aleatoria (64 hex chars) usando el RNG de .NET (no
# usa openssl, disponible en cualquier Windows con .NET 4.7+).
function New-SecretKey {
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $bytes = New-Object byte[] 32
    $rng.GetBytes($bytes)
    return ([System.BitConverter]::ToString($bytes) -replace '-', '')
}

$secret = New-SecretKey

if (Test-Path $envFile) {
    Write-Host ".env ya existe en $envFile. Revisa su contenido (NO regeneramos SECRET_KEY para no invalidar sesiones)." -ForegroundColor Yellow
} else {
    @"
HOST=0.0.0.0
PORT=3001
DATA_DIR=./data

# === Seguridad (producción) ===
SECRET_KEY=$secret
UPTIME_ENV=production

# CORS: añade tu dominio en producción, p.ej:
# CORS_ORIGINS=https://status.tudominio.com
CORS_ORIGINS=http://localhost:3001,http://127.0.0.1:3001

# Rate limiting (por defecto)
RATE_LIMIT_MAX_REQUESTS=10
RATE_LIMIT_WINDOW_SECONDS=900
RATE_LIMIT_SETUP_MAX_REQUESTS=5
RATE_LIMIT_SETUP_WINDOW_SECONDS=3600
"@ | Set-Content -Path $envFile -Encoding UTF8
    Write-Host ".env de producción creado en $envFile" -ForegroundColor Green
    Write-Host "SECRET_KEY generada (lista para producción). Guarda una copia de ese archivo en un lugar seguro." -ForegroundColor Green
}

Write-Output "Listo. Reinicia/despliega para aplicar la configuración."