# IcoLab MCP server

Lets an agent (Claude Code, Claude Desktop, Cursor, or any MCP client) search
your local IcoLab icon library and pull exact SVGs for a build. It reads the
**same `public/data/*.json`** the web app serves, so what the agent finds is
exactly what the app shows - 40,000+ icons across 12 sets, every body using
`currentColor`.

No account, no network, no bridge - it's a local stdio server over a folder of
JSON. Runs read-only.

## Tools

| Tool | What it does |
|---|---|
| `list_icon_sets` | Every set with counts, styles, license, category count. Learn the set *prefixes* here. |
| `list_categories` | Browsable categories (with counts) for a set, or the global vocabulary. Narrows a search. |
| `search_icons` | Find icons by name / tag / category; filter by `set`, `style`, `category`; ranked results with 24px previews and exact ids. |
| `get_icon_svg` | Full SVG markup for one `id` (the paste artifact). Options: `size`, `stroke_color`. |

Plus a `find_icons_for_build` **prompt** that teaches the decision tree (search →
keep one set consistent → get_icon_svg → theme via `currentColor`; respects the
Solar CC-BY and LobeHub trademark notes).

Typical agent flow: `search_icons("settings", set="lucide")` → pick an `id` →
`get_icon_svg("lucide:settings")` → paste the SVG.

## Setup

Requires Python 3.10+ and the icon data (the `public/data/` folder that ships
with IcoLab). The server defaults to `../public/data` relative to `server.py`;
override with the `ICOLAB_DATA` env var.

### Option A - venv (simplest, no global installs)

```bash
cd mcp
python3 -m venv .venv
. .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install 'mcp[cli]>=1.27,<2'
python server.py              # Ctrl-C to stop; it speaks MCP over stdio
```

### Option B - uvx (no venv to manage)

```bash
uvx --from 'mcp[cli]>=1.27,<2' python /abs/path/to/icolab/mcp/server.py
```

### Register with Claude Code

```bash
# from the repo root, using the venv python you created above
claude mcp add icolab -- /abs/path/to/icolab/mcp/.venv/bin/python /abs/path/to/icolab/mcp/server.py

# or point at a custom data dir
claude mcp add icolab --env ICOLAB_DATA=/abs/path/to/icolab/public/data -- \
  /abs/path/to/icolab/mcp/.venv/bin/python /abs/path/to/icolab/mcp/server.py
```

Then, in a Claude Code session: *"search IcoLab for a settings icon in the
lucide set and give me the SVG."*

### Register with Claude Desktop

Add to `claude_desktop_config.json` (Settings → Developer → Edit Config):

```json
{
  "mcpServers": {
    "icolab": {
      "command": "/abs/path/to/icolab/mcp/.venv/bin/python",
      "args": ["/abs/path/to/icolab/mcp/server.py"],
      "env": { "ICOLAB_DATA": "/abs/path/to/icolab/public/data" }
    }
  }
}
```

Restart Claude Desktop; the `icolab` tools appear in the tools menu.

## Verify

```bash
# functional smoke test (lists tools, runs search + get)
.venv/bin/python test_client.py

# or open it in the official MCP Inspector
npx -y @modelcontextprotocol/inspector .venv/bin/python server.py
```

## Notes

- **stdio transport, loopback, read-only.** The server never writes to stdout
  (that's the protocol channel) - diagnostics go to stderr. It only reads the
  JSON data files; it can't modify anything.
- **One source of truth.** Point `ICOLAB_DATA` at the app's `public/data` and the
  MCP server and the web app stay perfectly in sync. Regenerate icons with
  `tools/build-data.mjs` and both pick up the change.
- **Licensing carries through.** `get_icon_svg` returns each icon's `license`.
  Solar is CC BY 4.0 (credit "Solar Icons by 480 Design"); LobeHub logos are
  trademarks (identification use only). See the repo's `LICENSES.md`.
