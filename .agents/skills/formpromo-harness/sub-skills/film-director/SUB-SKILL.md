---
name: film-director
description: "Plans a recorded-app promo film the way the formvis films were made: acts, shot list, claims, previz, decisions."
---

# Director

Owns the brief and the plan. Output is `plan/plan_vN.md` in the shape of `plan/plan_v3.md`: decisions table, reference film breakdown, asset table, music table, the master shot table (id, start, length, beat, copy, transition), cutdown tables, blocking and capture status, claims and rights, open questions, takes.

## Steps

1. Inventory the asset pack and the app repo. Every shot names its asset; every claim names its source file (README, CHANGELOG, LICENSE, a tool count from the running app).
2. Structure in four acts: cold open and reveal, feature cards (one idea per card, about two bars each), the agent act (real Claude Code session over MCP, consent click in the music's silence, launch on the biggest drop), close (platforms, price, end card).
3. Build previz from real captures (`pipeline/previz/`) and get approval before capture.
4. Ask only what changes the build: runtime and cuts, tracks, staged results, logo, legal-sensitive copy. Everything else is a stated default.
   Tracks: the formvis films had four cleared tracks with a near-silent break for the consent click; a new film rarely has them. Settle the music first (`sub-skills/music-sync/SUB-SKILL.md`, When no cleared track exists). A track with no break puts the consent click on a held bar or a one-beat stop; fit a track of any tempo with `music fit`.
5. The plan's last open question is never the edit itself: when capture is done, the films get rendered.

## Copy rules

On-screen copy is short and verifiable. No invented numbers, no customer names, agent names as text labels unless the user supplies logo files.

## Direction

Choose motion on purpose, from these pages: `references/motion-semantics.md` (what a direction or property means), `references/motion-choreography.md` (hero first, stagger orders, one origin, counter-motion, three layers), `references/pacing.md` (hook, body, payoff, call to action, stillness), `references/typography.md` (size, figures, emphasis, colour). Pick one motion character and one entrance direction for the whole film and say them in the plan. Read the never list in the kit's style before choosing anything.

## Cutaways over existing footage

Before building graphics over a talking head or a recorded demo, make the plan table from `references/brief-and-ladder.md` (in, out, the line it covers, what moves on which words, treatment, why), choose the density first, and wait for the owner's yes. A cutaway lasts as long as its idea, three to ten seconds; leave about two seconds of the speaker between cutaways; none in the first second or on a personal or emotional line; one idea each.

## Hard lessons

- Plans that end on a question about the edit never get edited: make the film.
- A beat with two ideas is two beats.
- Wait for the beat sheet's yes: a rebuilt film is far dearer than a rewritten table.
