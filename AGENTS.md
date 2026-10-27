# formpromo

FormPromo, the Form family's promo app. Today this repo holds the promo pipeline (capture, music sync, an HTML timeline, frame rendering, encoding); the app, its MCP server and its harness skill are being added phase by phase.

## Making a promo

Use the `promo-lab-kit` skill in `skills/promo-lab-kit` (director first). Point `formpromo.config.json`'s `workspace`, or `FORMPROMO_WORKSPACE`, at the folder that holds the footage, takes, music beds and render stage; `python3 pipeline/config.py <root>` prints where each root resolves.

## Changing formpromo's code

Read `CLAUDE.md`, then `pipeline/HASHOUT_LOG.md`. Edits are hand-made and surgical, scripts read roots only through `fpconfig.py`, and commits carry one identity, `nodemode-ai <mackin@nodemode.ai>`, with no attribution trailers.
