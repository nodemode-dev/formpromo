@echo off
setlocal
cd /d "%~dp0.."
start "formpromo engine" cmd /k "cd /d %cd%\backend && boot_backend.bat"
start "formpromo interface" cmd /k "cd /d %cd%\frontend && boot_frontend.bat"
echo [formpromo] interface http://localhost:5350 and engine http://127.0.0.1:8350
