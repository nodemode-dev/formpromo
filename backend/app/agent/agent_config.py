import os
import sys
from pathlib import Path

APP_ID = "formpromo"
APP_NAME = "FormPromo"
APP_KIND = "a promo builder: kits of media, style and sourced claims, templates, previews, and FormCut and FormVFX projects"
ENV_PREFIX = "FORMPROMO"
ENGINE_PORT = 8350
WINDOW_PORTS = (5350, 5351)
EXTRA_ORIGINS: tuple[str, ...] = ()
AGENT_DIR_DEFAULT = Path.home() / "FormPromo" / "Agent"
CHAT_PANE = False
SKILLS = ("formpromo-harness", "formpromo-skillset", "intro-ai-skillset", "ui-ux-icons-skills", "form-motiongraphic")

HEADER_AGENT = f"x-{APP_ID}-agent"
HEADER_AGENT_KEY = f"x-{APP_ID}-agent-key"
HEADER_INAPP = f"x-{APP_ID}-inapp"
HEADER_LOCAL = f"x-{APP_ID}-local"
PANEL_SOURCE = "panel:formvfx-panel"
PANEL_HEADER = f"x-{APP_ID}-panel"
HEADER_WINDOW_KEY = f"x-{APP_ID}-window-key"


def env(name: str, default: str = "") -> str:
    return os.environ.get(f"{ENV_PREFIX}_{name}", default)


def on_android() -> bool:
    return env("PLATFORM") == "android"


def engine_port() -> int:
    try:
        return int(env("PORT", str(ENGINE_PORT)))
    except ValueError:
        return ENGINE_PORT


def data_dir() -> Path:
    explicit = env("DATA_DIR")
    if explicit:
        base = Path(explicit).expanduser()
    elif sys.platform == "darwin":
        base = Path.home() / "Library" / "Application Support" / APP_NAME
    elif os.name == "nt":
        base = Path(os.environ.get("APPDATA") or Path.home() / "AppData" / "Roaming") / APP_NAME
    else:
        base = Path(os.environ.get("XDG_DATA_HOME") or Path.home() / ".local" / "share") / APP_ID
    base.mkdir(parents=True, exist_ok=True)
    return base


def window_origins(port: int) -> list[str]:
    hosts = ("127.0.0.1", "localhost")
    own = [f"http://{h}:{port}" for h in hosts]
    dev = [f"http://{h}:{p}" for p in WINDOW_PORTS for h in hosts]
    return [*own, *dev, "tauri://localhost", "http://tauri.localhost", *EXTRA_ORIGINS]


def gated_action(tool: str, args: dict) -> str | None:
    if tool == "template_import" and args.get("replace"):
        return "replace one of your templates with an imported file"
    if tool == "template_update":
        return "overwrite one of your templates"
    if args.get("overwrite") is True:
        return f"replace a file that is already there ({args.get('out') or 'the default name'})"
    if tool == "terminal_open":
        return "open a terminal on this computer, in the agent folder, that the agent can type into"
    if tool == "terminal_send":
        return f"type into terminal {args.get('id', '')}: {str(args.get('text', ''))[:200]}" + (" and press Return" if args.get("enter") else "")
    return None
