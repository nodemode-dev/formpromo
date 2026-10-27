# HASHOUT_LOG: frontend

Context and reasoning for the window's frontend. Code carries no comments; the why lives here.

## 2026-10-27, WP-E: Outputs, Terminal, Agents, consent

- Outputs mounts four fixed rows once and patches them from the `outputs`, `jobs`, `selection`, `kit`, `template` and `builds` slices. A row's job is derived from the job registry (newest active job of its kinds, else newest), so a reload shows the last result without the engine's `last` field. Contact sheet jobs belong to the FormCut or FormVFX row by `params.output`. Export buttons use `aria-disabled` and a reason in the title, not `disabled`: a click on one that cannot run writes the reason in the row's message line. The message line is a fixed 36 px box (click to open it to 144 px) so a long verbatim error never moves the rows below.
- Detection polls `GET /api/outputs` every 5 s only while the page is shown and the tab is visible, plus on window focus; the store already refetches on `outputs` events. FormEncoder's presets are free text with a datalist of the three the engine knows (16:9, 9:16, 1:1): the window has no route that lists a running FormEncoder's presets. Options persist in `localStorage` key `formpromo.outputs`.
- The lightbox is `Dialogs.show` with the sheet decoded first and its size read into a const before the width attribute is set (reading `naturalWidth` after setting `width` returned 0 once and made a 34 px dialog).
- Terminal: `GET /api/terminal/status` carries no `agents` map, so the Claude Code, Codex and Cursor buttons read installed state from `GET /api/agent/workspace` (`clients.*.installed`, `claude.installed`). A not-installed button stays clickable and toasts the reason. The Claude button uses `POST /api/agent/claude/open`, with the "I am looking at kit X, template Y" prompt only on the Preview and Editor pages. Sessions owned by an agent (`terminal_open`) are listed and attached too; an `activity` event for `terminal_open` refreshes the list while the dock is open.
- `TerminalView.fit` now ignores a stage smaller than 80 by 60 px: when the dock closes its height goes to 0 and fitting then would shrink the pty to the minimum rows. Ctrl or Cmd+J is handed back to the window so xterm does not swallow the dock shortcut. `revive(id)` clears the exited flag after a restart.
- Consent: Decline is focused first (Enter must not grant). Buttons answer `{id, allow, remember}` as the plan says: Allow once is `{true, false}`, Allow this agent for the session is `{true, true}`. The engine reads these differently from the labels: `consent.gate` adds the client to the session set on any allow of an ordinary action, so Allow once already holds for the session, and `remember: true` writes the client to `agents.json` (it survives restarts and shows under Remembered). Always-asks actions (`terminal_open`, template replace) are really once. The engine, not this package, would have to give `remember` three values to make the labels true.
- Not done: FormVFX export (no FormVFX in this sandbox), FormEncoder encode run. Store actions that live in the panels and could move to the shared layer: terminal open, close and restart, `claude/status`.

## 2026-10-27, WP-B: shell, engine layer, design system

### What this package is

