# HASHOUT_LOG: frontend

Context and reasoning for the window's frontend. Code carries no comments; the why lives here.

## 2026-10-27, FormEncoder presets and the throttled run

- The Outputs preset fields keep their free text and their datalist; the datalist is now filled from `GET /api/outputs/formencoder/presets` whenever the FormEncoder row reports it is running (and refilled when its address changes or it stops, which puts back the three defaults). Options are keyed by preset id with `patchList`, and the three static options carry the same `data-key`, so the live list replaces them instead of adding to them (the first version showed 96 options, not 93). A datalist is not in the layout, so nothing moves; the field's `title` names the chosen preset. When FormEncoder is not running nothing is fetched and the three defaults stay.
- The 4x CPU and 562.5 kbps, 150 ms run (window, pick the kit, Use Logo sting, Preview builds and plays, Outputs) found one shift of 0.0000378 on `.kt-check-sum`, the right-aligned Check summary changing width when its text went from empty to "N errors, N notes". It has a fixed width now. Rerun: sum 0, no console errors or warnings.

## 2026-10-27, the Phase 7 exit run

The exit criterion was run end to end on main under 4x CPU throttle (scratch kit, window opened by `./formpromo`, FormCut and FormVFX both written, a user template saved from a build and built again). It found the Preview page shifting 0.034 when a new result arrived. Fixed:

- The player's size is pure CSS now: `.pv-stage` is a size container and `.pv-player` sets `--pl-maxh` from `100cqh`. The ResizeObserver it replaced measured 0 while the page was hidden, so the stage first painted at 160 px and grew to 538 px after the first show (masked only by the click's 500 ms input window).
- The side cards have fixed heights: shots and claims 180 px, checks, notes and credits 96 px, and the build error a reserved 64 px box (`visibility` instead of `display`, which needs `!important` against the base `[hidden]` rule).
- Shot and claim rows are keyed by a result generation as well as their id, so a new result makes new rows rather than moving old ones inside the scroll box (a moved node counts as a shift even there).
- Builds refresh when any job finishes, so "Files written" lists a new export without a reload.
- Fit: the template listing's `needs` now carries the claim ids and copy keys that a template's non-optional steps bind without a fallback (derived in `engine/templates.py`), and the gallery checks them; a missing one reads `claim spotlight` or `copy meet`. Before, Feature spotlight was marked as fitting a kit with any claim and then failed to build.

Measured after the fixes: four Use-and-build cycles (End card, Logo sting, Feature spotlight, Social teaser) under 4x throttle, layout shift 0 outside input windows, no console errors.

## 2026-10-27, WP-C: Kits, Style, Info and claims panels

### What this package is

`panels/kits.ts`, `style.ts` and `info.ts` with `styles/p-kits.css`, `p-style.css` and `p-info.css`. Each panel mounts once into its page section, builds its whole skeleton in one template, and afterwards only patches (`patchList` keyed lists, `setText`, `setValue`, `setClass`). Nothing outside these six files changed; helpers the shared layer lacks live inside the panel files and are listed at the end.

### How a half-typed field survives a socket update

A write goes `store.patchSection` (commits the section locally at once, PATCHes 500 to 600 ms later), so the store always holds what the person typed, and a `kit` event from another window only changes what differs. `setValue` skips the element that has focus, so a field being typed in keeps its text while its neighbours update. A value that fails validation is never sent and never reaches the store: the field turns red with a message in a reserved 16 px line and reverts to the saved value on blur. Claims are the one place with drafts that outlive a blur: a new claim row is a draft until it has a sentence and a source, then it is saved in place and the row keeps its DOM node (the draft uid is remembered against the claim id, so the key does not change and focus is not lost). A saved claim whose source is emptied is refused inline and reverts when focus leaves the row.

### Decisions and deviations

