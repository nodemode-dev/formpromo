#!/usr/bin/env python3
"""IcoLab MCP server — lets an agent (e.g. Claude) search the local IcoLab icon
corpus and pull exact SVGs for a build.

Archetype: API/data wrapper (no in-app bridge). It reads the very same
``public/data/*.json`` files the IcoLab web app serves, so the icons an agent
finds here are exactly what the app shows — one source of truth, 40k+ icons
across 12 sets, every body using ``currentColor`` so it inherits your CSS color.

Transport: stdio (local, trusted). Per MCP guidance for stdio servers we NEVER
print to stdout — stdout is the protocol stream. Any diagnostics go to stderr.

Run directly:
    python server.py                      # reads ../public/data
    ICOLAB_DATA=/path/to/data python server.py

Register with Claude Code (stdio):
    claude mcp add icolab -- python /abs/path/to/icolab/mcp/server.py
Or see mcp/README.md for a uvx one-liner and Claude Desktop config.
"""
from __future__ import annotations

import json
import os
import sys
from functools import lru_cache
from pathlib import Path
from typing import Any

try:
    from mcp.server.fastmcp import FastMCP
except ModuleNotFoundError:  # pragma: no cover - guidance path
    sys.stderr.write(
        "The 'mcp' package is required. Install with:\n"
        "  pip install 'mcp[cli]>=1.27,<2'\n"
        "or run via: uvx --from 'mcp[cli]>=1.27,<2' python server.py\n"
    )
    raise


# ---------------------------------------------------------------------------
# Data loading — lazy, cached. Points at the app's public/data by default.
# ---------------------------------------------------------------------------
def _data_dir() -> Path:
    env = os.environ.get("ICOLAB_DATA")
    if env:
        return Path(env).expanduser().resolve()
    # default: ../public/data relative to this file
    return (Path(__file__).parent.parent / "public" / "data").resolve()


DATA_DIR = _data_dir()


@lru_cache(maxsize=1)
def _manifest() -> dict[str, Any]:
    path = DATA_DIR / "manifest.json"
    if not path.exists():
        raise FileNotFoundError(
            f"manifest.json not found in {DATA_DIR}. Set ICOLAB_DATA to your "
            f"IcoLab public/data directory (the folder holding manifest.json "
            f"and set-*.json)."
        )
    return json.loads(path.read_text())


@lru_cache(maxsize=32)
def _load_set(prefix: str) -> dict[str, Any]:
    """Load one set's JSON. Cached so repeated searches are fast."""
    meta = next((s for s in _manifest()["sets"] if s["prefix"] == prefix), None)
    if not meta:
        raise ValueError(f"Unknown set '{prefix}'")
    path = DATA_DIR / meta["file"]
    return json.loads(path.read_text())


def _iter_icons(prefix: str):
    """Yield normalized icon dicts for a set."""
    data = _load_set(prefix)
    dw, dh = data.get("width", 24), data.get("height", 24)
    for row in data["icons"]:
        # tuple: [name, body, w, h, style, cat, tags]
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


def _all_prefixes() -> list[str]:
    return [s["prefix"] for s in _manifest()["sets"]]


def _svg(icon: dict[str, Any], size: int | None = None) -> str:
    """Assemble a complete standalone SVG string from a stored icon body."""
    w, h = icon["width"], icon["height"]
    dim = ""
    if size:
        dim = f' width="{size}" height="{size}"'
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}"{dim}>'
        f'{icon["body"]}</svg>'
    )


def _score(icon: dict[str, Any], tokens: list[str]) -> int:
    """Rank a match: exact name > name prefix > name contains > tag/category."""
    name = icon["name"].lower()
    if not tokens:
        return 1
    score = 0
    joined = " ".join(tokens)
    if name == joined:
        score += 100
    if name.startswith(joined):
        score += 40
    hay = f"{name} {icon['category'].lower()} {' '.join(icon['tags']).lower()}"
    for t in tokens:
        if t in name:
            score += 10
        elif t in hay:
            score += 3
        else:
            return -1  # every token must match somewhere
    # prefer shorter names (closer matches) and default style
    score -= min(len(name), 40) // 8
    if icon["style"] == "default":
        score += 2
    return score


