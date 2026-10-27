---
name: pipeline-and-timeline
description: Changing FormPromo's capture, audio, render and previz scripts or the HTML timeline that plays promo documents.
---

# Pipeline and timeline

Read `pipeline/HASHOUT_LOG.md` first.

- Scripts read every root through the `fpconfig.py` beside them; never write a fixed path. A new root goes into `formpromo.config.json`.
- The render and capture scripts also run from copies inside the workspace's `film/` and `capture/` folders, so `fpconfig.py` reads `FORMPROMO_REPO` first. `./formpromo film setup` makes the film copy.
- `timeline.html` plays `window.PROMO_DOCS[v]` when present and `window.VERSIONS[v]` otherwise. A builder change keeps the v1.1.0 literal as the fallback (`slot(sh, name, literal)`), so the old path stays exactly as it was.
- `data/documents.js` must exist (render.py stops on any console error, and a missing script is one).
- After a timeline change, compare the two paths with stub takes: the film's DOM, the veil and the scene list must match at sampled frames for every version whose timing matches v1.1.0.