- No layout can move when data arrives. The library, the music and targets tables and the claims, copy and features lists are fixed-height scroll boxes; rows are fixed height (62 px asset rows, 136 px claim rows, 68 px copy rows, 424 px feature cards) and the id cell's error text is clipped inside a fixed 54 px box. Empty messages are absolutely placed over the box, not rows.
- The incoming list is an overlay under the drop zone (above the library, `--z-drawer`), not an inline block, so a drop never pushes the library down. It scrolls after six rows. A finished upload leaves it as soon as the kit has been refetched; a duplicate or an error stays until dismissed.
- Uploads are one XHR per file, in order, not one request for the batch: a bad file then fails alone with its own message, progress is per file, and a duplicate is reported per file. A dropped folder (a path with a slash) is refused with "A folder comes in through Add from disk": the upload route takes files only, so take folders need `POST assets/paths` (Tauri) for now.
- The new-kit row slot is 64 px high (plan: 56) because name, id, product and the button need two input rows; it plus a 16 px error line is always reserved, so opening it moves nothing.
- Removing an asset that something uses is refused in the panel before any request, from the same rule as `kits.asset_uses` (logo, feature takes, tracks and beds). A 409 still shows its `used_by` in the same cell. This also keeps the console free of an expected 409.
- Asset edits call `client.patch` directly and then `store.refreshKit`, not `store.editAsset`: that action also emits a store `error`, which `main.ts` turns into a toast, and a row-level message is the spec. Section saves (`patchSection`) do toast on a server refusal as well as show the message under the form.
- Thumbnails are requested only for kinds that have one (image, video, logo, take, still-set) and only when the check does not say the file is missing, and only after the kit and its check have both been committed (the panel re-renders in a microtask after a `kit` event before it assigns any `src`). Otherwise switching to a kit with missing files would log a 404 per asset.
- Status of a row (ok, missing file, not ingested) is read from the check notes (`asset <id>: ... is not in the kit's folder`, `... not ingested yet`), since the kit JSON carries no such flag.
- `syncOptions` in `ui/dom.ts` mishandles an option whose value is the empty string when the option is new: the option's text becomes its value and the select shows blank. The three selects with a "No ..." entry (track, claim, logo) use a local `fillSelect` that sets the `value` attribute explicitly.
- The detail drawer is a real grid column (0 or 328 px) as the plan says; opening it follows a click, so it is not counted as layout shift. The hints box is editable JSON, saved on blur when valid.
- Palette hex: the widget accepts `#rgb` but the schema wants `#rrggbb`, so a short colour is expanded before it is sent. A colour name must match `^[a-z][a-z0-9-]{0,31}$`. The palette is a fixed 252 px scroll box; the required void, text and accent rows are always present and cannot be removed.
- Motion and safe area sliders show the schema's example values (1.4 and 7 frames, 0) with a "not set" note when the kit has none, and write only when moved. Fonts from the kit are registered through `FontFace` only when the asset is a single `.woff`, `.woff2`, `.ttf` or `.otf` file; the example kit's fonts are folders, which the file route cannot serve.
- Feature ids, claim ids and copy keys are fixed once saved: renaming would need reference rewriting that only `edit_asset` does. Feature `drop` and `grow` are not edited (kept as they are); bars, order, ideal and min are.
- Not used from the plan's list: K9 (builds) has no place in these three panels.

### For the shared layer later

- `ui/dom.ts` `syncOptions` and the empty-value bug above.
- A `patchSection`-style action for list items with a "valid items only" rule, and an `editAsset` that does not emit `error` when its caller shows the failure.
- The thumbnail/status helpers (`statuses`, `usedBy`, thumb and file URLs) are in `kits.ts` and a smaller copy in `info.ts`; they belong in `engine/` next to the kit types.
- The committed-input pattern (`apply` and `bind` in `info.ts`) and the claim-draft rule would serve any panel with validated fields.
- `store.refreshKit` commits the kit and then the check in two steps, so every panel sees one render with a stale check; committing both before emitting would remove the microtask workaround.

### Verified

Headless Chromium against an engine on a free port with a scratch kit folder: created a kit, uploaded three images and a video with a licence (hashes, thumbnails, video poster), a duplicate was reported and not added, role edit written to `kit.json`, an unused asset removed, a used one refused, style edits written, a claim without a source refused inline then saved with one, a `check` claim showed its warning and moved the top-bar check badge, a second page on the same kit followed the first live and the first page's half-typed field was kept. Layout shift sum 0 and no console errors across the run (the one deliberate unknown-file-type upload logs the engine's 400, which is the row-level error the plan asks for).

## 2026-10-27, WP-D: templates gallery, template editor, preview, player

### What was built

`panels/templates.ts`, `editor.ts`, `preview.ts`, `ui/player.ts` (finished) and the three `p-*.css` files plus `player.css`. Each panel mounts once into its page's `[data-slot=body]` and patches in place with `patchList`.

