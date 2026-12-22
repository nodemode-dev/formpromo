@echo off
setlocal
set "ROOT=%~dp0"
set "PY=python"
if exist "%ROOT%backend\venv\Scripts\python.exe" set "PY=%ROOT%backend\venv\Scripts\python.exe"
set "PYTHONPATH=%ROOT%backend;%PYTHONPATH%"
if /i "%~1"=="install" ( call "%ROOT%formpromo_oc_install.bat" & exit /b )
if /i "%~1"=="install-desktop" ( call "%ROOT%setup\install_desktop.bat" & exit /b )
if /i "%~1"=="help" goto usage
if /i "%~1"=="--help" goto usage
if /i "%~1"=="boot" ( call "%ROOT%setup\boot_all.bat" & exit /b )
if /i "%~1"=="backend" ( call "%ROOT%backend\boot_backend.bat" & exit /b )
if /i "%~1"=="frontend" ( call "%ROOT%frontend\boot_frontend.bat" & exit /b )
if /i "%~1"=="build-window" ( call "%ROOT%setup\build_frontend.bat" & exit /b )
if /i "%~1"=="freeze" ( call "%ROOT%setup\freeze_backend.bat" & exit /b )
if /i "%~1"=="lint-text" ( "%PY%" "%ROOT%setup\lint_text.py" & exit /b )
if /i "%~1"=="counts" ( "%PY%" "%ROOT%setup\line_counts.py" %2 & exit /b )
if /i "%~1"=="notices" ( "%PY%" "%ROOT%setup\notices.py" %2 & exit /b )
if /i "%~1"=="clean" ( call "%ROOT%setup\clean.bat" %2 & exit /b )
if /i "%~1"=="test" ( call "%ROOT%setup\test.bat" %2 & exit /b )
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
:usage
echo formpromo, promo films from your own media, style and sourced claims
echo.
echo   formpromo                      start the engine and open the window
echo   formpromo install              engine venv and window packages
echo   formpromo boot                 engine and window dev servers (backend and frontend alone too)
echo   formpromo build-window         build the window into frontend\dist
echo   formpromo freeze               freeze the engine for the desktop app
echo   formpromo install-desktop      desktop build tools
echo   formpromo desktop build^|dev    build or run the desktop app
echo   formpromo run mcp [--check]    the MCP server over stdio, for agents (--check: its version and tool count)
echo   formpromo agents install^|uninstall^|sync  set up Claude Code, Codex, Cursor, Antigravity and Grok for making promos in plain language (install), take FormPromo's MCP server out again (uninstall), or refresh the skills (sync)
echo   formpromo lint-text            the text rules
echo   formpromo counts [--check]     lines of code, as the README's Code size table
echo   formpromo notices [--check]    THIRD-PARTY-NOTICES.txt, the licence texts of what ships
echo   formpromo test [layer]         run the tests: interface (vitest), engine (pytest), window (Playwright), or interface and engine
echo   formpromo clean [--all]        remove build output
echo   formpromo kit^|template^|build^|render^|lint^|film^|music ...   promo commands
exit /b 0
