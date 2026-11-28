#!/usr/bin/env python3
"""icon_search.py · search and extract from the bundled 36,769-icon IcoLab
dataset (11 open-source sets) without running the app or its MCP server.

Reads the icon dataset from the icolab repo bundled with this skill at
assets/repos/icolab/, or from any directory / repo zip you point it at.

Data resolution order:
  1. --data PATH            a directory containing manifest.json + set-*.json,
                            (a repo root, a dataset dir, or a repo zip)
  2. $ICOLAB_DATA           same semantics
  3. the bundled repo      ../../../assets/repos/icolab/public/data (skill layout)

Commands
  sets                                   list the 11 sets with license + count
  categories [--set PREFIX]              list category facets
  search QUERY [--set --style --category --limit N --svg]
                                         ranked search over name/tags/category
  get ID [--size N] [--color HEX] [--out FILE.svg]
                                         full SVG for one icon (ID = set:name)
  pack ID [ID ...] [--out FILE] [--format js|glyphs|customGlyphs]
       [--rename set:name=newname ...] [--size N] [--stroke W] [--keep-stroke]
                                         bundle icons for a build:
                                         js           icons.js-style ES module
                                         glyphs       GLYPHS object entries
                                         customGlyphs theme.json icons.customGlyphs JSON

IDs look like "lucide:settings" or "solar:cloud-bold". Scoring matches the
icolab MCP server: every query token must match name, category, or a tag;
exact and prefix name matches rank first.

Licensing: Solar is CC BY 4.0 (credit "Solar Icons by 480 Design" if shipped);
LobeHub AI logos are brand trademarks (nominative use only). The rest are
MIT / ISC / Apache-2.0. `sets` prints the license per set.
"""

from __future__ import annotations

import argparse
import glob as globmod
import json
import os
import re
import sys
import zipfile
from pathlib import Path
from typing import Any, Iterator

HERE = Path(__file__).resolve().parent
_CACHE: dict[str, dict[str, Any]] = {}
_MANIFEST: dict[str, Any] | None = None
_SOURCE: tuple[str, Any] | None = None  # ("dir", Path) or ("zip", (ZipFile, root))


def _find_default_data() -> str | None:
    env = os.environ.get("ICOLAB_DATA")
    if env:
        return env
    repos = HERE.parent.parent.parent / "assets" / "repos"
    for cand in (
        repos / "icolab" / "public" / "data",
        repos / "themeanizor" / "frontend" / "public" / "icons",
    ):
        if (cand / "manifest.json").exists():
            return str(cand)
    hits = sorted(globmod.glob(str(repos / "icolab*.zip")))
    if hits:
        return hits[-1]
    return None


def _open_source(data: str | None) -> None:
    global _SOURCE
    if _SOURCE is not None:
        return
    data = data or _find_default_data()
    if not data:
        sys.exit(
            "icon_search: no data source. Pass --data <dir-or-zip>, set "
            "ICOLAB_DATA, or keep the bundled icolab repo in assets/repos/."
        )
    p = Path(data)
    if p.is_dir():
        for cand in (
            p,
            p / "public" / "data",
            p / "public" / "icons",
            p / "frontend" / "public" / "icons",
            p / "data",
        ):
            if (cand / "manifest.json").exists():
                _SOURCE = ("dir", cand)
                return
        sys.exit(f"icon_search: no manifest.json found under {p}")
    if p.is_file() and p.suffix == ".zip":
        zf = zipfile.ZipFile(p)
        root = None
        for n in zf.namelist():
            if n.endswith("public/data/manifest.json") or n.endswith("public/icons/manifest.json"):
                root = n.rsplit("manifest.json", 1)[0]
                break
            if n.endswith("/manifest.json") and root is None:
                root = n.rsplit("manifest.json", 1)[0]
        if root is None:
            sys.exit(f"icon_search: no manifest.json found inside {p}")
        _SOURCE = ("zip", (zf, root))
        return
    sys.exit(f"icon_search: data source not found: {data}")


def _read_json(name: str) -> Any:
    kind, src = _SOURCE  # type: ignore[misc]
    if kind == "dir":
        plain = src / name
        if plain.exists():
            return json.loads(plain.read_text(encoding="utf-8"))
        gz = src / (name + ".gz")
        if gz.exists():
            import gzip
            with gzip.open(gz, "rt", encoding="utf-8") as fh:
                return json.load(fh)
        sys.exit(f"icon_search: missing {name} (or {name}.gz) in {src}")
    zf, root = src
    with zf.open(root + name) as fh:
        return json.load(fh)


def manifest() -> dict[str, Any]:
    global _MANIFEST
    if _MANIFEST is None:
        _MANIFEST = _read_json("manifest.json")
    return _MANIFEST


def load_set(prefix: str) -> dict[str, Any]:
    if prefix not in _CACHE:
        known = [s["prefix"] for s in manifest()["sets"]]
        if prefix not in known:
            sys.exit(f"icon_search: unknown set '{prefix}'. Sets: {', '.join(known)}")
        _CACHE[prefix] = _read_json(f"set-{prefix}.json")
    return _CACHE[prefix]


