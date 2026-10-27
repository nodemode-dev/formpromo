@echo off
setlocal
set "ROOT=%~dp0.."
set "ARGS="
:loop
if "%~1"=="" goto run
if /i "%~1"=="--help" goto help
if /i "%~1"=="-h" goto help
if /i "%~1"=="--config" goto cfg
if /i "%~1"=="--target" goto tgt
set ARGS=%ARGS% %1
shift
goto loop
:cfg
if "%~2"=="" ( echo [formpromo] error: --config needs a file & exit /b 2 )
if not exist "%~f2" ( echo [formpromo] error: config file not found: %~2 & exit /b 2 )
set ARGS=%ARGS% --config "%~f2"
shift
shift
goto loop
:tgt
if "%~2"=="" ( echo [formpromo] error: --target needs a triple & exit /b 2 )
set "FORMPROMO_TARGET=%~2"
set ARGS=%ARGS% --target %~2
shift
shift
goto loop
:help
echo usage: formpromo desktop build [--config FILE] [--target TRIPLE]
echo builds the window, freezes the engine into src-tauri\binaries, then runs tauri build.
exit /b 0
:run
cd /d "%ROOT%"
call setup\build_frontend.bat || exit /b 1
call setup\freeze_backend.bat || exit /b 1
call frontend\node_modules\.bin\tauri.cmd build %ARGS% || exit /b 1
echo [formpromo] bundles are in src-tauri\target\release\bundle
