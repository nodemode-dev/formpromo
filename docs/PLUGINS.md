# Plugins

FormPromo ships one plugin today, the FormVFX panel in `plugins/formvfx-panel`. This page is the contract between that panel and the engine, so a second panel (for FormCut, say) can be written against it.

## Finding the engine

The engine publishes `panel.json` in its data folder beside `engine.json` while it runs, and removes it when it stops:

```json
{"format": "formpromo-panel", "contract": 1, "url": "http://127.0.0.1:PORT", "token": "...", "pid": 1234, "version": "2.6.0"}
```

A panel reads it each time it connects. A 401 means the token is stale: read `panel.json` again. `FORMPROMO_PANEL=0` turns the socket off, and a panel cannot start the engine; it tells the person to open FormPromo.

## The socket

The panel socket is a second loopback server, separate from the engine's own port, guarded by `backend/app/panel.py`:

- Only GET, POST and OPTIONS, only a loopback host and client.
- `Origin` must be absent or `null` (a sandboxed iframe), and cross-site requests are refused.
- Every request carries the token in the `x-formpromo-panel` header.
- POST bodies are JSON with a content length, at most 64 KB.

| Route | Answer |
| --- | --- |
| `GET /panel/hello` | the app id, the engine's version, the contract number and the consent policy |
| `GET /panel/kits` | the kits, read only |
| `GET /panel/kits/{kit_id}` | one kit's detail |
| `GET /panel/templates` | the templates that list FormVFX among their hosts |
| `GET /panel/fit?kit=&cut=&track=` | for each FormVFX template, whether it resolves for this kit, cut and track, why not when it does not, its aspects, and the claims still under check |
| `POST /panel/program` | `{kit, template, cut, track?, aspect?, title?, mode}` with mode `new` or `place`; the reply is the FormVFX program, its notes and a summary |

## Consent

Reads pass the consent gate read only. A build asks the gate as `panel:formvfx-panel`, like an outside agent: with the policy at ask and no FormPromo window open it is refused with words that say to open FormPromo, and with the policy at blocked it is refused until the person allows outside agents in the Agents panel. Every build is noted in the activity feed as ok, refused or error.

## Packaging

`formpkg.json` is the manifest. FormVFX has two hosts. Its HTML panels (Window > Extensions) read `id`, `name`, `main`, `width` and `height`, and that is where this panel runs; the panel's README says how to install it. Extensions installed through FormPortal follow the Form Extension Contract and run in a frame whose policy allows no inline script and no connection, so a panel that talks to this socket cannot work there. The manifest therefore declares no `api`, and FormVFX refuses the package from FormPortal instead of opening a panel that does nothing. FormVFX loads HTML panels in a sandboxed iframe that refuses sub-resources, so `setup/build_packages.py` inlines the stylesheet and scripts into one `index.html` and writes a stored zip with fixed dates; `--check` builds twice and fails when the bytes differ. Permissions stay `document` and `files-read`.
