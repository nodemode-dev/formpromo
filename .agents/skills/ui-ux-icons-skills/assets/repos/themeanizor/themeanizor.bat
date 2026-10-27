@echo off
cd /d "%~dp0"

if exist backend (
  start "backend" cmd /k "cd backend && boot_backend.bat"
)
if exist frontend (
  start "frontend" cmd /k "cd frontend && boot_frontend.bat"
)
