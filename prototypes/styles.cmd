@echo off
cd /d "%~dp0"
python styles\serve.py --open
if errorlevel 1 pause
