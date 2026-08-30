@echo off
chcp 65001 >nul
setlocal

REM =====================================================
REM  Uptime Aurora - Stopper (Windows)
REM  Uso:  stop.bat        (puerto 3001)
REM        stop.bat 4000   (puerto custom)
REM =====================================================

set "PORT=%~1"
if "%PORT%"=="" set "PORT=3001"

echo.
echo [Aurora] Buscando proceso escuchando en el puerto %PORT%...

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$port=%PORT%;" ^
  "$c=Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue;" ^
  "if($c){foreach($x in $c){Stop-Process -Id $x.OwningProcess -Force -ErrorAction SilentlyContinue};" ^
  "Write-Host ('[Aurora] Proceso '+$c[0].OwningProcess+' detenido. Puerto '+$port+' liberado.')}" ^
  "else {Write-Host ('[Aurora] No hay ningun proceso escuchando en el puerto '+$port+'.')}"

echo.
endlocal