def iter_icons(prefix: str) -> Iterator[dict[str, Any]]:
    data = load_set(prefix)
    dw, dh = data.get("width", 24), data.get("height", 24)
    for row in data["icons"]:
        name, body, w, h, style, cat, tags = row
        yield {
            "id": f"{prefix}:{name}",
            "prefix": prefix,
            "set": data["name"],
            "name": name,
            "style": style,
            "category": cat,
            "tags": tags,
            "body": body,
            "width": w or dw,
            "height": h or dh,
            "license": data.get("license", ""),
        }


def score(icon: dict[str, Any], tokens: list[str]) -> int:
    """Same ranking as the icolab MCP server."""
    name = icon["name"].lower()
    if not tokens:
        return 1
    s = 0
    joined = " ".join(tokens)
    if name == joined:
        s += 100
    if name.startswith(joined):
        s += 40
    hay = f"{name} {icon['category'].lower()} {' '.join(icon['tags']).lower()}"
    for t in tokens:
        if t in name:
            s += 10
        elif t in hay:
            s += 3
        else:
            return -1
    s -= min(len(name), 40) // 8
    if icon["style"] == "default":
        s += 2
    return s


STROKE_W_RE = re.compile(r'\sstroke-width="[^"]*"')


def normalize_body(body: str, adapt_stroke: bool) -> str:
    """Strip hard-coded stroke-widths so a CSS --icon-stroke variable (or the
    pack's baked default) governs weight. Mirrors themeanizor normalizeBody."""
    return STROKE_W_RE.sub("", body) if adapt_stroke else body


def full_svg(icon: dict[str, Any], size: int | None, color: str | None) -> str:
    dim = f' width="{size}" height="{size}"' if size else ""
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" '
        f'viewBox="0 0 {icon["width"]} {icon["height"]}"{dim}>{icon["body"]}</svg>'
    )
    if color:
        svg = svg.replace("currentColor", color)
    return svg


def find_icon(icon_id: str) -> dict[str, Any]:
    if ":" not in icon_id:
        sys.exit(f"icon_search: id must look like set:name, got '{icon_id}'")
    prefix, name = icon_id.split(":", 1)
    for ic in iter_icons(prefix):
        if ic["name"] == name:
            return ic
    near = [ic["name"] for ic in iter_icons(prefix) if name.lower() in ic["name"].lower()][:8]
    hint = f" Did you mean: {', '.join(near)}?" if near else ""
    sys.exit(f"icon_search: no icon '{name}' in set '{prefix}'.{hint}")


# ---------------------------------------------------------------- commands

def cmd_sets(_: argparse.Namespace) -> None:
    m = manifest()
    print(f"{'prefix':<12}{'name':<16}{'license':<14}{'count':>6}  styles")
    for s in m["sets"]:
        styles = ",".join(s.get("styles", [])[:6])
        print(f"{s['prefix']:<12}{s['name']:<16}{s.get('license',''):<14}{s.get('count',0):>6}  {styles}")
    print(f"\ntotal {m.get('total', '?')} icons across {len(m['sets'])} sets")
    print('note: Solar is CC BY 4.0 (credit "Solar Icons by 480 Design"); '
          "LobeHub AI marks are trademarks (nominative use only).")


def cmd_categories(args: argparse.Namespace) -> None:
    if args.set:
        for cat, n in load_set(args.set).get("categories", []):
            print(f"{n:>6}  {cat}")
    else:
        totals: dict[str, int] = {}
        for s in manifest()["sets"]:
            for cat, n in load_set(s["prefix"]).get("categories", []):
                totals[cat] = totals.get(cat, 0) + n
        for cat in manifest().get("categoryOrder", sorted(totals)):
            if cat in totals:
                print(f"{totals[cat]:>6}  {cat}")


def cmd_search(args: argparse.Namespace) -> None:
    tokens = [t for t in args.query.lower().split() if t]
    prefixes = [args.set] if args.set else [s["prefix"] for s in manifest()["sets"]]
    scored: list[tuple[int, dict[str, Any]]] = []
    for prefix in prefixes:
        for ic in iter_icons(prefix):
            if args.style and ic["style"] != args.style:
                continue
            if args.category and args.category.lower() not in ic["category"].lower():
                continue
            sc = score(ic, tokens)
            if sc >= 0:
                scored.append((sc, ic))
    scored.sort(key=lambda p: p[0], reverse=True)
    top = scored[: max(1, args.limit)]
    if not top:
        print("no matches. Try fewer/broader terms, drop a filter, or run "
              "'sets' / 'categories' to see what exists.")
        return
    print(f"{len(scored)} match(es), showing {len(top)}:")
    for sc, ic in top:
        tags = ", ".join(ic["tags"][:5])
        line = f"  {ic['id']:<34} {ic['style']:<9} {ic['category']:<22} {tags}"
        print(line.rstrip())
        if args.svg:
            print("    " + full_svg(ic, 24, None))


