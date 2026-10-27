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

Verify after encoding with `pipeline/render/verify.py`: it cross-correlates the film's audio with the bed and must report 0 ms.
