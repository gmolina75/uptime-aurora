#Requires -Version 5.1
# =============================================================================
#  Uptime Aurora - Genera/recupera un .env de producción seguro.
#
#  La usa el workflow deploy.yml (con PROJECT_DIR/PORT como env vars del job)
#  o de forma manual en el servidor:
#      powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\create-production-env.ps1
# =============================================================================
$ErrorActionPreference = 'Stop'

$envDir = "C:\uptime-aurora"
if ($env:PROJECT_DIR) { $envDir = $env:PROJECT_DIR }
$port = 3001
if ($env:PORT) { $port = [int]$env:PORT }

New-Item -ItemType Directory -Force -Path $envDir | Out-Null
$envFile = Join-Path $envDir '.env'

# SECRET_KEY aleatoria (64 hex chars) usando el RNG de .NET (sin openssl).
function New-SecretKey {
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $bytes = New-Object byte[] 32
    $rng.GetBytes($bytes)
    return ([System.BitConverter]::ToString($bytes) -replace '-', '')
}

# Comprueba si el .env existente es válido (PORT presente y SECRET_KEY no vacía).
function Test-EnvFile {
    param([string]$Path)
    if (-not (Test-Path $Path)) { return $false }
    $content = Get-Content $Path -Raw
    return ($content -match '(?m)^PORT=\d+\s*$' -and $content -match '(?m)^SECRET_KEY=.{20,}\s*$')
}

$regenerar = $false
if (Test-Path $envFile) {
    if (Test-EnvFile $envFile) {
        Write-Host ".env OK en $envFile (conservado: no invalidamos la SECRET_KEY ni sesiones)."
        exit 0
    }
    Write-Host "ATENCION: .env existente corrupto/incompleto en $envFile. Se regenerara." -ForegroundColor Red
    $regenerar = $true
}

if ($regenerar -or -not (Test-Path $envFile)) {
    $secret = New-SecretKey
    $lines = @(
        'HOST=0.0.0.0'
        "PORT=$port"
        'DATA_DIR=./data'
        ''
        '# === Seguridad (produccion) ==='
        "SECRET_KEY=$secret"
        'UPTIME_ENV=production'
        ''
        '# CORS: anade tu dominio real en produccion, p.ej:'
        '# CORS_ORIGINS=https://status.tudominio.com'
        "CORS_ORIGINS=http://localhost:$port,http://127.0.0.1:$port"
        ''
        '# Rate limiting (por defecto)'
        'RATE_LIMIT_MAX_REQUESTS=10'
        'RATE_LIMIT_WINDOW_SECONDS=900'
        'RATE_LIMIT_SETUP_MAX_REQUESTS=5'
        'RATE_LIMIT_SETUP_WINDOW_SECONDS=3600'
    )
    # UTF-8 sin BOM para que python-dotenv lea las claves correctamente.
    $enc = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllLines($envFile, $lines, $enc)
    Write-Host ".env generado en $envFile" -ForegroundColor Green
    Write-Host "SECRET_KEY nueva creada. Guarda una copia en un gestor seguro; con ella se validan las sesiones JWT."
}

Write-Output "Listo."