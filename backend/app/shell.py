import atexit
import glob
import json
import os
import shlex
import shutil
import subprocess
import sys
import tempfile
import webbrowser
from pathlib import Path

from .agent import agent_config as cfg
from .engine.paths import REPO

CHROMIUM_NAMES = ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge", "microsoft-edge-stable", "brave-browser", "chrome")
EXE = ".exe" if os.name == "nt" else ""


def _file(path: Path | str | None) -> Path | None:
    if not path:
        return None
    p = Path(path).expanduser()
    return p if p.is_file() and os.access(p, os.X_OK) else None


def installed_app() -> Path | None:
    explicit = _file(cfg.env("APP"))
    if explicit:
        return explicit
    home = Path.home()
    if sys.platform == "darwin":
        spots = [Path("/Applications/FormPromo.app/Contents/MacOS/formpromo"), home / "Applications" / "FormPromo.app" / "Contents" / "MacOS" / "formpromo"]
    elif os.name == "nt":
        roots = [os.environ.get("LOCALAPPDATA"), os.environ.get("ProgramFiles")]
        spots = [Path(r) / "FormPromo" / "formpromo.exe" for r in roots if r]
    else:
        spots = [Path("/usr/bin/formpromo"), Path("/opt/FormPromo/formpromo"), home / ".local" / "bin" / "formpromo-app"]
    spots.append(REPO / "src-tauri" / "target" / "release" / f"formpromo{EXE}")
    mine = {(REPO / "formpromo").resolve(), (REPO / "formpromo.bat").resolve()}
    for spot in spots:
        found = _file(spot)
        if found and found.resolve() not in mine:
            return found
    return None


def chromium() -> Path | None:
    explicit = _file(cfg.env("BROWSER"))
    if explicit:
        return explicit
    for name in CHROMIUM_NAMES:
        found = shutil.which(name)
        if found:
            return Path(found)
    if sys.platform == "darwin":
        for app in ("Google Chrome", "Chromium", "Microsoft Edge", "Brave Browser"):
            found = _file(f"/Applications/{app}.app/Contents/MacOS/{app}")
            if found:
                return found
    if os.name == "nt":
        for root in (os.environ.get("ProgramFiles"), os.environ.get("ProgramFiles(x86)"), os.environ.get("LOCALAPPDATA")):
            if not root:
                continue
            for rel in (r"Google\Chrome\Application\chrome.exe", r"Microsoft\Edge\Application\msedge.exe"):
                found = _file(Path(root) / rel)
                if found:
                    return found
    bases = [os.environ.get("PLAYWRIGHT_BROWSERS_PATH", ""), str(Path.home() / ".cache" / "ms-playwright"), str(Path.home() / "Library" / "Caches" / "ms-playwright"),
             str(Path(os.environ.get("LOCALAPPDATA", "")) / "ms-playwright") if os.environ.get("LOCALAPPDATA") else ""]
    for base in bases:
        if not base or base == "0":
            continue
        for pattern in ("chromium-*/chrome-linux*/chrome", "chromium-*/chrome-mac*/Chromium.app/Contents/MacOS/Chromium", "chromium-*/chrome-win*/chrome.exe"):
            hits = sorted(glob.glob(str(Path(base) / pattern)))
            if hits:
                return Path(hits[-1])
    return None


def _app_command(browser: Path, url: str, profile: Path) -> list[str]:
    cmd = [str(browser), f"--app={url}", f"--user-data-dir={profile}", "--no-first-run", "--no-default-browser-check", "--window-size=1440,900"]
    if sys.platform.startswith("linux") and hasattr(os, "geteuid") and os.geteuid() == 0:
        cmd.append("--no-sandbox")
    extra = cfg.env("BROWSER_ARGS")
    if extra:
        cmd += shlex.split(extra)
    return cmd


def _quiet() -> dict:
    return dict(stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def open_window(url: str) -> tuple[str, subprocess.Popen | None]:
    app = installed_app()
    if app:
        env = dict(os.environ, **{f"{cfg.ENV_PREFIX}_WINDOW_URL": url})
        proc = subprocess.Popen([str(app)], env=env, **_quiet())
        atexit.register(_stop, proc)
        return "app", proc
    browser = chromium()
    if browser:
        profile = Path(tempfile.mkdtemp(prefix=f"{cfg.APP_ID}-window-"))
        proc = subprocess.Popen(_app_command(browser, bootstrap(url, profile), profile), **_quiet())
        atexit.register(_retire, proc, profile)
        return "browser app window", proc
    folder = Path(tempfile.mkdtemp(prefix=f"{cfg.APP_ID}-open-"))
    if webbrowser.open(bootstrap(url, folder)):
        return "default browser", None
    return "none", None


def bootstrap(url: str, folder: Path) -> str:
    page = folder / "open-window.html"
    fd = os.open(page, os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, "O_NOFOLLOW", 0), 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as handle:
        handle.write(f"<!doctype html><meta charset=utf-8><meta name=referrer content=no-referrer><script>location.replace({json.dumps(url)});</script>")
    return page.as_uri()


def _stop(proc: subprocess.Popen) -> None:
    if proc.poll() is None:
        proc.terminate()
        try:
            proc.wait(5)
        except subprocess.TimeoutExpired:
            proc.kill()


def _retire(proc: subprocess.Popen, profile: Path) -> None:
    _stop(proc)
    shutil.rmtree(profile, ignore_errors=True)
