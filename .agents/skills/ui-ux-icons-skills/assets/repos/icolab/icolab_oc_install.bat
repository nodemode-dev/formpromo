@echo off
REM Install frontend dependencies for IcoLab.
cd /d "%~dp0"
echo Installing IcoLab dependencies...
call npm install
echo Done. Run icolab.bat to start the dev server.
