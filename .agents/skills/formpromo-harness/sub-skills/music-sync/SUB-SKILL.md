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

## Licence of the music

A track is the first thing to check for rights. Record its true licence and class when you add it (`licence_class`, and `not_for` for channels its terms exclude), and name the channels on the kit's targets. `kit_check` says plainly when a music licence is unconfirmed; tell the person, and do not publish on an unconfirmed track. Beds cut from a track inherit its class. The credits text lists the track.

## Hard lessons

- Keep every cut on the music's markers; that sync is what people notice first.
- An automatic grid can be half a beat off: confirm the first bars against the kick before cutting.
- No clicks, ticks or whooshes in any mix; hits and booms on seams are fine.
- Leave loop templates on silence.
