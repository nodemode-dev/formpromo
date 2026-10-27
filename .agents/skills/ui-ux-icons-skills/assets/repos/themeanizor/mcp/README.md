# themeanizor-mcp-server

A stdio MCP server that exposes the repo's `kits/` library to agents (Claude
Code, Claude Desktop, Cursor, ...). Design a theme in themeanizor, save it to
the library, then let your coding agent pull the exact tokens/CSS/JS and apply
them to a project.

## Tools

| tool | what it does |
|---|---|
| `themeanizor_list_kits` | list kits (id, name, files) |
| `themeanizor_get_kit` | parsed `theme.json` for one kit |
| `themeanizor_get_kit_file` | any generated file as text (`tokens.css`, `glass.css`, `background.js`, `icons.js`, `demo.html`, `AGENT_README.md`, `theme.json`) |
| `themeanizor_save_kit` | write a kit into the library (create/overwrite) |

## Install

    cd mcp
    npm install

## Wire into Claude Code (project `.mcp.json`)

```json
{
  "mcpServers": {
    "themeanizor": {
      "command": "node",
      "args": ["./mcp/server.mjs"],
      "env": { "KITS_DIR": "./kits" }
    }
  }
}
```

Or one-off: `claude mcp add themeanizor -- node /path/to/themeanizor/mcp/server.mjs`

`KITS_DIR` defaults to the `kits/` folder next to `mcp/` - the same folder the
app's Kit library panel reads and writes.
