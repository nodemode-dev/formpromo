@echo off
setlocal
cd /d "%~dp0..\frontend"
where node >nul 2>nul || ( echo [formpromo] error: node is not installed, Node 20.19 or newer & exit /b 1 )
if not exist node_modules (
  if exist package-lock.json ( call npm ci || exit /b 1 ) else ( call npm install || exit /b 1 )
)
call npm run build || exit /b 1
echo [formpromo] built frontend\dist
