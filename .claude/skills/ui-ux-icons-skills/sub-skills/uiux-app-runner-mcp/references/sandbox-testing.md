# Sandbox Testing Patterns

Hard-won container gotchas from the original builds of both repos. Use
these instead of rediscovering them.

## Servers and tests must share one bash call

Background processes die between separate bash tool calls, and naive `&`
backgrounding can hang the tool. Two proven patterns:

Vite dev server + python test (themeanizor suites):

```bash
cd frontend
(npm run dev > /tmp/vite.log 2>&1 & echo $! > /tmp/vite.pid; sleep 4; \
 python3 /tmp/suite.py; kill $(cat /tmp/vite.pid) 2>/dev/null)
```

Static server + node test (IcoLab smoke):

```bash
cd dist && nohup python3 -m http.server 4890 >/tmp/py.log 2>&1 </dev/null & disown -a 2>/dev/null
sleep 3
cd /home/claude && timeout 60 node smoke.mjs </dev/null 2>&1
```

## Browser tooling paths

- Playwright + chromium install via pip (`--break-system-packages`) when
  needed for the themeanizor-style suites.
- A puppeteer + chromium pair is already bundled with mermaid-cli:
  module at
  `/home/claude/.npm-global/lib/node_modules/@mermaid-js/mermaid-cli/node_modules/puppeteer/lib/esm/puppeteer/puppeteer.js`,
  binary at
  `/home/claude/.cache/puppeteer/chrome-headless-shell/linux-*/chrome-headless-shell-linux64/chrome-headless-shell`.
  Launch with `headless: 'shell'` and
  `--no-sandbox --disable-setuid-sandbox`.
- Headless-shell screenshots sometimes render blank: trust DOM assertions
  (`$eval` / `$$eval`) and `getComputedStyle` over screenshots. When pixels
  matter, sample them with PIL (channel averages, unique-color counts)
  rather than eyeballing.

## App test handles and state

- themeanizor exposes `window.__themeanizor = { engine }` for tests
  (intentional, added in main.ts).
- Reset themeanizor state with BOTH `localStorage.clear()` AND
  `indexedDB.deleteDatabase('themeanizor')`, then reload. IndexedDB is the
  source of truth (db `themeanizor`, store `kv`, key
  `themeanizor-spec-v1`); localStorage holds a mirror only when the spec
  serializes at or under 3.5M chars, plus presets under
  `themeanizor-presets-v1`.
- IcoLab persists under `icolab.*` localStorage keys (in-memory fallback).
- Override `window.prompt/confirm/alert` before driving UI flows.
- Inspector sections are `.ins-panel`; open via a helper that checks
  `.collapsed`. Preset bars insert a first `<select>` into sections, which
  shifts child indices. `<canvas>` computed display defaults to `inline`.

## Validating exported kit files in Node

```bash
node --input-type=module -e "import('./background.js').then(m => console.log(typeof m.mountBackground))"
node --input-type=module -e "import('./icons.js').then(m => console.log(m.icon('download').length))"
```

Both must import cleanly and produce sane output; demo.html can be served
statically and asserted via DOM.

## MCP smoke over raw JSON-RPC

Spawn the server and speak newline-delimited JSON-RPC on stdin:
`initialize` -> `notifications/initialized` -> `tools/list` ->
`tools/call`. For icolab, `mcp/test_client.py` already does this.

## Repo hygiene when shipping changes

Both repos follow: bump the package version, prepend a BUILD_NOTES.md
entry, `npx tsc --noEmit` + `npm run build` green, `npm audit` at 0, zip
excluding node_modules to `/mnt/user-data/outputs/<name>_vX_Y_Z.zip`, and
(themeanizor) keep the background twins mirrored.
