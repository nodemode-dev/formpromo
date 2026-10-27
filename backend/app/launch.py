import runpy
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
SCRIPTS = {"mcp": "mcp_stdio.py", "agents": "agents.py", "doctor": "doctor.py"}


def main() -> int:
    argv = sys.argv[1:]
    head = argv[0] if argv else ""
    if head == "serve":
        from .server import main as serve
        return serve(argv[1:])
    if head == "claude":
        from .agent.claude_code import main as claude
        return claude(argv[1:])
    if head in SCRIPTS:
        script = REPO / "setup" / SCRIPTS[head]
        sys.argv = [str(script), *argv[1:]]
        runpy.run_path(str(script), run_name="__main__")
        return 0
    from .cli import main as cli
    return cli(argv)


if __name__ == "__main__":
    sys.exit(main())
