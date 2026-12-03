@echo off
cd /d "%~dp0"
if exist ".\.venv\Scripts\pythonw.exe" (
    start "" ".\.venv\Scripts\pythonw.exe" -m scraper.gui
) else (
    start "" ".\.venv\Scripts\python.exe" -m scraper.gui
)
