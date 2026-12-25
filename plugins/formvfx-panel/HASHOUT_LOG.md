# HASHOUT_LOG · formvfx-panel · formpromo

Context for the panel, kept here instead of in code comments. Newest first.

## v2.17.1 · which of FormVFX's two hosts the panel is for

- FormVFX 0.54 added a second host, for extensions installed through FormPortal (Form Extension Contract, API 1), and refuses a package with no `api` there. Adding `api`, `entry.ui` and a contributed panel makes it Ready, and the panel is then dead: that host serves pages with `script-src 'self'` and `connect-src 'none'`, answers none of the `csi-eval` messages, and has no `net.fetch`. Even with its scripts in files, the panel could not reach the engine's socket.
- So the manifest stays without `api`, and the instructions name the HTML panel host. Running under API 1 needs FormVFX to let an extension reach a loopback engine and to let it import media, which `app.run` refuses for `file.` commands; then the panel can move to `host.hello` and `document.apply`.
- Checked with FormVFX 0.83.2's own package check, page headers and host shim in a stand-in window: Connected in the HTML panel host, still "Looking for FormPromo" with every script blocked under API 1. Not run inside FormVFX itself.

## v1.12.0 · the first panel

- Bridge. FormVFX 0.52.3 runs a panel in `<iframe sandbox="allow-scripts allow-forms allow-modals">` with an opaque origin. The only way out is `evalScript` over postMessage (`{fvx:'csi-eval', id, script}` answered by `{fvx:'csi-result', id, result}`); scripts call `app.executeCommand`. `host.js` uses the host's own CSInterface when present and otherwise speaks that protocol itself.
- One page. Sub-resource loads from the sandboxed frame (script and stylesheet files, the host's shim) come back 403 from FormVFX's cross-site guard, so `setup/build_packages.py` inlines the local stylesheet and scripts into `index.html` and drops them from the zip. The one console error that remains is FormVFX's own shim request and cannot be avoided from the package.
- Programs. The engine returns `formpromo-formvfx-program` v1: ordered steps of `{cmd, params, as}`; values are `{"$":"v3.items.0"}`, `{"$add":[a,b]}`, `{"$round":[a,n]}`. `runner.js` turns it into ES5 script text. Three FormVFX facts shaped it: script ids must be strings (a path ending in comp, layer or activeComp, or `.items.N`, is stringified); `beginUndoGroup` does not make one undo step, so every step carries one unique `merge` param; `layer.addItem` takes no `comp` param.
- Failure. A failed step returns `{ok:false, done, of, cmd, error}`; the panel names the step and offers Undo the partial build, which undoes the merged steps. Checked with a kit whose backdrop is corrupt: the project holds the partial import, Undo empties it.
- Zero layout shift. Measured sum 0 across connect, kit and template choice, fit arrival, build, restart, and every error state. What it took: a fixed width status chip, a flexible right-aligned note in label rows, a start-aligned overlay card, fixed-height regions, and no sorting of the template list by fit (badges and a filter chip instead, so rows never move when a fit arrives).
- Socket. `backend/app/panel.py` serves a second uvicorn server on 127.0.0.1 port 0 inside the main event loop and publishes `panel.json` (0600, atomic, withdrawn only by the pid that wrote it). Token header `x-formpromo-panel`; Origin must be absent or `null`; preflight is answered before the token check; bodies over 64 KB are refused. `local_guard.py` is untouched.
- Not done on purpose: the panel cannot start the engine (the sandbox has no process access); permissions are not widened.
