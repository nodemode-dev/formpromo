# formpromo-sample

A kit about FormPromo itself, made only of assets this repository owns. It is the kit the gallery's posters are drawn from, the kit the template fit marks are checked against, and a worked example of a kit that every one of the 39 built-in templates builds from.

| Part | What it is | Licence |
| --- | --- | --- |
| `media/brand/` | `formpromo_glyph.svg` (a copy of `brand/formpromo_glyph.svg`) and `formpromo_icon.webp` (`brand/formpromo_icon_macos.png` at 512 px, the kit's logo) | the brand folder, GPL-3.0-only |
| `media/takes/t-*` | Eight takes: frames of the FormPromo window (kits, info and claims, templates, template editor, preview, outputs, agents, terminal) captured headless with Playwright, with the clicks that were made as events. The last frame of a take is the one cards, walls and fans use as its still | captures of FormPromo, GPL-3.0-only |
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

It needs numpy, writes `formpromo-sample/formpromo-sample-master.wav`, `-c67.wav` and `-c26.wav` under the audio root, and prints where. It reads the seconds and markers from `kit.json`, so changing a marker there and running it again keeps the sound and the kit in step. Without the files the kit still builds, previews and posts: `./formpromo kit check` notes the missing bed files, and a film renders silent.

The bytes are the same on one machine every time. Across machines they depend on the numpy build's random generator and the C library's sine, so `kit check --deep` may report the beds as changed on another machine; run `make_beds.py` and, if it matters, ingest the new hashes.

## Using it

```bash
./formpromo kit check examples/formpromo-sample
./formpromo build --kit examples/formpromo-sample/kit.json --template launch-film --cut c26
./formpromo template posters --kit formpromo-sample --force
```

The name `formpromo-sample` resolves to this folder when no kit of that name is in the kits root, so the window's gallery, `Make posters` and `POST /api/templates/posters` work without copying anything. To edit your own copy, copy the folder into the kits root.

## Regenerating the pictures

The takes and stills are captures of the window made by driving the engine's own window with headless Chromium; nothing in them is staged. They show FormPromo at v1.11.0. After the window changes, take them again: start an engine on a scratch workspace whose `kits/formpromo-sample` is this folder, open the window with a launch token, walk the pages, save the screenshots as 1440 x 810 JPEGs in `media/takes/<id>/f/`, write each take's `shot.json` (`size`, `events` with `t`, `kind`, `x`, `y`, `label`, and `frames` with `file`, `t`, `dur`, `x`, `y`), and ingest the kit again so the hashes follow. Keep the folder under 6 MB.
