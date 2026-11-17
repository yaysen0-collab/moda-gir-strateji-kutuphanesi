@echo off
cd /d "%~dp0"
python yonetim.py --ac
if errorlevel 1 pause
