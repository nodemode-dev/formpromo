# MCP Tool Reference

Both servers, their tools, and how to register them. Both are stdio,
stateless, log to stderr only, and return errors in-result with recovery
text.

## themeanizor-mcp-server (Node)

Location: `<repo>/mcp/server.mjs` (own package.json;
`@modelcontextprotocol/sdk` + zod; `cd mcp && npm install`). Kits live in
`KITS_DIR` (default `../kits` next to server.mjs, the same folder the app's
Kit library panel uses). Kit ids: `[a-z0-9][a-z0-9-_]{0,63}`
case-insensitive; only the seven kit filenames are readable/writable.

| Tool | Input | Returns | Notes |
| --- | --- | --- | --- |
| `themeanizor_list_kits` | none | `{ kitsDir, kits: [{ id, name, files }] }` | Start here; read-only |
| `themeanizor_get_kit` | `id` | parsed theme.json + file list | The full design spec; read-only |
| `themeanizor_get_kit_file` | `id`, `file` (enum of the 7 names) | file text | Read AGENT_README.md first when applying a theme |
| `themeanizor_save_kit` | `id`, `files: [{ name, text }]` | write result | Creates or overwrites; destructive hint; filename whitelist |

Registration (Claude Code):

```bash
claude mcp add themeanizor -- node /abs/path/themeanizor/mcp/server.mjs
```

Or `.mcp.json` (a sample ships at the repo root):

```json
{
  "mcpServers": {
    "themeanizor": {
      "command": "node",
      "args": ["/abs/path/themeanizor/mcp/server.mjs"],
      "env": { "KITS_DIR": "/abs/path/themeanizor/kits" }
    }
  }
}
```

Smoke test over raw JSON-RPC on stdin: `initialize`,
`notifications/initialized`, `tools/list`, then a `tools/call`; traversal
ids are rejected.

## icolab (Python FastMCP)

Location: `<repo>/mcp/server.py`; reads the same `public/data/` JSON files
as the app, so agent results match the UI exactly. Setup:

```bash
cd icolab/mcp
./icolab_mcp_install                     # venv + mcp[cli]>=1.27,<2
.venv/bin/python test_client.py          # lists tools, runs search + get
claude mcp add icolab -- "$(pwd)/.venv/bin/python" "$(pwd)/server.py"
```

| Tool | Input | Returns | Notes |
| --- | --- | --- | --- |
| `list_icon_sets` | none | sets with prefix, name, license, count, styles | |
| `list_categories` | `set?` | category facets (one set or totals) | |
| `search_icons` | `query`, `set?`, `style?`, `category?`, `limit<=100` | ranked hits with exact `id`, tags, 24px svg preview | Every query token must match name/tag/category |
| `get_icon_svg` | `id` (`set:name`), `size?`, `stroke_color?` | full `<svg>` markup + license, viewBox, metadata | The artifact to paste; suggests near-matches on miss |

There is also a `find_icons_for_build` MCP prompt encoding the selection
strategy (one set per UI, currentColor theming, Solar/LobeHub obligations).

## Choosing between MCP and the bundled scripts

The pack's `icon_search.py` mirrors the icolab tools (same data, same
ranking) and `build_kit.mjs` produces exactly what
`themeanizor_get_kit_file` would serve for a saved spec. Use the scripts in
one-shot sandbox work; use the MCP servers for persistent agent sessions,
GUI round-trips (design in the app, agent reads the kit), or multi-agent
sharing of the kit library folder.
