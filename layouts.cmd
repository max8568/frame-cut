@echo off
cd /d "%~dp0"
python prototype\serve.py --open
if errorlevel 1 pause
