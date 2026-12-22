@echo off
setlocal
cd /d "%~dp0.."
set "ROOT=%cd%"
if not exist backend\venv\Scripts\activate.bat ( echo [formpromo] engine venv missing, run formpromo_oc_install.bat & exit /b 1 )
call backend\venv\Scripts\activate.bat
python -c "import PyInstaller" >nul 2>nul || ( echo [formpromo] PyInstaller missing, run setup\install_desktop.bat & exit /b 1 )
python -c "import numpy, playwright" >nul 2>nul || ( echo [formpromo] numpy or playwright missing, run setup\install_desktop.bat & exit /b 1 )
if defined FORMPROMO_TARGET ( set "TRIPLE=%FORMPROMO_TARGET%" ) else ( for /f "tokens=2" %%t in ('rustc -vV ^| findstr /b "host:"') do set "TRIPLE=%%t" )
if not defined TRIPLE ( echo [formpromo] rustc not found, install Rust or set FORMPROMO_TARGET & exit /b 1 )
if not exist frontend\dist\index.html call setup\build_frontend.bat || exit /b 1
cd backend
if exist build\pyinstaller rmdir /s /q build\pyinstaller
if exist dist-engine rmdir /s /q dist-engine
set "SAMPLE="
if exist "%ROOT%\examples\formpromo-sample" set SAMPLE=--add-data "%ROOT%\examples\formpromo-sample;examples/formpromo-sample"
pyinstaller --noconfirm --clean --onedir --contents-directory formpromo-engine-files --name formpromo-engine --distpath dist-engine --workpath build\pyinstaller --specpath build\pyinstaller --add-data "%ROOT%\frontend\dist;frontend_dist" --add-data "%ROOT%\backend\app\agent\templates;app/agent/templates" --add-data "%ROOT%\.claude\skills;.claude/skills" --add-data "%ROOT%\contracts;contracts" --add-data "%ROOT%\templates\builtin;templates/builtin" --add-data "%ROOT%\pipeline\film;pipeline/film" --add-data "%ROOT%\pipeline\render;pipeline/render" --add-data "%ROOT%\pipeline\timeline;pipeline/timeline" --add-data "%ROOT%\pipeline\audio;pipeline/audio" --add-data "%ROOT%\pipeline\config.py;pipeline" --add-data "%ROOT%\formpromo.config.json;." --add-data "%ROOT%\VERSION;." --add-data "%ROOT%\THIRD-PARTY-NOTICES.txt;." --add-data "%ROOT%\data;data" --add-data "%ROOT%\setup\agents.py;setup" --add-data "%ROOT%\setup\doctor.py;setup" --add-data "%ROOT%\assets;assets" %SAMPLE% --collect-submodules app --collect-submodules uvicorn --collect-submodules websockets --collect-submodules winpty --collect-submodules jsonschema --collect-data jsonschema --collect-data jsonschema_specifications --collect-all playwright --collect-submodules numpy --collect-submodules PIL --collect-submodules keyring --copy-metadata keyring --collect-submodules cryptography --hidden-import python_multipart --hidden-import multipart --hidden-import filecmp --hidden-import bisect --hidden-import csv --hidden-import wave --hidden-import glob --hidden-import math --hidden-import multiprocessing "%ROOT%\backend\formpromo_engine.py" || exit /b 1
if not exist "%ROOT%\src-tauri\binaries" mkdir "%ROOT%\src-tauri\binaries"
copy /y dist-engine\formpromo-engine\formpromo-engine.exe "%ROOT%\src-tauri\binaries\formpromo-engine-%TRIPLE%.exe" >nul || exit /b 1
if exist "%ROOT%\src-tauri\binaries\formpromo-engine-files" rmdir /s /q "%ROOT%\src-tauri\binaries\formpromo-engine-files"
xcopy /e /i /q /y dist-engine\formpromo-engine\formpromo-engine-files "%ROOT%\src-tauri\binaries\formpromo-engine-files" >nul || exit /b 1
dist-engine\formpromo-engine\formpromo-engine.exe --selfcheck || exit /b 1
echo [formpromo] sidecar ready
