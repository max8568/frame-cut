@echo off
cd /d "%~dp0"
python app\server.py --close
if errorlevel 1 (
    pause
    exit /b 1
)
