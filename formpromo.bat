@echo off
setlocal
set "ROOT=%~dp0"
set "PY=python"
if exist "%ROOT%backend\venv\Scripts\python.exe" set "PY=%ROOT%backend\venv\Scripts\python.exe"
set "PYTHONPATH=%ROOT%backend;%PYTHONPATH%"
"%PY%" -m app.cli %*
exit /b %ERRORLEVEL%
