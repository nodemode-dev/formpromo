# FormPromo built-in templates

Generated from the FormPromo engine by `./formpromo agents sync`; do not edit by hand.

12 built-in templates. `template_describe` returns a template's whole document.

## agent-act · Agent act

An AI agent doing the work in the app: a terminal typing the agent's steps beside the recorded session, the camera on each click, a session tag, then who stays in control, the price and the end card. Needs a take recorded with an agent at work (role agent-take).

Cuts: a30 (30-second cut, 30 s), a15 (15-second cut, 15 s). Aspects: 16:9, 9:16. Outputs: preview, formcut, formvfx.

Needs: markers none; roles agent-take, logo; lists claims.

Scenes: `lead` (headline), `session` (agent-session), `control` (headline), `price` (headline), `end` (end-card).

## before-after · Before and after

What a feature changes, shown as a wipe: each feature's take before and after, side by side under one moving line, its name above. Then the price, typed, and the end card. Builds from any kit's features, on any bed or on silence.

Cuts: b20 (20-second cut, two features, 20 s), b12 (12-second cut, one feature, 12 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `title` (headline), `wipe` (before-after), `price` (headline), `end` (end-card).

## end-card-cta · End card and CTA

The close on its own, to put after any edit: the price typed with the caret, then the end card with a call to action under the address.

Cuts: e8 (8-second close, 8 s), e5 (5-second end card, 5 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists claims.

Scenes: `price` (headline), `end` (end-card).

## feature-spotlight · Feature spotlight

One feature, shown properly: a backdrop under a slow push, the feature's name, the feature at work in a card over the backdrop, one sourced line that backs it, the price typed with the caret, and the end card. A 30 s cut and a 15 s cut, in 16:9 and 9:16. Needs no markers, so it builds on any bed or on silence.

Cuts: s30 (30-second cut, 30 s), s15 (15-second cut, 15 s). Aspects: 16:9, 9:16. Outputs: preview, formcut, formvfx.

Needs: markers none; roles backdrop, spotlight-take, logo; lists claims.

Scenes: `open` (plate-camera), `name` (headline), `demo` (take-card), `proof` (headline), `price` (headline), `end` (end-card).

## feature-wall · Feature card wall

Everything else the product does, at once: every feature's result on a tilted wall of cards that rises out of the floor and drifts, its line above, then the end card.

Cuts: w12 (12-second cut, 12 s), w8 (8-second cut, 8 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `wall` (card-wall), `end` (end-card).

## hero-loop · Store and landing hero loop

A seamless loop for a landing page or store listing: the product's results crossfading in one floating card that orbits slowly over a drifting ground. No words, no sound needed; the last frame meets the first.

Cuts: o8 (8-second loop, 8 s), o12 (12-second loop, 12 s). Aspects: 16:9, 1:1, 9:16. Outputs: preview, formcut, formvfx.

Needs: markers none; roles none; lists features.

Scenes: `loop` (hero-loop).

## how-it-works · Three-step how it works

How it works in three steps: each step numbered in outline, its name held beside the take, the camera on each click, then the price and the end card.

Cuts: h20 (20-second cut, 20 s), h12 (12-second cut, 12 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `title` (headline), `step` (step-card), `price` (headline), `end` (end-card).

## launch-film · Launch film

A product launch in four acts on one music bed: a cold open that reveals the app on the first drop, a run of feature cards, an AI agent driving the app, and a close with the price and an end card. A 2:19 master with 67 s and 26 s cutdowns. Every shot is a recording of the real app.

Cuts: master (2:19 master, 139 s), c67 (67-second cut, 67 s), c26 (26-second cut, 26 s). Aspects: 16:9. Outputs: preview, formcut, formvfx.

Needs: markers drop1, turn, launch, close; roles intro-image, opener-take, logo; lists features, claims.

Scenes: `open-hold` (plate-camera), `open-pan` (plate-camera), `reveal` (app-reveal), `feature` (feature-card), `wall` (card-wall), `agents-turn` (headline-pills), `agents-setup` (terminal-type), `consent` (consent), `launch` (launch-burst), `agent-at-work` (agent-session), `undo` (take-card), `exports` (export-fan), `platforms` (platform-windows), `price` (headline), `end` (end-card).

## logo-sting · Logo sting

Three to six seconds of the mark: the logo springs in on a hit with a ring and a halo, the name and maker rise under it, and it all settles out. For the head or tail of other films.

Cuts: l4 (4-second sting, 4 s), l6 (6-second sting, 6 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists claims.

Scenes: `sting` (logo-sting).

## lower-thirds · Lower third and title pack

Name a feature as it plays: each take full frame with a lower third (an accent bar, the feature's name and its sourced line) sliding in and out. Three in a row, to cut into other edits.

Cuts: t12 (Three lower thirds, 12 seconds, 12 s), t4 (One lower third, 4 seconds, 4 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles none; lists features, claims.

Scenes: `third` (lower-third).

## social-teaser · Social vertical teaser

Fifteen seconds for a feed: a hook in the first second, three features cut fast with the camera on each click, the price and the end card. Vertical first.

Cuts: v15 (15-second teaser, 15 s), v10 (10-second teaser, 10 s). Aspects: 9:16, 1:1, 16:9. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `hook` (headline), `feature` (feature-card), `price` (headline), `end` (end-card).

## whats-new · What's new

Release notes as a film: the release line, then each new feature as a card and its take with the camera on each click, alternating layouts, the price and the end card.

Cuts: n30 (30-second cut, up to five features, 30 s), n15 (15-second cut, up to three features, 15 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `title` (headline), `feature` (feature-card), `price` (headline), `end` (end-card).