# ---------------------------------------------------------------------------
# Server + tools
# ---------------------------------------------------------------------------
mcp = FastMCP("icolab")


@mcp.tool()
def list_icon_sets() -> dict[str, Any]:
    """List every icon set available in this IcoLab library, with counts,
    styles, license, and how many categories each has.

    Use this first to see what's available and to learn the set *prefixes* you'll
    pass to other tools (e.g. 'lucide', 'tabler', 'solar', 'customized'). Returns
    the grand total icon count across all sets too.
    """
    m = _manifest()
    sets = [
        {
            "prefix": s["prefix"],
            "name": s["name"],
            "count": s["count"],
            "styles": s.get("styles", []),
            "categories": s.get("categories", 0),
            "license": s.get("license", ""),
            "note": s.get("note"),
        }
        for s in m["sets"]
    ]
    return {"total_icons": m["total"], "set_count": len(sets), "sets": sets}


@mcp.tool()
def list_categories(set: str | None = None) -> dict[str, Any]:
    """List browsable categories (with icon counts) to help narrow a search.

    Pass a set prefix (e.g. 'lucide') to get that set's categories, or omit
    `set` to get the global category vocabulary. Feed a returned category name
    back into `search_icons(category=...)` to filter.
    """
    if set:
        data = _load_set(set)
        cats = [{"name": c, "count": n} for c, n in data.get("categories", [])]
        return {"set": set, "categories": cats}
    # global vocabulary from manifest order, aggregated across sets
    order = _manifest().get("categoryOrder", [])
    return {"set": None, "categories": [{"name": c} for c in order]}


@mcp.tool()
def search_icons(
    query: str = "",
    set: str | None = None,
    style: str | None = None,
    category: str | None = None,
    limit: int = 30,
) -> dict[str, Any]:
    """Search the icon library by name, tag, or category and return ranked
    matches with their ids and a small inline SVG preview.

    This is the main discovery tool. Every token in `query` must match somewhere
    (icon name, category, or tags); results are ranked with exact/prefix name
    matches first. Narrow with optional filters:
      - `set`: restrict to one set prefix (e.g. 'lucide'); omit to search all.
      - `style`: e.g. 'line', 'fill', 'bold', 'duotone', 'default'.
      - `category`: a category name from `list_categories`.
    Returns up to `limit` results (default 30, max 100). Each result has the
    exact `id` to pass to `get_icon_svg`, plus set/style/category/tags and a
    24px `svg` preview. If nothing matches, try fewer/broader terms or drop a
    filter — the response says how many were scanned.
    """
    limit = max(1, min(int(limit), 100))
    tokens = [t for t in query.lower().split() if t]
    prefixes = [set] if set else _all_prefixes()

    scored: list[tuple[int, dict[str, Any]]] = []
    scanned = 0
    for prefix in prefixes:
        try:
            for icon in _iter_icons(prefix):
                scanned += 1
                if style and icon["style"] != style:
                    continue
                if category and icon["category"] != category:
                    continue
                s = _score(icon, tokens)
                if s < 0:
                    continue
                scored.append((s, icon))
        except (ValueError, FileNotFoundError) as e:
            return {"error": str(e), "results": []}

    scored.sort(key=lambda p: p[0], reverse=True)
    top = [ic for _, ic in scored[:limit]]
    results = [
        {
            "id": ic["id"],
            "name": ic["name"],
            "set": ic["set"],
            "prefix": ic["prefix"],
            "style": ic["style"],
            "category": ic["category"],
            "tags": ic["tags"],
            "svg": _svg(ic, 24),
        }
        for ic in top
    ]
    return {
        "query": query,
        "filters": {"set": set, "style": style, "category": category},
        "match_count": len(scored),
        "returned": len(results),
        "scanned": scanned,
        "results": results,
        "hint": (
            "Pass a result's `id` to get_icon_svg for the full markup."
            if results
            else "No matches. Try fewer/broader terms or remove a filter; "
            "call list_icon_sets / list_categories to see what exists."
        ),
    }