### Decisions

- Gallery cards are 280 by 326 px whatever the data: a 158 px poster box, a body of fixed lines (name, cuts, aspects and hosts, fit line) and a 44 px action row. The CSS storyboard (one block per scene type, coloured by a hash of the type, up to six) sits in a frame with the template's first aspect ratio, and the poster `img` is stacked over the same frame at opacity 0, fading in on load. The `img` only gets a `src` when the listing says `poster: true`, so a missing poster never makes a failed request. Filters toggle `hidden` on the existing 39 nodes, so a filter never rebuilds a card or reloads a poster. Fit is computed client-side from `needs` against the active kit (roles, markers of any bed, lists); unfit cards are dimmed and the Fit switch hides them.
- Poster job: `POST /api/templates/posters` with the active kit (the sample kit does not exist yet). The button keeps its box (`visibility`, fixed width) so its text and its appearance never move the toolbar.
- The editor edits `store.state.templateDraft` through `store.setDraft`; every field has a refresher that `setValue`s from the draft (skipped while the field has focus). Nothing in the inspector is rebuilt: the four panes exist from the start and are shown by tab; slot rows are keyed by slot name. The catalogue gives the slot list of a type; slots a scene already binds stay listed even if the catalogue does not know them.
- Timeline lanes come from the draft's own steps, so the lane list is complete before the dry build answers. `POST /api/builds {dry:true, document}` only fills the bars. The dry result has no scene id per shot, so shots are assigned to steps in order: a plain step takes the next shot when its id equals the scene id (else it was dropped, an optional step whose role the kit lacks), an `each` step takes shots of its scenes' types until a later plain step's scene id appears. Dragging a lane's end changes `timing.bars` (per item for an `each` step, using the bed's bar length) or the `fill` weight in proportion; `fit` lanes refuse, because their time comes from the kit's items.
- Everything positioned in the timeline (bars, ticks, pins, bar lines, handle, playhead) uses `transform: translateX(px)` with pixel values computed from the track width, never `left` in percent: a data-driven move of `left` counts as layout shift, a transform does not. The measured sum is 0 through edits, drags and playback.
- The editor's preview posts the draft (`/api/preview` with `document`) and waits for the job itself, rather than using `store.buildPreview`, so it never overwrites the Preview page's slice. Both the dry build and the preview are skipped, and not sent, while `validateDraft` reports errors, so an invalid intermediate edit never costs a 400 in the console. If the chosen track has no bed for the cut the request goes without a track (a silent bed), because the engine refuses a named track with no bed for the cut.
- Click-to-focus: validation errors look like `scenes/<id>/slots/<slot>: ...` or `cuts/<id>/sequence/<i>/...`. Every editable field carries a `data-path` in the same shape; the longest prefix match is selected, its tab and cut are opened, and it is focused and flashed.
- Save as: duplicates the saved template under the new id, then for a user template puts the edited draft over the copy and saves it, so the original keeps its saved state.
- Player: markers in the preview result are frames (the kit lists seconds, the document stores frames), not seconds as the first draft assumed. `.pl` redeclared `--pl-ar`, which shadowed the value set on the host; fixed in `player.css`. `setAspect` lets a panel set the box ratio from the selection before the result arrives, so changing aspect never moves the stage afterwards. On pause with a bed, the shown frame is moved to the audio's frame, so stops agree with what is heard (0 frames apart at a stop, at 1x and at 4x CPU throttle).
- `syncOptions` in `ui/dom.ts` makes an option whose value is an empty string lose its value (a new `option` has no value attribute, so `opt.value` reads its text after `setText`). The editor and preview use a local copy that builds options with `new Option(label, value)`. The shared helper should be fixed the same way (not my file).

### Verified

Engine on a free port from this worktree with a scratch copy of the formvis-launch kit; headless Chromium. Gallery: 39 built-in cards with storyboards (42 with user templates), filters narrow in place. Use then Preview builds c26 on Graphite Run and plays with the bed; under 4x CPU throttle 100 seeks served 176 frames, audio stayed on time and the stop was 0 frames apart. Duplicate a built-in, change a binding and a timing, validate (error path shown and focused), save, export, delete, import back (dry run dialog), build again. Layout shift 0 and no console errors across all of it.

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
