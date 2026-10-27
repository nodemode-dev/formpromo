@echo off
setlocal
set "ROOT=%~dp0"
set "PY=python"
if exist "%ROOT%backend\venv\Scripts\python.exe" set "PY=%ROOT%backend\venv\Scripts\python.exe"
set "PYTHONPATH=%ROOT%backend;%PYTHONPATH%"
if /i "%~1"=="install" ( call "%ROOT%formpromo_oc_install.bat" & exit /b %ERRORLEVEL% )
"%PY%" -m app.launch %*
exit /b %ERRORLEVEL%
