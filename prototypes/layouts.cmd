@echo off
cd /d "%~dp0"
python layouts\serve.py --open
if errorlevel 1 pause
