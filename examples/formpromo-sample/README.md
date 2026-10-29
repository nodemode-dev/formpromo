# formpromo-sample

A kit about FormPromo itself, made only of assets this repository owns. It is the kit the gallery's posters are drawn from, the kit the template fit marks are checked against, and a worked example of a kit that every one of the 76 built-in templates builds from.

| Part | What it is | Licence |
| --- | --- | --- |
| `media/brand/` | `formpromo_glyph.svg` (a copy of `assets/formpromo_glyph.svg`) and `formpromo_icon.webp` (`assets/formpromo_icon_macos.png` at 512 px, the kit's logo) | the brand folder, GPL-3.0-only |
| `media/takes/t-*` | Eight takes: frames of the FormPromo window (kits, info and claims, templates, template editor, preview, outputs, agents, terminal) captured headless with Playwright at 1920 x 1080, with the clicks that were made as events. The last frame of a take is the one cards, walls and fans use as its still | captures of FormPromo, GPL-3.0-only |
| `media/stills/` | The intro picture (the Preview page, with `hints` for the camera and the canvas rectangle the cold open lands on), a backdrop (the template gallery), the two pictures `split-compare` sets side by side (the gallery without and with a kit picked), a platform still and three exports for the export fan | captures of FormPromo, GPL-3.0-only |
| `kit.json` | Product info (FormPromo, by nodemode.ai, https://formai.tools, GPL-3.0-only), sourced claims, copy, eight features, style (the rose accent `#ff4f7a` on the dark surfaces of `frontend/src/styles/tokens.css`), the timing bed and its markers, and targets | GPL-3.0-only |
| `make_beds.py` | Generates the bed audio, which is not in the tree | GPL-3.0-only |

## The music

No audio is in this repository. `kit.json` declares one track, `sample-bed` at 120 BPM (2 s bars), with a bed for each cut of the Launch film (`master` 139 s, `c67` 67 s, `c26` 26 s) and the markers that template pins to (`drop1`, `turn`, `launch`, `close`, plus `brk`, `outro` and `hit`). The three bed files are synthesised by `make_beds.py` from sines, a sine-swept kick, filtered noise for claps and hats, and a seeded random generator: original and deterministic, never sampled music. Its sections follow the markers, so the cold open is a pad, the first drop brings the groove, the break before `launch` thins to a riser, `launch` is the loudest part, and `hit` is one low hit with a tail.

The other 38 templates have no marker to pin to, so they build on the silent bed their own cuts describe; the kit has no bed for their cut ids.

The bed assets' paths start with `{audio}/`, which FormPromo reads as the `audio` root of `formpromo.config.json` (`FORMPROMO_AUDIO`, or `{workspace}/audio`). To generate them:

```bash
python3 examples/formpromo-sample/make_beds.py
```

It needs numpy, writes `formpromo-sample/formpromo-sample-master.wav`, `-c67.wav` and `-c26.wav` under the audio root, and prints where. It reads the seconds and markers from `kit.json`, so changing a marker there and running it again keeps the sound and the kit in step. The engine does this by itself: when it copies the kit into the kits root, or checks it, and a bed file is missing, it runs this file's `make` in the background (inside the engine, so the desktop app needs no Python), and `kit check` says the beds are being generated until they are written. Without the files the kit still builds, previews and posts, and a film renders silent.

The generator is seeded, so the bytes are the same every time; the sha256 values in `kit.json` are what it writes with numpy 2.5. Another numpy build or C library may round a sine differently, and then `kit check` notes that the generated beds differ from the recorded hashes; they play the same music.

## Using it

```bash
./formpromo kit check examples/formpromo-sample
./formpromo build --kit examples/formpromo-sample/kit.json --template launch-film --cut c26
./formpromo template posters --kit formpromo-sample --force
```

The name `formpromo-sample` resolves to a copy of this folder in the kits root, made the first time it is used, so the window's gallery, `Make posters` and `POST /api/templates/posters` work without copying anything, and edits made in the window go to that copy.

`kit.json` carries `sample_revision`. When the copy in the kits root has an older revision or none (a copy made by an earlier build), the engine moves it aside to `formpromo-sample.old-<YYYYMMDD-HHMMSS>` in the kits root, never deleting it, and copies this folder again; for two weeks `kit check` names where the earlier copy is. A copy with the current revision is left as it is, with the person's edits. Raise `sample_revision` whenever a change here must reach copies already made.

## Regenerating the pictures

The takes and stills are captures of the window made by driving the engine's own window with headless Chromium. They show FormPromo at v2.0.8 with its 76 templates and their posters, a configured install: FormCut and FormVFX running so the Outputs page lists them as Ready, one real FormCut export and one stills render done, and the agents set up. The window is a 1280 x 720 CSS px viewport at a device scale factor of 1.5, so every frame is a 1920 x 1080 JPEG (quality 87) and the app's 11 to 13 px text lands at 16 to 20 px in a 1080p film. Each take's `shot.json` has `size` [1280, 720], the coordinate space of its `x` and `y`, which are CSS px.

What is staged is only what a person would have done first: the kit is picked, Launch film is chosen with `Use`, its c26 or master cut is built with `Build` (the Preview page shows a playing film frame, not an empty player), the timing bed files from `make_beds.py` are in the audio root so Launch film builds without a marker error, and a three-frame still render has run on the Outputs page so it shows a finished row. The peers were started the way a person would: FormCut (`uvicorn app.main:app --port 8040`) and FormVFX (port 8250, `FORMVFX_AGENTS=allow`) so the engine finds them on their default ports, and one real FormCut export of the master cut written to the kit's builds folder (FormCut stops answering its health check while it exports, so the Outputs page reads "not found" for that minute; the takes are made after it, with the export already done). `formpromo agents install` ran with `HOME=/home/demo`, so the Agents page shows Claude Code with MCP set up and its skill installed and the MCP command `/home/demo/FormPromo/Agent/bin/formpromo mcp`. Codex and Cursor are not on the capture machine, so their rows are hidden with a style rule in the `t-agents` frames rather than shown as not installed. The workspace was `/home/demo/promo-style` so no scratch path shows on screen. The `t-outputs` take renders three stills, scrolls past the FormCut card with its Ready badge and a finished export row, and ends on that card above FormVFX, also Ready.

The kit is captured twice: once on the old media, assembled into the kit, then Kits, the editor and the Preview (and the intro) again, so their frames show the new pictures.

The three pictures in `media/stills/exports/` are made for drawing small in the export fan, so each is a tight crop of a screen that reads at a third of its size: the finished film frame (`Claims with sources.` with the claims screen, from the Preview player's own stage at device scale 3), the Outputs page with FormCut finished and FormVFX Ready, and the gallery with the fit switch on, both taken in a 960 x 540 CSS window at device scale 2 so the text is larger relative to the frame.

| Take | Ends on |
| --- | --- |
| `t-kits` | the asset table filtered to the eight takes, with thumbnails |
| `t-info` | the Claims tab: sourced claims with their kind, reference and Verified status |
| `t-gallery` | the Templates gallery with posters, "76 of 76 templates", after the fit switch was turned on and off again |
| `t-editor` | Launch film in the editor on the master cut, a scene selected, timeline and markers |
| `t-preview` | the built c26 cut sought to the Claims shot: the film's own frame in the player, shots and claims beside it |
| `t-outputs` | the FormCut card Ready with a finished export row, FormVFX Ready below it |
| `t-agents` | Policy (Ask) and Claude Code with MCP set up and its skill installed, the MCP command and the agent folder |
| `t-terminal` | the terminal dock after `formpromo kit check formpromo-sample` and `formpromo template list` |

`intro.jpg` is the Preview page on the Templates shot of c26 (its `canvas_rect` and the camera hint follow the player); `backdrop`, `compare-a`, `compare-b` and `platform` are the Templates gallery without a kit, with the kit picked (all 76), and the last frame of `t-gallery`. The export fan's gallery picture keeps the fit switch on and reads "75 of 76 templates".

To take them again: start an engine on a scratch workspace whose `kits/formpromo-sample` is this folder and whose audio root holds the beds, open the window with a launch token, walk the pages as above, save the screenshots in `media/takes/<id>/f/`, write each take's `shot.json` (`size`, `events` with `t`, `kind`, `x`, `y`, `label`, and `frames` with `file`, `t`, `dur`, `x`, `y`), and write each asset's `sha256`, `bytes`, width and height into `kit.json` again so the hashes follow. The gallery pictures show the posters that were in the tree at capture time. Keep the folder under 12 MB.
