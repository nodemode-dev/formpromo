import json
import os
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
CONFIG_FILE = Path(os.environ.get("FORMPROMO_CONFIG") or REPO / "formpromo.config.json")


def _load() -> tuple[str, dict[str, str]]:
    data = json.loads(CONFIG_FILE.read_text(encoding="utf-8"))
    if data.get("format") != "formpromo-config" or data.get("format_version") != 1:
        raise SystemExit(f"{CONFIG_FILE} is not a formpromo config (format formpromo-config, format_version 1)")
    workspace = Path(os.path.expanduser(os.environ.get("FORMPROMO_WORKSPACE") or data["workspace"]))
    if not workspace.is_absolute():
        workspace = (CONFIG_FILE.parent / workspace).resolve()
    roots = {name: os.path.expanduser(value.replace("{workspace}", str(workspace))) for name, value in data["roots"].items()}
    for name in list(roots):
        override = os.environ.get(f"FORMPROMO_{name.upper()}")
        if override:
            roots[name] = os.path.expanduser(override)
    return str(workspace), roots


WORKSPACE, ROOTS = _load()
SRC = ROOTS["src"]
REC = ROOTS["rec"]
AUDIO = ROOTS["audio"]
FILM = ROOTS["film"]
DELIVER = ROOTS["deliver"]
CAPTURE = ROOTS["capture"]
PREVIZ = ROOTS["previz"]
APP_REPO = ROOTS["app_repo"]
APP_LOGO = ROOTS["app_logo"]


if __name__ == "__main__":
    if len(sys.argv) != 2 or (sys.argv[1] != "workspace" and sys.argv[1] not in ROOTS):
        raise SystemExit("usage: python3 pipeline/config.py workspace|" + "|".join(ROOTS))
    print(WORKSPACE if sys.argv[1] == "workspace" else ROOTS[sys.argv[1]])
