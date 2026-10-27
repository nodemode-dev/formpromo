# FormPromo built-in templates

Generated from the FormPromo engine by `./formpromo agents sync`; do not edit by hand.

2 built-in templates. `template_describe` returns a template's whole document.

## feature-spotlight · Feature spotlight

One feature, shown properly: a backdrop under a slow push, the feature's name, the feature at work in a card over the backdrop, one sourced line that backs it, the price typed with the caret, and the end card. A 30 s cut and a 15 s cut, in 16:9 and 9:16. Needs no markers, so it builds on any bed or on silence.

Cuts: s30 (30-second cut, 30 s), s15 (15-second cut, 15 s). Aspects: 16:9, 9:16. Outputs: preview, formcut, formvfx.

Needs: markers none; roles backdrop, spotlight-take, logo; lists claims.

Scenes: `open` (plate-camera), `name` (headline), `demo` (take-card), `proof` (headline), `price` (headline), `end` (end-card).

## launch-film · Launch film

A product launch in four acts on one music bed: a cold open that reveals the app on the first drop, a run of feature cards, an AI agent driving the app, and a close with the price and an end card. A 2:19 master with 67 s and 26 s cutdowns. Every shot is a recording of the real app.

Cuts: master (2:19 master, 139 s), c67 (67-second cut, 67 s), c26 (26-second cut, 26 s). Aspects: 16:9. Outputs: preview, formcut, formvfx.

Needs: markers drop1, turn, launch, close; roles intro-image, opener-take, logo; lists features, claims.

Scenes: `open-hold` (plate-camera), `open-pan` (plate-camera), `reveal` (app-reveal), `feature` (feature-card), `wall` (card-wall), `agents-turn` (headline-pills), `agents-setup` (terminal-type), `consent` (consent), `launch` (launch-burst), `agent-at-work` (agent-session), `undo` (take-card), `exports` (export-fan), `platforms` (platform-windows), `price` (headline), `end` (end-card).