@mcp.tool()
def get_icon_svg(id: str, size: int | None = None, stroke_color: str | None = None) -> dict[str, Any]:
    """Return the complete SVG markup for one icon, by its exact `id`
    (e.g. 'lucide:arrow-up' or 'customized:custom-n-mark').

    This is the artifact you paste into a build. The body uses `currentColor`,
    so by default the icon inherits the surrounding text color. Options:
      - `size`: add explicit width/height in px (otherwise it scales to its box).
      - `stroke_color`: replace `currentColor` with a literal color (e.g.
        '#f97316' or 'white') if you need a fixed color baked in.
    Returns the `svg` string plus metadata (set, style, category, license,
    viewBox). Get the `id` from `search_icons`. If the id isn't found, the error
    lists close name matches.
    """
    if ":" not in id:
        return {"error": f"id must look like 'set:name', got '{id}'. Use search_icons to find ids."}
    prefix, name = id.split(":", 1)
    try:
        match = next((ic for ic in _iter_icons(prefix) if ic["name"] == name), None)
    except (ValueError, FileNotFoundError) as e:
        return {"error": str(e)}
    if not match:
        # suggest near matches within the set
        try:
            near = [ic["name"] for ic in _iter_icons(prefix) if name.lower() in ic["name"].lower()][:8]
        except Exception:
            near = []
        return {
            "error": f"No icon '{name}' in set '{prefix}'.",
            "did_you_mean": near,
            "hint": "Call search_icons to find the exact id.",
        }
    svg = _svg(match, size)
    if stroke_color:
        svg = svg.replace("currentColor", stroke_color)
    return {
        "id": match["id"],
        "name": match["name"],
        "set": match["set"],
        "style": match["style"],
        "category": match["category"],
        "tags": match["tags"],
        "license": match["license"],
        "viewBox": f'0 0 {match["width"]} {match["height"]}',
        "uses_current_color": "currentColor" in match["body"] and not stroke_color,
        "svg": svg,
    }


@mcp.prompt()
def find_icons_for_build() -> str:
    """Strategy for using IcoLab to pick icons for a UI build."""
    return (
        "You are choosing icons from the local IcoLab library for a build.\n\n"
        "Decision tree:\n"
        "1. If you don't know what sets/prefixes exist, call `list_icon_sets`.\n"
        "2. To find an icon, call `search_icons` with a concept word (e.g. "
        "'settings', 'arrow up', 'trash'). Every query token must match a name, "
        "tag, or category, so prefer one or two concrete words.\n"
        "3. Keep one icon SET consistent across a UI for visual coherence — pass "
        "`set=` (e.g. 'lucide') to stay within one family. Use `style=` to keep "
        "line vs. fill consistent.\n"
        "4. When you've found the right icon, call `get_icon_svg` with its `id` "
        "to get markup to paste. Bodies use `currentColor`, so they inherit the "
        "surrounding text color — set CSS `color` to theme them, or pass "
        "`stroke_color` to bake a fixed color.\n"
        "5. Attribution: icons from the 'Solar' set are CC BY 4.0 — credit "
        "\"Solar Icons by 480 Design\" if you ship them. 'LobeHub AI' logos are "
        "brand trademarks — use them only to identify the provider they depict.\n"
    )


def main() -> None:
    # Fail fast with a clear stderr message if data is missing.
    try:
        _manifest()
    except Exception as e:  # noqa: BLE001
        sys.stderr.write(f"[icolab-mcp] {e}\n")
    mcp.run(transport="stdio")


if __name__ == "__main__":
    main()
