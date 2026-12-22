#!/usr/bin/env python3
"""./formpromo agents: Claude Code, Codex, Cursor, Antigravity and Grok Build driving FormPromo.

  sync [--check]       regenerate the formpromo-harness skill's generated references (tools.md, templates.md) from the engine,
                       mirror .claude/skills to .agents/skills and write agents/manifest.json; --check exits 1 when anything drifted
  install [--dry-run] [claude|codex|cursor|antigravity|grok|claude-desktop ...]
                       set the clients up for this user account: the MCP server and the skill (claude, codex, cursor, antigravity
                       and grok by default; Antigravity's file is ~/.gemini/config/mcp_config.json, Grok Build's is ~/.grok/config.toml
                       or $GROK_HOME/config.toml); each file is backed up beside itself before it changes
  uninstall [--dry-run] [claude|codex|cursor|antigravity|grok|claude-desktop ...]
                       take the MCP server out of the same files (the same five by default); the skill folders are kept
  status               which clients are on this computer, whether each has the MCP server, the consent policy, and whether
                       the skills are in step
  policy ask|allowed|blocked
                       how outside agents are treated (ask is the default; the window can change it too)
"""

import filecmp
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

from app.agent import agent_config as cfg  # noqa: E402
from app.agent import connect, consent, tools  # noqa: E402
from app.engine import templates  # noqa: E402

SKILLS = ROOT / ".claude" / "skills"
MIRROR = ROOT / ".agents" / "skills"
MANIFEST = ROOT / "agents" / "manifest.json"
HARNESS = SKILLS / "formpromo-harness" / "references"
HEAD = f"Generated from the {cfg.APP_NAME} engine by `./{cfg.APP_ID} agents sync`; do not edit by hand."


def _schema_line(name: str, spec: dict, required: list[str]) -> str:
    kind = spec.get("type") or "/".join(s.get("type", "?") for s in spec.get("anyOf", [])) or "any"
    if kind == "array":
        kind = f"array of {spec.get('items', {}).get('type', 'any')}"
    return f"`{name}{'' if name in required else '?'}` ({kind})" + (f": {spec['description']}" if spec.get("description") else "")


def tools_md() -> str:
    out = [f"# {cfg.APP_NAME} MCP tools", "", HEAD, "",
           f"{len(tools.TOOLS)} tools on the `{cfg.APP_ID}` server. Read-only tools never ask the person; every other tool asks once per agent "
           f"per session in the {cfg.APP_NAME} window while the policy is ask, and the ones marked always asks ask every time.", "",
           "## Contents", "", " ".join(f"`{t['name']}`" for t in tools.TOOLS) + " · Prompts", ""]
    for t in tools.TOOLS:
        a = t["annotations"]
        flags = ["read-only" if a["readOnlyHint"] else "changes things"]
        if cfg.gated_action(t["name"], {"replace": True}):
            flags.append("always asks")
        out += [f"## {t['name']}", "", t["description"], "", f"Kind: {', '.join(flags)}.", ""]
        props, req = t["inputSchema"]["properties"], t["inputSchema"]["required"]
        if props:
            out += ["Arguments: " + "; ".join(_schema_line(k, v, req) for k, v in props.items()) + ".", ""]
    out += ["## Prompts", "", *[f"- `{p['name']}`: {p['description']}" for p in tools.PROMPTS], ""]
    return "\n".join(out)


def templates_md() -> str:
    rows = [r for r in templates.listing() if r["origin"] == "builtin"]
    out = [f"# {cfg.APP_NAME} built-in templates", "", HEAD, "", f"{len(rows)} built-in templates. `template_describe` returns a template's whole document.", ""]
    for r in rows:
        tpl, _ = templates.load(r["id"])
        needs = tpl.get("needs", {})
        out += [f"## {r['id']} · {r['name']}", "", tpl.get("description", ""), "",
                f"Cuts: {', '.join(f'{c['id']} ({c['label']}, {c['seconds']} s)' for c in tpl['cuts'])}. Aspects: {', '.join(tpl['aspects'])}. Outputs: {', '.join(tpl['hosts'])}.", "",
                f"Needs: markers {', '.join(needs.get('markers', [])) or 'none'}; roles {', '.join(needs.get('roles', [])) or 'none'}; lists {', '.join(needs.get('lists', [])) or 'none'}.", "",
                "Scenes: " + ", ".join(f"`{sid}` ({s['type']})" for sid, s in tpl["scenes"].items()) + ".", ""]
    return "\n".join(out)


def catalogue_md() -> str:
    rows = [r for r in templates.listing() if r["origin"] == "builtin"]
    out = ["# Built-in templates", "", HEAD, "",
           f"{len(rows)} templates. Each builds from a kit with `./{cfg.APP_ID} build`, renders as a finished film with `./{cfg.APP_ID} export film`, "
           f"and opens as a project with `export formcut` or `export formvfx`. The whole of each is in its `template.json`.", "",
           "| Template | Wave | Cuts | Aspects | Needs | What it is |", "| --- | --- | --- | --- | --- | --- |"]
    for r in sorted(rows, key=lambda r: (templates.load(r["id"])[0].get("wave", 9), r["id"])):
        tpl, _ = templates.load(r["id"])
        needs = tpl.get("needs", {})
        need = ", ".join(needs.get("markers", []) + needs.get("roles", []) + [f"info.{x}" for x in needs.get("lists", [])]) or "nothing"
        cuts = ", ".join(f"{c['id']} ({c['seconds']:g} s)" for c in tpl["cuts"])
        out.append(f"| [{tpl['name']}](builtin/{r['id']}/template.json) | {tpl.get('wave', '')} | {cuts} | {', '.join(tpl['aspects'])} | {need} | {tpl.get('description', '').split('. ')[0].rstrip('.')}. |")
    return "\n".join(out)


