@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion

REM =====================================================
REM  Uptime Aurora - Launcher (Windows)
REM  Doble clic para instalar deps y arrancar el servidor
REM =====================================================
cd /d "%~dp0"
title Uptime Aurora - Server

REM 1) Entorno virtual
if not exist "venv\Scripts\python.exe" (
    echo.
    echo [Aurora] Creando entorno virtual...
    python -m venv venv
    if errorlevel 1 goto :error
)
call "venv\Scripts\activate.bat"

REM 2) Dependencias
set NEED_INSTALL=0
python -c "import fastapi, uvicorn, sqlalchemy, aiohttp, pytest" 2>nul
if errorlevel 1 set NEED_INSTALL=1
if "!NEED_INSTALL!"=="1" (
    echo.
    echo [Aurora] Instalando dependencias...
    python -m pip install -q -r requirements.txt
    if errorlevel 1 goto :error
)

REM 3) Abrir navegador al cabo de 3 segundos (tras el arranque)
start "aurora-browser" cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:3001"

REM 4) Lanzar el servidor
echo.
echo [Aurora] Arrancando Uptime Aurora en http://localhost:3001
echo [Aurora] Para detenerlo: cierra esta ventana o presiona Ctrl+C.
echo.
python run.py
goto :end

:error
echo.
echo [Aurora] Error durante la preparacion. Revisa que Python 3.10+ este instalado.
echo.
pause

:end
endlocal