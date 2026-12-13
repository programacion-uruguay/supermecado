@echo off
cd /d "%~dp0"
call "%~dp0preparar_entorno.bat"
if errorlevel 1 (
    pause
    exit /b 1
)

if exist ".\.venv\Scripts\pythonw.exe" (
    start "" ".\.venv\Scripts\pythonw.exe" -m scraper.test_runner_gui
) else (
    start "" ".\.venv\Scripts\python.exe" -m scraper.test_runner_gui
)
