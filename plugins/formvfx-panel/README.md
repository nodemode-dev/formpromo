# FormVFX panel

An HTML panel for FormVFX (Window > Extensions). Choose a kit, a template, a cut, an aspect and a music track inside FormVFX; the panel asks the running FormPromo engine for a program and plays it into the open project as one undo step. It can build a new composition or place the promo into the composition that is open.

## Use

1. Open FormPromo. The panel cannot start the engine.
2. Build the package: `python3 setup/build_packages.py` (writes `builds/packages/formpromo-formvfx-panel.formpkg`).
3. Install it as an HTML panel of FormVFX. The `.formpkg` is a zip: unpack it into `Extensions/formpromo-formvfx-panel` in FormVFX's data folder (`.formvfx` in your home folder, or the folder `FORMVFX_DATA` names). With FormVFX running, its command `extensions.install` with the file's `path` does the same.
4. In FormVFX choose Window > Extensions > FormPromo. The chip reads Connected when it has found the engine.

Do not install it through FormPortal. FormVFX 0.54 and newer opens extensions from FormPortal in a frame that may not connect to another program, so the panel could not reach FormPromo there, and FormVFX lists it as refused.

If the engine is not at the default data folder, open Custom data folder on the not-running card and type the folder that holds `panel.json`.

## Policy

Permissions stay `document` and `files-read`. Builds ask FormPromo's consent gate as `panel:formvfx-panel`: with the policy at ask and no FormPromo window open, the panel says to open FormPromo; with the policy at blocked it says to allow outside agents in the Agents panel. Reads of kits and templates are gated the same way, read only.

## Source

Vanilla HTML, CSS and classic scripts under `src/`. FormVFX loads panels in a sandboxed iframe that refuses sub-resources, so the builder inlines the stylesheet and scripts into one `index.html`. `formpkg.json` is the manifest; FormVFX's HTML panel host reads its `id`, `name`, `main`, `width` and `height`.
