@echo off
setlocal
set "ROOT=%~dp0"
set "PY=python"
if exist "%ROOT%backend\venv\Scripts\python.exe" set "PY=%ROOT%backend\venv\Scripts\python.exe"
set "PYTHONPATH=%ROOT%backend;%PYTHONPATH%"
if /i "%~1"=="install" ( call "%ROOT%formpromo_oc_install.bat" & exit /b %ERRORLEVEL% )
if /i "%~1"=="install-desktop" ( call "%ROOT%setup\install_desktop.bat" & exit /b %ERRORLEVEL% )
if /i "%~1"=="desktop" goto desktop
"%PY%" -m app.launch %*
exit /b %ERRORLEVEL%
:desktop
set "SUB=%~2"
set "REST="
shift
shift
:rest
if "%~1"=="" goto dispatch
set REST=%REST% %1
shift
goto rest
:dispatch
if /i "%SUB%"=="build" ( call "%ROOT%setup\desktop_build.bat" %REST% & exit /b )
if /i "%SUB%"=="dev" ( call "%ROOT%setup\desktop_dev.bat" %REST% & exit /b )
echo usage: formpromo desktop build [--config FILE] [--target TRIPLE]
echo        formpromo desktop dev
exit /b 2
