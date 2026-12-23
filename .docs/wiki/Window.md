# Window

The window is FormPromo's interface: vanilla TypeScript built by Vite into `frontend/dist` and served by the engine at its root address. The same build runs in a browser, in the Tauri desktop shell and in the Android WebView. It holds no promo logic of its own; it shows engine state and sends actions to the engine.

## Layout

| Path | What lives there |
|---|---|
| `frontend/src/main.ts`, `frontend/src/app/app.ts`, `frontend/src/app/ctx.ts` | Start-up and the context every panel receives |
| `frontend/src/engine/` | No DOM: `client.ts` (requests), `store.ts` (kit, template, cut, aspect, track and boot state), `prefs.ts` (`formpromo.prefs`), `jobs.ts`, `events.ts`, `providers.ts`, `signed-url.ts`, `window-key.ts`, `catalog.ts` |
| `frontend/src/ui/shell.ts` | The shell: the rail of pages, the top bar, every command and the File, Edit, View, Window and Help menus |
| `frontend/src/ui/commands.ts`, `keys.ts`, `palette.ts` | The command registry, key handling and the Command Palette |
| `frontend/src/ui/menu.ts`, `native-menu.ts`, `titlebar.ts` | The drawn menu bar, the macOS native menus and the drawn titlebar on Linux and Windows |
| `frontend/src/ui/home.ts`, `home-files.ts` | Home |
| `frontend/src/ui/preferences.ts`, `providers-prefs.ts` | Preferences and its Providers section |
| `frontend/src/ui/assistant.ts` | The Assistant tab |
| `frontend/src/ui/player.ts`, `tview.ts` | The film player and the template preview |
| `frontend/src/ui/android.ts`, `termux.ts`, `device-film.ts` | Android form factor, the Termux tab and the on-device film render request |
| `frontend/src/ui/themes.ts`, `ui-scale.ts`, `i18n.ts` | Themes, interface size and the language scaffold |
| `frontend/src/ui/browser-menu.ts` | Keeps the browser's right-click menu to text fields and the terminal |
| `frontend/src/panels/` | One module per page: `kits.ts`, `style.ts`, `info.ts`, `templates.ts`, `editor.ts`, `preview.ts`, `outputs.ts`, `agents.ts` |
| `frontend/src/dock/` | The family's shared terminal dock (`CONTRACT.md`, `MANIFEST.json`), wired through `frontend/src/dock-adapter.ts` |
| `frontend/src/styles/` | One sheet per area; colours only from `tokens.css` |
| `frontend/tests/unit`, `frontend/tests/window` | vitest unit tests and the Playwright window smoke |

## How it works

`shell.ts` registers every command with an id, a label, optional keys and enabled or checked state. The drawn menu bar, the macOS native menus, the Command Palette and the Assistant all read that one list, so a command added there appears everywhere. Pages are switched with `go-<page>` commands (Alt+1 to Alt+8). The store holds the current kit and template; panels subscribe to it and patch their own DOM in place.

The theme, the interface size and, on Android, the form factor are applied before the first paint, so the window never flashes another layout.

## The contract

1. A new action is a command in `shell.ts` (or registered by its panel), never a bare button handler, so menus, palette, shortcuts and the Assistant see it.
2. No flash, no layout shift: panels keep their size while they load, and the window smoke checks this at 4x CPU slowdown.
3. Icons are inline `currentColor` SVG from `frontend/src/ui/icons.ts`; colours come from tokens. No icon library.
4. Labels are plain English strings; `i18n.ts` translates by exact match, so changing a label changes its key.
5. The window never builds a secret into an address; use `signed-url.ts`.

## Gotchas

- A key bound by a command does not fire while typing in a field unless the command sets `inFields`.
- The Help and About items read "formpromo Help" and "About formpromo" in lower case in `shell.ts`, unlike the rest of the window.
- The Window menu's Fullscreen item exists only in the macOS native menu; the drawn menus skip ids they do not know.

## Related

[[Architecture]] · [[Engine]] · [[Desktop]] · [[User-Manual]]
