#!/usr/bin/env python3
"""Smoke test: launch server.py over stdio, list tools, and call each one.
Run with the venv python: .venv/bin/python test_client.py
"""
import asyncio
import json
import sys
from pathlib import Path

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

HERE = Path(__file__).parent


def _content_text(result):
    parts = []
    for c in result.content:
        if getattr(c, "type", None) == "text":
            parts.append(c.text)
    return "\n".join(parts)


async def main():
    params = StdioServerParameters(
        command=sys.executable,
        args=[str(HERE / "server.py")],
        env=None,
    )
    async with stdio_client(params) as (read, write):
        async with ClientSession(read, write) as session:
            await session.initialize()

            tools = await session.list_tools()
            print("TOOLS:", [t.name for t in tools.tools])

            prompts = await session.list_prompts()
            print("PROMPTS:", [p.name for p in prompts.prompts])

            # 1. list_icon_sets
            r = await session.call_tool("list_icon_sets", {})
            data = json.loads(_content_text(r))
            print(f"\nlist_icon_sets → total={data['total_icons']} sets={data['set_count']}")
            print("  sets:", ", ".join(f"{s['prefix']}({s['count']})" for s in data["sets"]))

            # 2. search all for 'arrow up'
            r = await session.call_tool("search_icons", {"query": "arrow up", "limit": 5})
            data = json.loads(_content_text(r))
            print(f"\nsearch 'arrow up' → matches={data['match_count']} returned={data['returned']}")
            for res in data["results"]:
                print(f"  {res['id']:32} [{res['style']}] {res['category']}")

            # 3. search within lucide, line style
            r = await session.call_tool("search_icons", {"query": "settings", "set": "lucide", "style": "default", "limit": 3})
            data = json.loads(_content_text(r))
            print(f"\nsearch 'settings' in lucide/default → {data['returned']} of {data['match_count']}")
            for res in data["results"]:
                print(f"  {res['id']}")

            # 4. tag search (lucide real tags): 'bidirectional'
            r = await session.call_tool("search_icons", {"query": "bidirectional", "limit": 5})
            data = json.loads(_content_text(r))
            print(f"\ntag search 'bidirectional' → {data['returned']} results")
            for res in data["results"]:
                print(f"  {res['id']:32} tags={res['tags'][:4]}")

            # 5. list_categories for customized
            r = await session.call_tool("list_categories", {"set": "customized"})
            data = json.loads(_content_text(r))
            print(f"\ncustomized categories: {len(data['categories'])}")
            print("  " + ", ".join(f"{c['name']}({c['count']})" for c in data["categories"][:6]) + " …")

            # 6. get_icon_svg exact
            r = await session.call_tool("get_icon_svg", {"id": "lucide:arrow-up"})
            data = json.loads(_content_text(r))
            print(f"\nget_icon_svg lucide:arrow-up → license={data['license']} uses_currentColor={data['uses_current_color']}")
            print("  svg:", data["svg"][:90], "…")

            # 7. get_icon_svg with fixed color + size
            r = await session.call_tool("get_icon_svg", {"id": "customized:anthropic", "size": 32, "stroke_color": "#f97316"})
            data = json.loads(_content_text(r))
            print(f"\nget customized:anthropic (size 32, #f97316):")
            print("  svg:", data["svg"][:110], "…")

            # 8. error path: bad id
            r = await session.call_tool("get_icon_svg", {"id": "lucide:does-not-exist-xyz"})
            data = json.loads(_content_text(r))
            print(f"\nbad id → error='{data.get('error','')}' did_you_mean={data.get('did_you_mean', [])[:3]}")

            print("\nALL OK")


if __name__ == "__main__":
    asyncio.run(main())
