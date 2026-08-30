<#
.SYNOPSIS
    Installs, registers and starts the GitHub self-hosted runner on the
    remote Windows machine that will run Uptime Aurora in production.

.DESCRIPTION
    Run this script from the remote Windows PC (PowerShell 5.1+, as the
    interactive user). It downloads the runner, registers it with the repo
    `gmolina75/uptime-aurora` using the label `prod`, and starts it detached
    so the CI/CD deploy job ("Deploy to remote Windows server") runs there.

.PARAMETER Token
    Registration token generated on GitHub:
        gh api -X POST repos/gmolina75/uptime-aurora/actions/runners/registration-token --jq .token
    The token expires after 1 hour.

.PARAMETER Name
    A human-friendly name for this runner (shown in repo settings).

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\remote-runner-setup.ps1 -Token "AA...="
#>
param(
    [Parameter(Mandatory = $true)]
    [string]$Token,
    [string]$Name = "prod-win"
)

$ErrorActionPreference = 'Stop'

$RunnerDir = Join-Path $env:LOCALAPPDATA "actions-runner\uptime-aurora"
$ZipPath   = Join-Path $env:TEMP "actions-runner-win-x64.zip"

Write-Host "[1/3] Descargando GitHub Actions Runner (win-x64)..."
$rel = Invoke-RestMethod -Uri "https://api.github.com/repos/actions/runner/releases/latest" -Headers @{ 'User-Agent' = 'PS' }
$asset = $rel.assets | Where-Object { $_.name -match '^actions-runner-win-x64-.*\.zip$' } | Select-Object -First 1
Invoke-WebRequest -Uri $asset.browser_download_url -OutFile $ZipPath -UseBasicParsing
Write-Host "      $($asset.name) ($([math]::Round($asset.size / 1MB, 1)) MB)"

Write-Host "[2/3] Extrayendo y registrando..."
New-Item -ItemType Directory -Force -Path $RunnerDir | Out-Null
Expand-Archive -Path $ZipPath -DestinationPath $RunnerDir -Force
Push-Location $RunnerDir
try {
    & ".\config.cmd" `
        --url "https://github.com/gmolina75/uptime-aurora" `
        --token $Token `
        --name $Name `
        --labels "prod,prod-windows,self-hosted,windows" `
        --work "C:\actions-runner\_work" `
        --unattended `
        --replace
    if ($LASTEXITCODE -ne 0) { throw "config.cmd fallo con codigo $LASTEXITCODE" }
} finally {
    Pop-Location
}

Write-Host "[3/3] Arrancando runner en tu sesion de usuario (detached)..."
$cmdLine = "cmd.exe /c `"cd /d $RunnerDir && run.cmd`""
$null = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $cmdLine }

# Autostart al iniciar sesion (acceso directo en Startup)
$startup   = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs\Startup"
$ws = New-Object -ComObject WScript.Shell
$sc = $ws.CreateShortcut((Join-Path $startup "uptime-aurora-runner.lnk"))
$sc.TargetPath = "cmd.exe"
$sc.Arguments = "/c `"cd /d $RunnerDir && run.cmd`""
$sc.WorkingDirectory = $RunnerDir
$sc.Description = "Uptime Aurora self-hosted GitHub runner (produccion)"
$sc.Save()

Write-Host ""
Write-Host "Runner instalado en: $RunnerDir"
Write-Host "1) Asegurate de que esta PC tenga Git y Python 3.10+ instalados."
Write-Host "2) Clona el proyecto una vez:"
Write-Host "     git clone https://github.com/gmolina75/uptime-aurora.git C:\uptime-aurora"
Write-Host "   (o ajusta la variable de repositorio PROJECT_DIR en GitHub > Settings > Secrets and variables > Actions.)"
Write-Host "3) Espera a que el runner aparezca 'online' en GitHub > Settings > Actions > Runners."
Write-Host "4) Desde esta maquina: gh workflow run 'Deploy to remote Windows server' para probar."