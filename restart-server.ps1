$ErrorActionPreference = 'Stop'

# Deploy configuration: prefer environment variables set by the workflow
# (repo Variables), fall back to sensible generic defaults.
$Project = if ($env:PROJECT_DIR) { $env:PROJECT_DIR } else { 'C:\uptime-aurora' }
$Python  = if ($env:PYTHON) { $env:PYTHON } else { 'python' }
$Port    = [int](if ($env:PORT) { $env:PORT } else { 3001 })
$LogFile = Join-Path (Join-Path $Project 'data') 'server.log'

Set-Location $Project

# 1) Stop the current server if it is running
$listener = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if ($listener) {
    $listener | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Seconds 2
}

# 2) Start the server fully detached (survives the CI job's process cleanup)
$inner = "`$env:PYTHONIOENCODING='utf-8'; Set-Location '$Project'; & '$Python' 'run.py' *>> '$LogFile' 2>&1"
$cmd = "powershell -NoProfile -ExecutionPolicy Bypass -Command `"$inner`""
$null = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = "cmd.exe /c $cmd" }

# 3) Wait until the health endpoint responds
$deadline = (Get-Date).AddSeconds(45)
$up = $false
do {
    Start-Sleep -Seconds 2
    try {
        $r = Invoke-RestMethod -Uri "http://localhost:$Port/api/health" -TimeoutSec 3
        if ($r.status -eq 'ok') {
            Write-Output "Uptime Aurora is UP (db=$($r.db), monitors=$($r.monitors), version=$($r.version))"
            $up = $true
            break
        }
    } catch { }
} while ((Get-Date) -lt $deadline)

if (-not $up) {
    Write-Error "Server did not become healthy on port $Port in time. Check $LogFile"
    exit 1
}