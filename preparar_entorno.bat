@echo off
setlocal
cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
    echo Creando entorno virtual de Python...
    where py >nul 2>&1
    if errorlevel 1 (
        where python >nul 2>&1
        if errorlevel 1 (
            echo [ERROR] No se encontro Python. Instala Python 3 y vuelve a intentar.
            exit /b 1
        )
        python -m venv .venv
    ) else (
        py -3 -m venv .venv
    )
    if errorlevel 1 (
        echo [ERROR] No se pudo crear el entorno virtual.
        exit /b 1
    )
)

".venv\Scripts\python.exe" -c "import httpx, bs4, playwright, fastapi, uvicorn, pydantic, apscheduler" >nul 2>&1
if errorlevel 1 (
    echo Instalando dependencias de Python...
    ".venv\Scripts\python.exe" -m pip install -r requirements.txt
    if errorlevel 1 (
        echo [ERROR] No se pudieron instalar las dependencias de Python.
        exit /b 1
    )
)

echo Verificando Chromium para Playwright...
".venv\Scripts\python.exe" -m playwright install chromium
if errorlevel 1 (
    echo [ERROR] No se pudo instalar Chromium para Playwright.
    exit /b 1
)

exit /b 0