def launch() -> dict:
    bundled = json.loads((ROOT / "src-tauri" / "tauri.conf.json").read_text(encoding="utf-8"))["bundle"]["externalBin"]
    engine = next((Path(b).name for b in bundled if Path(b).name.endswith("-engine")), None)
    entry = (ROOT / "backend" / "formpromo_engine.py").read_text(encoding="utf-8")
    if not engine or "engine_start.prepare(" not in entry:
        sys.exit("agents: the bundled engine no longer answers `run mcp`")
    return {"binary": engine, "args": ["run", "mcp"]}


def manifest_json() -> str:
    names = [t["name"] for t in tools.TOOLS]
    data = {
        "format": "form-agent-manifest",
        "version": 1,
        "app": cfg.APP_ID,
        "mcp": {
            "tools": names,
            "read_only": [t["name"] for t in tools.TOOLS if t["annotations"]["readOnlyHint"]],
            "approval_gated": [n for n in names if cfg.gated_action(n, {"replace": True})],
            "transports": ["stdio", "http"],
            "launch": launch(),
        },
        "skills": [{"name": s, "sub_skills": sorted(p.name for p in (SKILLS / s / "sub-skills").iterdir() if p.is_dir()) if (SKILLS / s / "sub-skills").is_dir() else []} for s in cfg.SKILLS],
        "clients": list(connect.CLIENTS),
    }
    return json.dumps(data, indent=2)


GENERATED = {"tools.md": tools_md, "templates.md": templates_md, ROOT / "templates" / "README.md": catalogue_md, MANIFEST: manifest_json}


def _same_tree(a: Path, b: Path) -> bool:
    if not a.is_dir() or not b.is_dir():
        return False
    fa = sorted(p.relative_to(a) for p in a.rglob("*") if p.is_file())
    fb = sorted(p.relative_to(b) for p in b.rglob("*") if p.is_file())
    return fa == fb and all(filecmp.cmp(a / p, b / p, shallow=False) for p in fa)


def sync(check: bool) -> int:
    drift = []
    for name, make in GENERATED.items():
        path = name if isinstance(name, Path) else HARNESS / name
        text = make() + "\n"
        if not path.is_file() or path.read_text(encoding="utf-8") != text:
            drift.append(str(path.relative_to(ROOT)))
            if not check:
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(text, encoding="utf-8")
    for skill in cfg.SKILLS:
        src, dst = SKILLS / skill, MIRROR / skill
        if not src.is_dir():
            drift.append(f"{src.relative_to(ROOT)} (missing)")
            continue
        if not _same_tree(src, dst):
            drift.append(str(dst.relative_to(ROOT)))
            if not check:
                shutil.rmtree(dst, ignore_errors=True)
                dst.parent.mkdir(parents=True, exist_ok=True)
                shutil.copytree(src, dst)
    if check:
        if drift:
            print("out of step: " + ", ".join(drift) + f"\nrun ./{cfg.APP_ID} agents sync")
            return 1
        print("in step")
        return 0
    print("updated: " + ", ".join(drift) if drift else "already in step")
    return 0


def status() -> int:
    print(f"policy: {consent.policy()}" + (f" (forced by {cfg.ENV_PREFIX}_AGENTS)" if consent.state()["forced"] else ""))
    for name, found in connect.clients().items():
        mcp = any("already" in line and "MCP server" in line for line in connect.install([name], dry=True))
        print(f"{name}: {'found' if found else 'not found on PATH'}, MCP server {'set up' if mcp else 'not set up'}")
    sync(check=True)
    return 0


def main(argv: list[str]) -> int:
    if not argv or argv[0] in ("-h", "--help", "help"):
        print(__doc__)
        return 0
    cmd, rest = argv[0], argv[1:]
    if cmd == "sync":
        return sync("--check" in rest)
    if cmd == "--check":
        return sync(True)
    if cmd == "install":
        dry = "--dry-run" in rest
        for line in connect.install([a for a in rest if not a.startswith("--")] or None, dry):
            print(line)
        return 0
    if cmd == "uninstall":
        for line in connect.uninstall([a for a in rest if not a.startswith("--")] or None, "--dry-run" in rest):
            print(line)
        return 0
    if cmd == "status":
        return status()
    if cmd == "policy":
        if not rest:
            print(consent.policy())
            return 0
        try:
            print(f"policy: {consent.set_policy(rest[0])}")
        except ValueError as e:
            print(e)
            return 1
        return 0
    print(f"unknown: {cmd}\n{__doc__}")
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
