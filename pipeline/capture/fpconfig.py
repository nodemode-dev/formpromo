import importlib.util
import os
import sys

sys.path.insert(0, os.path.join(os.environ["FORMPROMO_REPO"], "pipeline") if os.environ.get("FORMPROMO_REPO") else os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from config import APP_LOGO, APP_REPO, AUDIO, CAPTURE, DELIVER, FILM, PREVIZ, REC, REPO, SRC, WORKSPACE


def finder():
    name = "formpromo_agent_lookup"
    if name not in sys.modules:
        spec = importlib.util.spec_from_file_location(name, REPO / "backend" / "app" / "agent" / "agent_lookup.py")
        module = importlib.util.module_from_spec(spec)
        sys.modules[name] = module
        spec.loader.exec_module(module)
    return sys.modules[name]


def claude(words: list[str]) -> tuple[list[str], dict]:
    lookup = finder()
    found = lookup.find("claude", override_vars=("FORMPROMO_CLAUDE_BIN",))
    if not found.path:
        raise SystemExit(lookup.sentence(found, lookup.install("claude")))
    env = lookup.child_env(found.path)
    return lookup.start_argv([found.path, *words], env), env
