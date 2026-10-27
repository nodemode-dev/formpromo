---
name: promo-lab-kit
description: Builds music-synced product promo films for form* family apps (formvis, formnodal, formhub and siblings) from real recordings of the app, using the formpromo repo pipeline. Use when someone wants a launch promo, feature film, 2-minute master with 67 s and 26 s cutdowns, an agent-act shot of Claude Code driving the app, a music-beat cut, a 4K render, or to swap a placeholder intro, slow down feature cards, or recut an existing form* promo. Triggers on promo, launch video, product film, cutdown, sizzle, beat-synced edit, formpromo, FormPromo, form promo lab.
---

# Promo Lab Kit

The method behind the formvis promo, generalised. A promo here is a program: the app is recorded frame by frame, the music fixes every cut, and one HTML timeline renders the film deterministically. Nothing is screen-recorded, nothing is drawn that the app can show itself, and every on-screen claim comes from the app's own docs.

The repo is `formpromo`; paths below are relative to its root. Read `README.md` § Paths before running anything: every root the scripts read comes from `formpromo.config.json` (or `FORMPROMO_WORKSPACE`), and `python3 pipeline/config.py <root>` shows where each one resolves.

## Routing

| Task | Load |
| --- | --- |
| A new promo, anything unscoped, planning acts and shots | `sub-skills/director/SUB-SKILL.md` |
| Recording takes of the app, the agent session, stills | `sub-skills/capture/SUB-SKILL.md` |
| Analysing tracks, beds, cut lengths, markers | `sub-skills/music-sync/SUB-SKILL.md` |
| Building or changing scenes, pacing, zoom panels | `sub-skills/timeline/SUB-SKILL.md` |
| Rendering, encoding, the 30 MB cap, 4K, verification | `sub-skills/render-deliver/SUB-SKILL.md` |
| Swapping the intro image or any placeholder | `sub-skills/intro-swap/SUB-SKILL.md` |

## Pipeline order

1. Plan (director): acts, shot list, claims table, previz approved by the user.
2. Music (music-sync): beds per cut and track, markers in `data/versions.js`.
3. Capture (capture): one take per shot, 4K stepped frames plus `shot.json`.
4. Prep and timeline (timeline): `prep.py`, then scenes in `timeline.html`.
5. Render and deliver (render-deliver): frames, encode, verify, send.

## Lessons that cost the most to learn

- Deliver the edited film, not the takes. The first round stopped at rushes and an open question; the user expected finished cuts. If a plan ends on a question about the edit, render the films anyway.
- Fast-forwarded takes read as jarring. Cap playback near 1.4x, cut menu navigation with dissolves, trim the head, hold every result.
- Keep every cut on the music's markers; that sync is what users notice first.
- Measure overlay rects from pixels, never from estimates (the canvas rect was off by 30 px the first time).
- Files over 25 MB go out through the decapped skill; one 1080p file per cut under 30 MB is the review copy.
