# kit library

Drop exported theme kits in here (one folder per kit, containing at least
`theme.json`). The app's Kit library panel lists this folder while the dev
server runs, lets you open any kit into the editor, and saves the current
theme back here. The MCP server (`mcp/`) exposes this same folder to agents,
so anything you save becomes fetchable by Claude Code and friends.

    kits/
      my-orange-theme/
        theme.json        <- required
        tokens.css
        glass.css
        background.js
        icons.js
        demo.html
        AGENT_README.md