def cmd_get(args: argparse.Namespace) -> None:
    ic = find_icon(args.id)
    svg = full_svg(ic, args.size, args.color)
    if args.out:
        Path(args.out).write_text(svg + "\n", encoding="utf-8")
        print(f"wrote {args.out}  ({ic['id']}, {ic['license']}, "
              f"viewBox 0 0 {ic['width']} {ic['height']})")
    else:
        print(svg)


def _pack_entries(args: argparse.Namespace) -> list[dict[str, Any]]:
    renames = {}
    for r in args.rename or []:
        if "=" not in r:
            sys.exit(f"icon_search: --rename wants set:name=newname, got '{r}'")
        old, new = r.split("=", 1)
        renames[old] = new
    entries = []
    for icon_id in args.ids:
        ic = find_icon(icon_id)
        entries.append({
            "name": renames.get(icon_id, ic["name"]),
            "body": normalize_body(ic["body"], not args.keep_stroke),
            "w": ic["width"],
            "h": ic["height"],
            "id": ic["id"],
            "license": ic["license"],
        })
    return entries


def cmd_pack(args: argparse.Namespace) -> None:
    entries = _pack_entries(args)
    licenses = sorted({f"{e['id'].split(':')[0]} ({e['license']})" for e in entries})
    if args.format == "customGlyphs":
        out = json.dumps(
            [{"name": e["name"], "body": e["body"], "w": e["w"], "h": e["h"]} for e in entries],
            indent=2,
        )
        header = ""
    elif args.format == "glyphs":
        lines = [f"  {json.dumps(e['name'])}: {json.dumps(e['body'])}," for e in entries]
        out = "{\n" + "\n".join(lines) + "\n}"
        header = ""
    else:  # js module, icons.js-compatible surface
        glyph_lines = "\n".join(
            f"  {json.dumps(e['name'])}: {json.dumps({'b': e['body'], 'w': e['w'], 'h': e['h']})},"
            for e in entries
        )
        header = (
            "// icon pack generated by icon_search.py from the IcoLab dataset.\n"
            f"// sets used: {', '.join(licenses)}\n"
            "// bodies use currentColor; set CSS `color` to theme them.\n"
        )
        out = f"""{header}
export const DEFAULTS = {{ size: {args.size}, stroke: {args.stroke} }};

export const GLYPHS = {{
{glyph_lines}
}};

export function svg(name, opts) {{
  const o = opts || {{}};
  const g = GLYPHS[name];
  if (!g) return "";
  const size = o.size || DEFAULTS.size;
  const sw = o.stroke || DEFAULTS.stroke;
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + g.w + ' ' + g.h +
    '" width="' + size + '" height="' + size + '" stroke-width="' + sw +
    '" aria-hidden="true">' + g.b + "</svg>";
}}

export function icon(name, opts) {{
  return '<span class="icon">' + svg(name, opts) + "</span>";
}}
"""
        header = ""
    if args.out:
        Path(args.out).write_text(out + ("\n" if not out.endswith("\n") else ""), encoding="utf-8")
        print(f"wrote {args.out}  ({len(entries)} glyph(s); sets: {', '.join(licenses)})")
    else:
        print(out)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", help="dataset dir, repo root, or repo zip (default: bundled icolab repo)")
    sub = ap.add_subparsers(dest="cmd", required=True)

    sub.add_parser("sets", help="list icon sets")

    p = sub.add_parser("categories", help="list category facets")
    p.add_argument("--set", help="one set prefix (default: totals across all)")

    p = sub.add_parser("search", help="ranked icon search")
    p.add_argument("query")
    p.add_argument("--set", help="restrict to one set prefix, e.g. lucide")
    p.add_argument("--style", help="e.g. line, fill, bold, duotone, default")
    p.add_argument("--category", help="category substring filter")
    p.add_argument("--limit", type=int, default=20)
    p.add_argument("--svg", action="store_true", help="print a 24px SVG per hit")

    p = sub.add_parser("get", help="full SVG for one icon id (set:name)")
    p.add_argument("id")
    p.add_argument("--size", type=int)
    p.add_argument("--color", help="bake a literal color instead of currentColor")
    p.add_argument("--out", help="write to an .svg file instead of stdout")

    p = sub.add_parser("pack", help="bundle icons for a build")
    p.add_argument("ids", nargs="+")
    p.add_argument("--out", help="output file (default stdout)")
    p.add_argument("--format", choices=["js", "glyphs", "customGlyphs"], default="js")
    p.add_argument("--rename", action="append", metavar="set:name=newname")
    p.add_argument("--size", type=int, default=18, help="js format default size")
    p.add_argument("--stroke", type=float, default=1.6, help="js format default stroke")
    p.add_argument("--keep-stroke", action="store_true",
                   help="keep hard-coded stroke-width attrs (default: strip them)")

    args = ap.parse_args()
    _open_source(args.data)
    {
        "sets": cmd_sets,
        "categories": cmd_categories,
        "search": cmd_search,
        "get": cmd_get,
        "pack": cmd_pack,
    }[args.cmd](args)


if __name__ == "__main__":
    main()
