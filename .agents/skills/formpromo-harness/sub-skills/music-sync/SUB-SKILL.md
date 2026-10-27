---
name: music-sync
description: Analyses tracks and builds per-cut music beds and markers so every cut lands on the beat.
---

# Music sync

Every cut sits on the music. Output: `audio/beds/[cut]__[track].wav` and `.json`, and `data/versions.js` via `pipeline/render/build_versions.py`.

## Steps

1. `pipeline/audio/analyze.py`, `grid.py`, `bars.py`: tempo, bar grid, loudness, section changes, near-silent breaks, biggest drop.
2. Markers per version: `drop1` (reveal lands), `brk` (silence, the consent click), `launch` (biggest drop, agent starts), `outro`, `hit`.
3. Short cuts (67 s, 26 s) are three pieces of the track joined on bar lines (into the first drop, break into the biggest drop, the ending), 40 ms crossfades, checked for matching harmony. `beds.py`, `conform.py`.
4. Master to -14 LUFS, peaks -1 dBFS.
5. Shot timings per version are bar multiples; `data/all_versions_shot_timings.csv` is the format.

## Beds for any template

A template's own cuts (b20, v15, l4 and so on) need beds of their own length. `./formpromo music cut KIT --track T --template ID` cuts one per cut from the track's master bed: a bar before `drop1`, whole bars of groove, a bar before `hit`, so the hit lands near the end; a cut too short for that starts just before the hit, so a sting lands on it. It needs the master bed's `drop1` and `hit` markers and adds each bed to the kit with the track's licence. Leave loop templates (hero-loop) on silence.

Verify after encoding with `pipeline/render/verify.py`: it cross-correlates the film's audio with the bed and must report 0 ms.
