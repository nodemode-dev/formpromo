@echo off
setlocal EnableExtensions
cd /d "%~dp0"
set "OPEN=0"
for %%A in (%*) do (
  if /i "%%~A"=="--open" ( set "OPEN=1" ) else if /i "%%~A"=="--help" ( goto :usage ) else if /i "%%~A"=="-h" ( goto :usage ) else ( call :usage & exit /b 2 )
)

echo.
echo [formpromo] == checking the tools
where python >nul 2>nul || ( echo [formpromo] Python 3.11 or newer is needed: https://www.python.org/downloads/ & exit /b 1 )
python -c "import sys; raise SystemExit(0 if sys.version_info >= (3, 11) else 1)" || ( echo [formpromo] Python 3.11 or newer is needed: https://www.python.org/downloads/ & exit /b 1 )
where node >nul 2>nul || ( echo [formpromo] Node 22 or newer is needed: https://nodejs.org & exit /b 1 )
where cargo >nul 2>nul || ( echo [formpromo] Rust is needed: https://rustup.rs & exit /b 1 )
for /f "tokens=1 delims=." %%V in ('node -p "process.versions.node"') do if %%V LSS 22 ( echo [formpromo] Node 22 or newer is needed, this is Node %%V: https://nodejs.org & exit /b 1 )
where ffmpeg >nul 2>nul || echo [formpromo] ffmpeg is not on PATH; the app builds without it, and films, beds and checks ask for it
where claude >nul 2>nul && ( echo [formpromo] Claude Code found; the app's terminal starts it already connected ) || ( echo [formpromo] Claude Code is not installed; the app builds without it: https://claude.com/claude-code )

echo.
echo [formpromo] == installing the engine and the interface packages
call formpromo_oc_install.bat || goto :failed

echo.
echo [formpromo] == installing the desktop packages and checking the Tauri toolchain
call setup\install_desktop.bat || goto :failed

echo.
echo [formpromo] == building the interface, freezing the engine and building the desktop app
echo [formpromo] the first build compiles several hundred Rust crates
call setup\desktop_build.bat || goto :failed

echo.
echo [formpromo] done. The installers are in src-tauri\target\release\bundle (msi and nsis)
if "%OPEN%"=="1" start "" "src-tauri\target\release\bundle"
exit /b 0

:failed
echo.
echo [formpromo] the build stopped at the step above; fix what it says and run build_app.bat again
exit /b 1

:usage
echo build_app.bat           build FormPromo's desktop app on Windows, start to finish
echo   --open                open the folder with the installers when the build is done
exit /b 0
