<p align="center">
  <img src="brand/formpromo_icon_macos.png" width="160" height="160" alt="FormPromo app icon">
</p>

# form_promo_lab

![version](https://img.shields.io/badge/version-v1.0.0-f97316) ![license](https://img.shields.io/badge/license-GPL--3.0-3A7BFF)

The pipeline that made the formvis promo films (2:19, 67 s, 26 s, music-synced, 1080p and 4K), kept so the same method builds promos for any form* family app. Every shot is the real app, recorded frame by frame in headless Chromium; the edit is a deterministic HTML timeline rendered frame by frame; the music decides every cut.

Load the skill first: `skills/promo-lab-kit/SKILL.md`.

## Layout

| Path | What it is |
| --- | --- |
| `skills/promo-lab-kit/` | The skill: director plus six sub-skills, one per stage |
| `pipeline/capture/` | Playwright drivers that record the app: `lib.py` (stepped 4K capture, cursor, film clock), `shots/*.py` (one per take), `run_cc.py` + `pilot_*.py` (real Claude Code agent session), `start_servers.sh`, `record_all.sh` |
| `pipeline/audio/` | Track analysis (`analyze.py`, `grid.py`, `bars.py`), bed building and splicing (`beds.py`, `conform.py`), per-version EDLs |
| `pipeline/timeline/timeline.html` | The film: one page, `seekToFrame(f)`, every scene a pure function of the frame |
| `pipeline/render/` | `prep.py` (display frames, zoom-panel crops, edit plan), `intro.py` (intro plate and placeholder), `render.py` (frame stepper), `encode.py` / `encode4k.py`, `verify.py`, `sheet.py`, run scripts |
| `pipeline/previz/` | The approved previz pages and the version timeline builder |
| `plan/` | The three plan revisions (v3 is the shot-by-shot script), the doc-to-HTML converter |
| `data/` | `versions.js` (12 versions: shots, frames, music markers), `intro.js` (opener camera), the shot-timing CSV |
| `brand/` | FormPromo icon sources: `formpromo_icon_macos.png` (1024 master), `formpromo_glyph.svg` (vector) |
| `src-tauri/icons/` | App bundle icon set at the path Tauri reads: `32x32.png`, `64x64.png`, `128x128.png`, `128x128@2x.png`, `icon.png`, `icon.icns`, `icon.ico` |

## App icon

The icon set is staged for the desktop app build. When the Tauri shell lands, `src-tauri/tauri.conf.json` points at it:

```json
"bundle": {
  "icon": [
    "icons/32x32.png",
    "icons/128x128.png",
    "icons/128x128@2x.png",
    "icons/icon.icns",
    "icons/icon.ico"
  ]
}
```

To regenerate the set after editing the master: `npx tauri icon brand/formpromo_icon_macos.png` (writes to `src-tauri/icons/`).

## Quick start

```bash
pip install playwright pillow numpy --break-system-packages   # Chromium must exist; ffmpeg on PATH
python3 pipeline/render/build_versions.py      # shots + music markers -> data/versions.js
python3 pipeline/render/prep.py 1              # 1080p assets (2 = 4K)
python3 pipeline/render/intro.py 1 [image]     # placeholder plate, or the real intro image
python3 pipeline/render/render.py master__graphite-run --out out/master/frames
python3 pipeline/render/encode.py master__graphite-run
```

## Workspace paths

The scripts were written in one workspace and still read these roots. Point them at the new app's equivalents (one hand edit per site) or recreate the layout:

| Root | Holds |
| --- | --- |
| `/home/claude/src/` | the app repo, the asset pack, the music |
| `/home/claude/rec/[take]/` | recorded takes: `f/*.jpg`, `shot.json` |
| `/home/claude/audio/beds/` | per-version music beds, `.wav` + `.json` markers |
| `/home/claude/film/` | `assets/`, `data/`, `out/`, `archive/` for the render stage |
| `/home/claude/deliver/` | final films and plans |

## License

GPL-3.0 for the scripts. Footage, music and stock photos belong to their owners and are not in this repo.
