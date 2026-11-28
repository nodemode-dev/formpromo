---
name: uiux-app-runner-mcp
description: "Run the bundled themeanizor and IcoLab apps, use the kit library folder and its HTTP API, and register or call both MCP servers (themeanizor Node stdio server, IcoLab Python FastMCP server). Use for booting the GUIs, wiring .mcp.json, or agent access to kits and icons."
---

# App Runner and MCP

## Purpose

Get the two source applications and their MCP servers running, from the
full repos bundled at `../../assets/repos/themeanizor/` and
`../../assets/repos/icolab/` (relative to this folder), and wire agents to
them.

## Copy out and boot

The skills mount is read-only, and `npm install` writes into the repo, so
always copy a repo to a writable workdir before booting:

```bash
cp -r <skill>/assets/repos/themeanizor work/themeanizor
cp -r <skill>/assets/repos/icolab work/icolab
python3 <skill>/sub-skills/uiux-app-runner-mcp/scripts/restore_icon_data.py work/themeanizor
python3 <skill>/sub-skills/uiux-app-runner-mcp/scripts/restore_icon_data.py work/icolab
```

The restore step exists because the skill stores one canonical gzipped
copy of the 36,769-icon dataset (see the note below); run it before any
dev server or build so the apps have their plain `set-*.json` files.

**themeanizor** (vanilla TS + Vite, zero runtime deps, port **5180**):

```bash
cd work/themeanizor
./themeanizor_oc_install        # npm install in frontend/ and mcp/ (Windows: .bat)
./themeanizor                   # vite dev server on http://localhost:5180
```

Manual: `cd frontend && npm install && npm run dev`. Typecheck
`npx tsc --noEmit`; production `npm run build` (note: the kit HTTP API
exists only under dev/preview, not static hosting). `main.ts` uses
top-level await; the build target is es2022, do not lower it.

**IcoLab** (TS + Vite, default Vite port 5173):

```bash
cd work/icolab
./icolab_oc_install             # npm install (Windows: .bat)
./icolab                        # npm run dev
```

`npm run build` produces a fully static `dist/` (the ~22MB icon corpus in
`public/data/` is copied in; sets lazy-load one at a time, initial JS is
about 40KB).

Note on the dataset: upstream, both repos carry the same 22MB dataset
(icolab at `public/data/`, themeanizor at `frontend/public/icons/` for its
icon browser). To fit the 30MB uncompressed skill-size limit, the skill
keeps one canonical copy at `assets/repos/icolab/public/data/` with the
set files gzipped, and themeanizor's duplicate removed (DATA_RESTORE.md
markers sit at both locations). `restore_icon_data.py` rebuilds either
working copy byte-identically; `icon_search.py` reads the gz directly and
needs no restore.

In this sandbox, `npm install --no-audit --no-fund` is faster, and pip
installs need `--break-system-packages`. Both repos hold a
zero-npm-vulnerabilities policy; keep `npm audit` at 0 if updating deps.

## The kit library (themeanizor)

`work/themeanizor/kits/` is a live library: one folder per kit containing
the seven kit files. The dev/preview server exposes it:

- `GET /api/kits` · list (folders containing theme.json)
- `GET /api/kits/:id/:file` · fetch one of the seven whitelisted filenames
- `POST /api/kits/:id` · body `{ files: [{ name, text }] }` (create/update)
- `DELETE /api/kits/:id`

Kit ids match `[a-z0-9][a-z0-9-_]{0,63}` (case-insensitive). The in-app
Kit library panel and the MCP server read/write the same folder, so
dropping a generated kit into `kits/` makes it appear everywhere.

## MCP servers

Load `references/mcp-tools.md` for the full tool tables and registration
snippets. Summary:

- **themeanizor-mcp-server** (Node, stdio, `mcp/server.mjs`): list kits,
  fetch a kit's spec or any kit file, save kits back. `KITS_DIR` env
  overrides the library path. `cd mcp && npm install` first. Sample wiring
  in the repo's `.mcp.json`.
- **icolab** (Python FastMCP, stdio, `mcp/server.py`): list sets and
  categories, ranked icon search, exact SVG fetch; reads the same
  `public/data/` files as the app. `cd mcp && ./icolab_mcp_install` makes a
  venv with `mcp[cli]`; `.venv/bin/python test_client.py` smoke-tests.

Note the equivalence: this pack's `icon_search.py` and `build_kit.mjs`
cover the same capabilities without booting anything; prefer them inside a
sandbox, and the MCP servers when a persistent agent workflow or the GUI
loop is wanted.

## Headless testing in this sandbox

Background processes die between separate bash calls, and naive `&` can
hang the tool. Load `references/sandbox-testing.md` before writing browser
tests against either app; it holds the proven server+test-in-one-call
pattern, the bundled puppeteer/chromium paths, the app test handles, and
the state-reset gotchas.

## Final response

Report what was booted (ports, PIDs or run pattern), MCP registration
performed and a tool-call smoke result, kit library operations done, and
any dependency or audit changes.
