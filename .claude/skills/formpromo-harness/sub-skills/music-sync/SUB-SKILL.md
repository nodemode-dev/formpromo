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

A template's own cuts (b20, v15, l4 and so on) need beds of their own length. `./formpromo music cut KIT --track T --template ID` cuts one per cut from the track's master bed: a bar before `drop1`, whole bars of groove, a bar before `hit`, so the hit lands near the end; a cut too short for that starts just before the hit, so a sting lands on it. When the track would run out, the bed starts earlier by whole bars; a cut the track cannot fill even so gets no bed, and the message gives the longest one it can fill. It needs the master bed's `drop1` and `hit` markers and adds each bed to the kit with the track's licence. Leave loop templates (hero-loop) on silence.

Verify after encoding with `pipeline/render/verify.py`: it cross-correlates the film's audio with the bed and must report 0 ms.

## A track that is not a cleared formvis track

`music cut` needs a master bed with `drop1` and `hit` markers and a steady tempo. Any other track, a generated one included, goes through `./formpromo music fit TRACK --seconds N [--drop-at S]`:

- Beats come from the audio (kick-weighted onsets, a beat tracker that follows tempo drift), and bars from the beat with the strongest low end, phased again after every break, so a drifting or live-played track still cuts on its own bar lines.
- The drop is the bar with the largest rise in loudness (`--drop S` names it when the ear disagrees). Near-silent bars before it are taken out, with the bar just before the drop kept as the lead-in, whether or not the track has a near-silent break.
- The intro is trimmed by whole bars, or padded, so the drop lands on `--drop-at`; the body after the drop is cut on a bar line to fit; the last two bars and the ring are the ending. What is left over, up to `--max-stretch` (3 percent), is taken up by a pitch-preserving stretch. 40 ms equal-power joins, -14 LUFS, 48 kHz.
- It writes the bed and a `.json` beside it: `drop1` and `hit` markers, the bar lines in the bed's time, the joins, the stretch and the source tempo range. Use `--dry-run` to read the plan first. When no whole-bar plan fits, or the track runs out, the report says so in words; then move the drop, change the length, or choose another track. Listen to every join before the bed goes under picture.

## When no cleared track exists

The formvis films had four cleared tracks; a new film usually has none. In order of preference:

1. The owner's own or commissioned music, or a library track whose licence names the channels; add it with its true `licence_class` and `not_for`.
2. A generated track from a provider whose terms grant use in advertising, with those terms recorded as the licence. Ask the generator for a fixed tempo, a clear drop and an ending, and fit it with `music fit`. Generated tracks often carry long near-silent stretches before the drop; `fit` takes them out.
3. A bed synthesised for the film (the aiReceptionist promo built its 120 BPM bed in code); it is the owner's by construction, and it can be written to the plan's bar map.
4. No music: voice-over and room tone only. Time the cuts to the words; `beats` and the music offset gate do not apply.

Never put an uncleared commercial track under a film that will be shown, a draft included, and never tell the person a track is cleared when `kit_check` says it is unconfirmed.

## Licence of the music

A track is the first thing to check for rights. Record its true licence and class when you add it (`licence_class`, and `not_for` for channels its terms exclude), and name the channels on the kit's targets. `kit_check` says plainly when a music licence is unconfirmed; tell the person, and do not publish on an unconfirmed track. Beds cut from a track inherit its class. The credits text lists the track.

## Hard lessons

- Keep every cut on the music's markers; that sync is what people notice first.
- An automatic grid can be half a beat off: confirm the first bars against the kick before cutting.
- No clicks, ticks or whooshes in any mix; hits and booms on seams are fine.
- Leave loop templates on silence.
