# Testing FormPromo

Three layers, each run where its code lives.

| Layer | Where | Runner | What it tests |
| --- | --- | --- | --- |
| Interface | `frontend/tests/unit` | vitest with happy-dom | The TypeScript logic under `frontend/src`: the engine client and store, prefs, interface logic, panels |
| Engine | `backend/tests` | pytest | The FastAPI engine in process: the request guard, consent, MCP, routes, kits, templates, the resolver, outputs, and the repository's own scripts |
| Window | `frontend/tests/window`, `pipeline/capture/tests` | pytest with Playwright and Chromium | The built window loaded throttled with no layout shift or refusals, and the capture redaction |

## Running

```bash
./formpromo test              # interface and engine
./formpromo test interface    # vitest only
./formpromo test engine       # pytest only
./formpromo test window        # the window smoke and capture redaction (needs a built window and Playwright)
```

By hand, inside each side:

```bash
cd frontend && npm test                              # every interface test
cd frontend && npx vitest run tests/unit/engine      # one folder
cd backend && python -m pip install -r requirements-test.txt
cd backend && python -m pytest                       # every engine test
cd backend && python -m pytest tests/test_f1_guard.py
cd backend && python -m pytest ../frontend/tests/window ../pipeline/capture/tests
```

CI runs the interface and engine layers in the `tests` job of `.github/workflows/checks.yml` on every push and pull request, and the window layer in its `window` job.

## Layout

- An interface test mirrors its source: `frontend/src/engine/client.ts` is tested in `frontend/tests/unit/engine/client.test.ts`. Tests import the code through the `@src` alias set in `frontend/vitest.config.ts`. Shared stand-ins go in `frontend/tests/unit/_support`.
- Engine tests live in `backend/tests`, in a folder per area when there are many. The `test_f*.py` files are the family layers (guard, consent, MCP, versions, boot, release profiles).
- Test modules have no `__init__.py`, so every test file name is unique across `backend/tests`, `frontend/tests/window` and `pipeline/capture/tests` (`test_window.py` and `test_redact.py` are taken); one pytest run collects all three.
- `backend/tests/conftest.py` gives every test:
  - `data_dir`: a fresh data folder. It sets `FORMPROMO_DATA_DIR` to it, `FORMPROMO_WORKSPACE` to a fresh workspace beside it (every root in `formpromo.config.json`, such as `kits`, `templates_user` and `film`, follows it) and `FORMPROMO_AGENT_DIR` to a fresh agent folder.
  - `window_headers`: what the window sends: the window key of this launch (`x-formpromo-window-key`, claimed with the test launch code), `x-formpromo-local: 1` and the engine's own Origin.
  - `client`: a client on `http://127.0.0.1:8350` that carries `window_headers`, with its own `data_dir`.
  - `anon_client`: the same client without them; the engine refuses it where it refuses anything but its window (a changing `/api/` request, the file browser, terminals, agent settings).
  - The clients do not run the engine's startup; a test that needs it uses `with client:`.
- The whole run gets a temporary home folder and a temporary data folder, and every other `FORMPROMO_` variable is cleared. The real home folder and the repository's `workspace` are never touched.

## What a test must do

- Assert behaviour a person or a caller can observe: results for inputs, refusals, edge cases, round trips, limits.
- Be able to fail. A test that cannot go red when the behaviour breaks is removed.
- Be hermetic: no network, no real sleeping, no real child programs, no dependence on order or on today's date, nothing written outside a temporary folder.
- Never hardcode the app version. `frontend/tests/unit/version.test.ts` is the one test that reads every version site and holds them equal.
- Follow the house rules: no emoji, no em dash, near-zero comments, test names as plain sentences.
- When a test finds a real fault, the fault is reported and fixed in the source; a test never blesses wrong behaviour.

## Not covered

- The desktop shell under `src-tauri` and the FormVFX panel under `plugins` have no tests yet.
- Code that needs real ffmpeg, a real render or a real browser outside the window layer.
- `tsc` checks `frontend/src` only; the test files are run, not type checked.
