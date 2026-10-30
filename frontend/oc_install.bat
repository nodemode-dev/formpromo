@echo off
cd /d "%~dp0"
if exist package-lock.json (
  call npm ci || exit /b 1
) else (
  call npm install || exit /b 1
)
exit /b 0
