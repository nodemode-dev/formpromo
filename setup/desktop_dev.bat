@echo off
setlocal
cd /d "%~dp0.."
if not exist frontend\dist\index.html call setup\build_frontend.bat || exit /b 1
if defined FORMPROMO_TARGET ( set "TRIPLE=%FORMPROMO_TARGET%" ) else ( for /f "tokens=2" %%t in ('rustc -vV ^| findstr /b "host:"') do set "TRIPLE=%%t" )
if not exist "src-tauri\binaries\formpromo-engine-%TRIPLE%.exe" call setup\freeze_backend.bat || exit /b 1
call frontend\node_modules\.bin\tauri.cmd dev %*
