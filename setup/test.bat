@echo off
setlocal
set "LAYER=%~1"
if "%LAYER%"=="" set "LAYER=all"
set "FP_VPY=%~dp0..\backend\venv\Scripts\python.exe"
if /i "%LAYER%"=="interface" goto :interface
if /i "%LAYER%"=="engine" goto :engine
if /i "%LAYER%"=="window" goto :window
if /i "%LAYER%"=="all" goto :all
echo [formpromo] error: unknown layer: %LAYER% (interface, engine, window, or nothing for interface and engine)
exit /b 2

:all
call :interface || exit /b 1
call :engine || exit /b 1
exit /b 0

:interface
echo [formpromo] interface tests (vitest)
pushd "%~dp0..\frontend"
call npx vitest run
set "RC=%errorlevel%"
popd
exit /b %RC%

:venv
if not exist "%FP_VPY%" (
  echo [formpromo] error: engine venv missing, run formpromo.bat install
  exit /b 1
)
"%FP_VPY%" -c "import pytest, httpx" 2>nul || "%FP_VPY%" -m pip install -q -r "%~dp0..\backend\requirements-test.txt" || exit /b 1
exit /b 0

:engine
call :venv || exit /b 1
echo [formpromo] engine tests (pytest)
pushd "%~dp0..\backend"
"%FP_VPY%" -m pytest
set "RC=%errorlevel%"
popd
exit /b %RC%

:window
call :venv || exit /b 1
"%FP_VPY%" -c "import playwright" 2>nul || (
  echo [formpromo] error: the window tests need Playwright and Chromium: python -m pip install playwright and python -m playwright install chromium
  exit /b 1
)
if not exist "%~dp0..\frontend\dist\index.html" (
  echo [formpromo] error: build the window first: formpromo.bat build-window
  exit /b 1
)
echo [formpromo] window smoke and capture redaction (pytest, Playwright)
pushd "%~dp0..\backend"
"%FP_VPY%" -m pytest ..\frontend\tests\window ..\pipeline\capture\tests
set "RC=%errorlevel%"
popd
exit /b %RC%