The vanilla TypeScript and Vite shell of the FormPromo window: static page chrome in `index.html`, the engine layer in `src/engine/` (no DOM), widgets and the shell controller in `src/ui/`, tokens and base styles in `src/styles/`, and one stub module per panel in `src/panels/` so the other work packages replace a file and nothing else. The model is formvfx's frontend; the identity is FormPromo's own (rose accent #ff4f7a, decision D8).

### Decisions made while building

- Icons in the static shell come from one source. `index.html` carries `<i data-icon="name" data-size="n"></i>` placeholders and a Vite plugin (`staticShell` in `vite.config.ts`) replaces them with the same SVG strings `src/ui/icons.ts` returns. So frame one has real icons with no JS, and there is no second copy of any path to drift.
- Font preloads are injected by a second plugin (`fontPreload`) only in the build, where the hashed file names are known. In dev the preload tags are left out: the dev server serves the font through a different URL than a preload could guess, and Chromium warns about an unused preload. Fonts are `font-display: block`, and `#app` stays `visibility: hidden` until the four faces are loaded or 800 ms have passed, so text never swaps and nothing paints in a fallback face.
- First paint: the boot script in `<head>` reads `formpromo.ui` from localStorage and sets `data-page` and `--dock-h` on `<html>` before any stylesheet applies. The active page, its rail highlight and the dock height are pure CSS selectors on those attributes (`html[data-page="x"] #page-x`). The page is the right one on the first painted frame and layout shift is 0 across reloads.
- Every box that fills later has a reserved size: kit switcher 240 px, template chip name 168 px, selects 112 px, job and check pills `min-width` text, the strip is always 22 px, empty states have a `min-height`. The aspect buttons and selects are present from the start and are disabled, not hidden, when a template does not offer them.
- Selects are patched with `patchList` keyed on option value (`syncOptions` in `dom.ts`). The static placeholder options carry `data-key="__empty"` so the keyed patch recognises them instead of leaving a stray option.
- Panels receive the page `<section>` itself (`#page-<id>`), not only its body, so a panel may add actions to the header. The static head and the empty `[data-slot=body]` are already there; a stub fills the slot once.
- One z scale in `tokens.css`. The overlay root sits at `--z-menu` and holds menus, dialogs and the consent dialog; inside it `.menu` uses `--z-popover` and `.scrim` uses `--z-modal`. Toasts are outside the overlay root at `--z-toast`.

### Where this differs from the plan

- The window socket is `/api/agent/agents/stream`, not `/api/agent/stream`. The router in `backend/app/agent/agents_router.py` has prefix `/api/agent` and the route `/agents/stream`. The path is one constant, `STREAM_PATH` in `engine/client.ts`. If WP-A adds an alias, change that line only.
- A browser reports a websocket closed before accept (the engine's 4403) as a plain failed handshake, never as code 4403. So "no session" is detected after two failed connects by asking `/api/boot` whether `window` is false; the close-code branch stays for completeness.
- `/api/boot` is WP-A's. Until it exists `main.ts` falls back to building the same object from `/api/kits`, `/api/templates` and `/api/agent/agents` on a 404, with `window` assumed true, so the shell can be verified against the engine as it is today. Remove the fallback when boot lands.
- `player.ts`, `consent.ts` and `terminal-view.ts` are in this package (the task brief lists them), though the plan's section 8 gave them to D and E. They have no panel wiring: D and E call them. `ui/stub.ts` and `ui/tauri.ts` are small additions (the stub factory; the dialog and clipboard bridge).
- `ctx.tauri.reveal(path)` copies the path to the clipboard: no Tauri command to reveal a file exists yet and none is invented here. WP-F can replace the function body.
- The preview request sends no `track` when the Track select says Silent, because an empty track and a missing one are the same to the engine today. If WP-A wants an explicit silent marker, the one place to change is `Store.buildPreview`.
- `tsconfig.json` also sets `noUnusedParameters`. `vite.config.ts` imports `./src/ui/icons.ts` with its extension so Vite's native config loader accepts it.

### The player

`ui/player.ts` drives the film renderer in a same-origin iframe. Two iframes are stacked; a new stage loads into the hidden one, waits for its `filmReady` promise, seeks to the kept frame, and only then becomes the visible one, so the old picture stays until the new can paint. Each iframe is given the film's own pixel size and scaled by a `ResizeObserver` on the stage, so the renderer never reflows. Seeks are latest-wins: the clock sets the wanted frame, a single pump awaits `seekToFrame` and then looks again, so under CPU throttling frames are skipped and time stays right. When a bed exists `audio.currentTime` is the clock; otherwise `performance.now`.

### Dependencies

Exact pins as formvfx pins them (see `package.json`); licences read from the installed packages and added to `LICENSES.md` (OFL-1.1 fonts, MIT xterm, MIT or Apache-2.0 Tauri, Apache-2.0 TypeScript, MIT Vite). `@xterm/*` is imported dynamically, only from `terminal-view.ts`, so it is its own chunk once a panel uses it.

### Verified

`npx tsc --noEmit`, `npm run build`, and in headless Chromium against `npm run dev` on 5350 with an engine on 8350: layout shift 0 from navigation through eight page switches, the dock toggle and a reload; page and dock restored before the first animation frame after reload; no console error except the 404s of routes WP-A has not written yet.
