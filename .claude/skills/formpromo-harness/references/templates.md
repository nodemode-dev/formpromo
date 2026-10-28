# FormPromo built-in templates

Generated from the FormPromo engine by `./formpromo agents sync`; do not edit by hand.

76 built-in templates. `template_describe` returns a template's whole document.

## agent-act · Agent act

An AI agent doing the work in the app: a terminal typing the agent's steps beside the recorded session, the camera on each click, a session tag, then who stays in control, the price and the end card. Needs a take recorded with an agent at work (role agent-take).

Cuts: a30 (30-second cut, 30 s), a15 (15-second cut, 15 s). Aspects: 16:9, 9:16. Outputs: preview, formcut, formvfx.

Needs: markers none; roles agent-take, logo; lists claims.

Scenes: `lead` (headline), `session` (agent-session), `control` (headline), `price` (headline), `end` (end-card).

## agent-chat · Agent chat

Ask and it happens: the promise in a line, then a chat panel where the request types in, the agent thinks and answers, and beside it the recorded session doing the work with the camera on each click. Request and reply from the kit's copy (agent_prompt, agent_reply); the take from the role agent-take.

Cuts: ac20 (20-second cut, 20 s), ac12 (12-second cut, 12 s). Aspects: 16:9, 9:16. Outputs: preview, formcut, formvfx.

Needs: markers none; roles agent-take, logo; lists claims.

Scenes: `lead` (headline), `chat` (agent-chat), `price` (headline), `end` (end-card).

## annotated-explainer · Annotated explainer

A documentary-style explainer: the question set big, then each feature as a frozen frame of its take with hand-drawn marks (a highlighter over the key words, circles drawn round each control the take clicks, numbered labels joined by arrows), the claim and its source on screen, a pull-quote of a claim with its source, then the end card. The labels are the take's own click labels, so nothing is invented.

Cuts: an40 (40-second cut, 40 s), an22 (22-second cut, 22 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `question` (statement), `note` (annotate), `pull` (quote), `end` (end-card).

## app-store-preview · App-store preview

An App Store preview built to Apple's rules: only the app's own screen, full frame at its native size, a ring where each click lands, a short caption for muted playback, no price, and 15 to 30 s. Mac 1920x1080, iPhone 886x1920, iPad 1200x1600. Name the kit's copy store_disclosure if the app needs a purchase, subscription or sign-in.

Cuts: q30 (30-second preview, 30 s), q15 (15-second preview, 15 s). Aspects: 16:9, 886:1920, 3:4. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `capture` (app-capture), `close` (end-card).

## before-after · Before and after

What a feature changes, shown as a wipe: each feature's take before and after, side by side under one moving line, its name above. Then the price, typed, and the end card. Builds from any kit's features, on any bed or on silence.

Cuts: b20 (20-second cut, two features, 20 s), b12 (12-second cut, one feature, 12 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `title` (headline), `wipe` (before-after), `price` (headline), `end` (end-card).

## benchmark-race · Benchmark race

Horizontal bars racing to their values on a measured claim, the product's bar in the accent, every label and value counting up, then the line saying where the numbers come from and the takeaway. The kit's claim `race` carries the figures with their evidence; sample figures wear an illustrative label on every frame. The copy keys `race_source` and `race_takeaway` carry the two closing lines.

Cuts: bench16 (16-second benchmark, 16 s), bench8 (8-second benchmark, 8 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists claims.

Scenes: `race` (bar-race), `end` (end-card).

## bento-grid · Bento feature grid

Everything at a glance in a bento grid: tiles of different sizes, each a feature's result with its name in a chip, assembling with a stagger, then lighting one at a time; the price and the end card.

Cuts: b15 (15-second grid, 15 s), b10 (10-second grid, 10 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `grid` (bento), `price` (headline), `end` (end-card).

## boot-splash · Boot splash

An app start screen: the mark, a segmented loading bar with a percentage that stalls and surges like a real start, the name resolving as it reaches ready, then the mark opens into a take of the app as if it had just launched.

Cuts: bs6 (6-second boot, 6 s), bs4 (4-second boot, 4 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features.

Scenes: `boot` (boot-splash).

## brand-manifesto · Brand manifesto

What the product stands for, in its own sourced words: the name, then each verified claim set big in turn (a full statement, a split with a picture, one word at a time on the beat), a montage of results on the beat, and the end card. 60 s and 30 s.

Cuts: m60 (60-second manifesto, 60 s), m30 (30-second manifesto, 30 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `open` (headline), `line` (statement), `montage` (montage), `end` (end-card).

## brand-style-reel · Brand style reel

The kit's look as a press-kit reel: its palette as swatches with names and hex values, its type faces as a specimen, the lines the brand never crosses as "we don't", then the end card. Reads the colours, fonts and never-list from the kit's style; a kit without a never-list shows labelled example lines.

Cuts: bsr20 (20-second brand reel, 20 s), bsr10 (10-second brand reel, 10 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists claims.

Scenes: `open` (headline), `palette` (palette), `type` (type-specimen), `dont` (dont-list), `end` (end-card).

## broll-drift · B-roll drift

The app's pictures floating as panels in a slow 3D space: parallax depth, soft focus on the far ones, a gentle camera path, and no words except an optional one-line title. Made to be cut under voice-over, and the last frame meets the first so it loops cleanly.

Cuts: bd20 (20-second drift, loops, 20 s), bd10 (10-second drift, loops, 10 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles none; lists features.

Scenes: `drift` (broll-drift).

## bumper · Bumper

Six seconds for the start or end of a video: the product's results flashing on the beat, then the logo landing on the hit with the name and maker.

Cuts: u6 (6-second bumper, 6 s), u4 (4-second bumper, 4 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `bump` (bumper).

## carousel · Carousel slideshow

A swipeable carousel as a film, square first: each feature's result slides in as a card with its name under it and the page dots stretching to show where you are, then the end card.

Cuts: k15 (Five slides, 15 seconds, 15 s), k9 (Three slides, 9 seconds, 9 s). Aspects: 1:1, 9:16, 16:9. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `slide` (slide), `end` (end-card).

## changelog-roll · Changelog roll

Every new thing in a release as a list: each line rising in with a NEW tag, the list rolling up when it is longer than the frame, then the price and the end card.

Cuts: r15 (15-second cut, 15 s), r10 (10-second cut, 10 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `roll` (changelog), `price` (headline), `end` (end-card).

## chapter-transitions · Chapter transitions

Section dividers for a longer video: a numbered title card that wipes in with a shape in the kit's colours, holds, and wipes out to black. Three different wipes across the chapters (bars, an iris, a diagonal sweep); the chapter names come from the kit's copy, or from its feature titles.

Cuts: ct12 (12-second set, three chapters, 12 s), ct4 (4-second single chapter, 4 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles none; lists features.

Scenes: `set` (transition), `one` (transition).

## cli-demo · Command-line demo

A terminal typing real commands with their output lines appearing, then the result in the app, the install line typed out, and the end card.

Cuts: cli24 (24-second command-line demo, 24 s), cli12 (12-second command-line demo, 12 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists claims.

Scenes: `session` (cli-session), `session_short` (cli-session), `result` (take-card), `install` (cli-session), `end` (end-card).

## comparison-table · How it compares

A feature table of the product against the usual way (or named alternatives from the kit), the rows checking in one by one, every row a sourced claim whose data points are the columns: the first point is the product, the others its alternatives. The full cut shows six rows (claims cmp-1 to cmp-6), the short cut four (cmp-1 to cmp-4).

Cuts: cmp20 (20-second comparison, 20 s), cmp12 (12-second comparison, 12 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists claims.

Scenes: `table6` (compare-table), `table4` (compare-table), `end` (end-card).

## contributors-thanks · Thank you, contributors

The people who built it, their names flowing in from the sides into a grid, a thank-you line and the repository address, then the end card. Names come from the kit's copy list contributors (one per line), the address from repo_url; a kit without them shows the example wording, labelled.

Cuts: ct15 (15-second thank you, 15 s), ct8 (8-second thank you, 8 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists claims.

Scenes: `grid` (name-grid), `end` (end-card).

## countdown · Countdown to launch

The days before a launch: big numerals counting down on the beat, a ring pulsing with each, then the line and the address on the hit, and the end card.

Cuts: d12 (12-second countdown, 12 s), d8 (8-second countdown, 8 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists claims.

Scenes: `count` (countdown), `end` (end-card).

## countdown-launch · Countdown to launch

A quiet line, then a countdown from five on the beat that lands on the product reveal, then the launch line, when and where it is available, and the end card. The short cut counts from three and carries the launch line on the reveal.

Cuts: cl16 (16-second countdown to launch, 16 s), cl12 (12-second countdown to launch, 12 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists claims.

Scenes: `count5` (countdown-beat), `count3` (countdown-beat), `reveal` (app-reveal), `line` (headline), `reveal_line` (app-reveal), `when` (event-card), `end` (end-card).

## cover-loop · Cover loop

A seamless loop for a profile, playlist or channel cover: the logo and the wordmark over slowly moving fields of the palette. Every move completes a whole cycle in the length of the cut, so the last frame meets the first, and the mark stays inside the central circle a round crop keeps. Square first.

Cuts: cl8 (Cover loop, 8 seconds, 8 s), cl6 (Cover loop, 6 seconds, 6 s). Aspects: 1:1, 16:9, 9:16, 4:5. Outputs: preview, formcut, formvfx.

Needs: markers none; roles none; lists none.

Scenes: `cover` (cover-loop).

## credits-roll · Thank-you and credits roll

The honest close: a roll of who made it, every picture, recording and track used with its licence, every claim with its source, then thank you and the logo. Built from the promo's own document, so it is always complete.

Cuts: cr20 (20-second roll, 20 s), cr12 (12-second roll, 12 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists claims.

Scenes: `roll` (credits).

## device-turntable · Device mockup turntable

The product on a screen in a generic laptop, turning slowly from one side to the other while the take plays on it, its name under it. One or two features, then the end card.

Cuts: m16 (16-second cut, two features, 16 s), m8 (8-second cut, 8 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `device` (device), `end` (end-card).

## end-card-cta · End card and CTA

The close on its own, to put after any edit: the price typed with the caret, then the end card with a call to action under the address.

Cuts: e8 (8-second close, 8 s), e5 (5-second end card, 5 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists claims.

Scenes: `price` (headline), `end` (end-card).

## event-promo · Event or webinar promo

An event announced over the backdrop: a Live pill, the event's name, when and where rising one after another, then the end card. Event wording comes from the kit's copy (event_title, event_when, event_where).

Cuts: ev15 (15-second cut, 15 s), ev8 (8-second cut, 8 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles backdrop, logo; lists claims.

Scenes: `event` (event-card), `end` (end-card).

## exit-sting · Exit sting

The app closing: the take shrinks into the mark, the mark settles, a calm sign-off line rises and a rounded frame closes on the mark to black. The tail for a film, a stream or a tutorial.

Cuts: es5 (5-second exit, 5 s), es3 (3-second exit, 3 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features.

Scenes: `exit` (exit-sting).

## explainer-problem-solution · Problem and solution

The classic explainer: the pain stated plainly with its key words highlighted, one sourced number about it, the turn ("So we built it"), three steps of how it works on the kit's takes, then the end card. The kit's claims `pain` and `pain-stat` carry the problem and its number with their sources; the turn line is the copy key `turn_title`.

Cuts: ps46 (46-second cut, 46 s), ps20 (20-second cut, 20 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `pain` (kinetic), `number` (stat), `turn` (headline), `step` (use-case), `end` (end-card).

## family-showcase · Family showcase

Several apps of one family in one film: a grid of each app's picture, one lit at a time with its name, then a feature from each and the end card. Pictures from the role family-app, names from the kit's copy (family_names).

Cuts: f15 (15-second showcase, 15 s), f10 (10-second showcase, 10 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists claims.

Scenes: `grid` (family-grid), `end` (end-card).

## faq-answers · Questions answered

Three common questions, each a numbered question card and then its answer: a short line beside the feature's take, with progress dots. Questions and answers come from the copy lists `faq_questions` and `faq_answers`, paired in order with the kit's first three features; with no lists the feature's own title and line stand in.

Cuts: qa30 (30-second cut, 30 s), qa16 (16-second cut, 16 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features.

Scenes: `title` (headline), `faq` (faq), `end` (end-card).

## fast-explainer · Fast explainer

A high-energy explainer cut on the beat: word groups slamming in on hard colour swaps, four of the kit's screens named and zoomed to the part that matters, one per beat, a closing line with a highlight sweep and a cycling word, then the call to action. Lines come from the copy keys `fast_lines`, `fast_close` and `fast_cycle`.

Cuts: fx20 (20-second cut, 20 s), fx12 (12-second cut, 12 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features.

Scenes: `hook` (kinetic), `takes` (kinetic), `close` (kinetic), `end` (end-card).

## feature-spotlight · Feature spotlight

One feature, shown properly: a backdrop under a slow push, the feature's name, the feature at work in a card over the backdrop, one sourced line that backs it, the price typed with the caret, and the end card. A 30 s cut and a 15 s cut, in 16:9 and 9:16. Needs no markers, so it builds on any bed or on silence.

Cuts: s30 (30-second cut, 30 s), s15 (15-second cut, 15 s). Aspects: 16:9, 9:16. Outputs: preview, formcut, formvfx.

Needs: markers none; roles backdrop, spotlight-take, logo; lists claims.

Scenes: `open` (plate-camera), `name` (headline), `demo` (take-card), `proof` (headline), `price` (headline), `end` (end-card).

## feature-tour-chapters · Feature tour in chapters

A numbered chapter card for each feature, then a zoom tour of its take, with a progress rail across the chapters, an opening line and the end card.

Cuts: ft60 (60-second chapter tour, five chapters, 60 s), ft30 (30-second chapter tour, three chapters, 30 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `open` (headline), `chapter` (chapter-tour), `end` (end-card).

## feature-wall · Feature card wall

Everything else the product does, at once: every feature's result on a tilted wall of cards that rises out of the floor and drifts, its line above, then the end card.

Cuts: w12 (12-second cut, 12 s), w8 (8-second cut, 8 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `wall` (card-wall), `end` (end-card).

## growth-chart · Growth over time

A line and the area under it drawing itself across time on a measured claim, two or three points annotated as the line reaches them, and the headline number counting up as it lands. The kit's claim `growth` carries the points; the copy key `growth_notes` lists the annotations as "point label | note" lines.

Cuts: grow20 (20-second growth chart, 20 s), grow10 (10-second growth chart, 10 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists claims.

Scenes: `line` (line-growth), `end` (end-card).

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

## icon-showcase · Icon set

A grid of the kit's icons assembling, then one enlarged at a time with its name, a closing line and the end card. Uses the kit's assets of role icon; a kit without them shows a small set of generic outline glyphs labelled as an example.

Cuts: isc16 (16-second icon set, 16 s), isc8 (8-second icon set, 8 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists none.

Scenes: `grid` (icon-grid), `end` (end-card).

## integrations-grid · Works with

The tools a product works with orbiting in around its mark and settling into a ring, lines drawing to the centre, then the end card. Tools come from the kit's copy list integrations (one name per line) and, when the kit holds logos of them as assets with the role integration, their pictures; otherwise plain name tiles.

Cuts: ig12 (12-second works-with, 12 s), ig8 (8-second works-with, 8 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists claims.

Scenes: `ring` (logo-grid), `end` (end-card).

## keyboard-shortcuts · Shortcuts

Keycap combos pressing down one after another, each with its action's name and its effect on a take, then the end card.

Cuts: kb20 (20-second shortcuts, 20 s), kb10 (10-second shortcuts, 10 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `keys` (keycaps), `keys_short` (keycaps), `end` (end-card).

## keynote-reveal · Keynote reveal

Slow, dark and sure of itself: a few quiet lines of type one at a time, the product revealed on a lit plate under a slow camera, one feature per beat as a single word, the name, the end card. Restraint over effects.

Cuts: kn60 (60-second keynote reveal, 60 s), kn30 (30-second keynote reveal, 30 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `lines` (keynote-lines), `plate` (lit-plate), `word` (keynote-word), `name` (keynote-lines), `end` (end-card).

## kinetic-quote · Kinetic type quote

One sourced sentence set big: a quote mark, the words rising one after another with the longest word in the accent, who said it, then the end card. The kit's claim `quote` is the sentence.

Cuts: q12 (12-second cut, 12 s), q8 (8-second cut, 8 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists claims.

Scenes: `quote` (quote), `end` (end-card).

## kpi-dashboard · Numbers at a glance

A grid of KPI tiles, each a measured claim counting up to its figure beside a small sparkline drawing itself, then one tile lifted while the others dim. The full cut shows six tiles (claims kpi-1 to kpi-6), the short cut four (kpi-1 to kpi-4); the copy key `kpi_focus` names the tile to lift by its title.

Cuts: kpi16 (16-second dashboard, 16 s), kpi8 (8-second dashboard, 8 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists claims.

Scenes: `tiles6` (kpi-tiles), `tiles4` (kpi-tiles), `end` (end-card).

## launch-film · Launch film

A product launch in four acts on one music bed: a cold open that reveals the app on the first drop, a run of feature cards, an AI agent driving the app, and a close with the price and an end card. A 2:19 master with 67 s and 26 s cutdowns. Every shot is a recording of the real app.

Cuts: master (2:19 master, 139 s), c67 (67-second cut, 67 s), c26 (26-second cut, 26 s). Aspects: 16:9. Outputs: preview, formcut, formvfx.

Needs: markers drop1, turn, launch, close; roles intro-image, opener-take, logo; lists features, claims.

Scenes: `open-hold` (plate-camera), `open-pan` (plate-camera), `reveal` (app-reveal), `feature` (feature-card), `wall` (card-wall), `agents-turn` (headline-pills), `agents-setup` (terminal-type), `consent` (consent), `launch` (launch-burst), `agent-at-work` (agent-session), `undo` (take-card), `exports` (export-fan), `platforms` (platform-windows), `price` (headline), `end` (end-card).

## logo-morph · Logo morph

Six seconds that build the mark: simple shapes fly in on arcs, fuse into one blob and become the logo, then the wordmark resolves beside it. A louder cousin of the logo sting for the head of a film.

Cuts: lm6 (6-second morph, 6 s), lm4 (4-second morph, 4 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists none.

Scenes: `morph` (logo-morph).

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

## maker-intro · Team or maker intro

Who made it: the maker's portrait (or the logo) in a ringed disc, their name, role and one line rising beside it, a feature or two of their work, and the end card. Portrait from the role maker-portrait; name, role and line from the kit's copy.

Cuts: i20 (20-second intro, 20 s), i10 (10-second intro, 10 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `maker` (maker-card), `feature` (feature-card), `end` (end-card).

## map-callout · Map and location callout

Where: a dotted world map (Natural Earth, public domain) flying in to a place, a pin dropping on the hit with ripples, and a card with the place's name and a line. Coordinates and names come from the kit's copy (location_coords as lat,lon; location_name; location_sub).

Cuts: g12 (12-second callout, 12 s), g8 (8-second callout, 8 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists claims.

Scenes: `map` (map), `end` (end-card).

## micro-interactions · Micro-interactions

UI details animated large and crisp, in the kit's colours: a toggle switching, a button press, a checkmark drawing, a progress ring, each with a label, then the end card. Drawn in SVG, in the manner of a Lottie.

Cuts: mic16 (16-second micro-interactions, 16 s), mic8 (8-second micro-interactions, 8 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists none.

Scenes: `toggle` (micro-ui), `button` (micro-ui), `check` (micro-ui), `ring` (micro-ui), `end` (end-card).

## milestone-celebration · Milestone

One big number (users, stars, downloads, releases) counting up to its value and landing on the hit with a tasteful burst of rings, rays and dots, its label rising under it, a thank-you line, then the end card. The kit's claim `milestone` carries the number and its source; the copy keys `milestone_label` and `milestone_thanks` carry the label and the thanks.

Cuts: mile10 (10-second milestone, 10 s), mile6 (6-second milestone, 6 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists claims.

Scenes: `number` (milestone-burst), `end` (end-card).

## milestones-timeline · Timeline of milestones

A product's story on a line that draws itself: each milestone's date and name popping in as the line reaches it, the camera following. Milestones from the kit's copy as "date · name" lines; without them, the features in order.

Cuts: ml20 (20-second timeline, 20 s), ml12 (12-second timeline, 12 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `line` (milestones), `end` (end-card).

## newsletter-promo · Newsletter

The latest issues as cards stacked and fanning out, the line that asks for a subscription and the address to do it at, then the end card. Issues come from the kit's copy list newsletter_issues as "number | title | date" lines, the line from newsletter_line and the address from newsletter_url (else the product's address).

Cuts: nl15 (15-second newsletter promo, 15 s), nl8 (8-second newsletter promo, 8 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists claims.

Scenes: `issues` (issue-stack), `end` (end-card).

## photo-montage · Photo montage on the beat

Every picture the kit has, one per beat with alternating pushes and drifts, a flash on each bar, a counter in the corner, the line on the last bar, and the end card.

Cuts: p20 (20-second montage, 20 s), p10 (10-second montage, 10 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `montage` (montage), `end` (end-card).

## podcast-audiogram · Podcast or audiogram card

An episode as a shareable card: the cover, the show and the episode title, a waveform that moves with the real audio of the bed, captions lighting word by word, and a progress bar with the time. Square first.

Cuts: pc30 (30-second clip, 30 s), pc15 (15-second clip, 15 s). Aspects: 1:1, 9:16, 16:9. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists none.

Scenes: `card` (audiogram).

## pricing-cards · Pricing or plan cards

The plan as a card: its name, the price from the kit's claim, everything included ticked off one line at a time, a button, then the end card.

Cuts: p12 (12-second cut, 12 s), p8 (8-second cut, 8 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `plan` (plan-card), `end` (end-card).

## reel-hook · Reel with a hook

A vertical reel built to stop the scroll: a three-second hook line over the first take, fast takes with word-by-word burned captions, one payoff line, then the call to action. The text stays inside the stories safe zone.

Cuts: rh19 (Reel, 19 seconds, 19 s), rh11 (Reel, 11 seconds, 11 s). Aspects: 9:16, 1:1, 4:5. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features.

Scenes: `hook` (reel-hook), `take` (reel-take), `payoff` (reel-hook), `end` (end-card).

## roadmap · Roadmap

What is being built now, what comes next and what is for later, as three columns that fill with cards, the current item pulsing, and a line that says plans can change. Items come from the kit's copy list roadmap as "now | title | detail" lines (next and later the same way); a kit without them shows the example wording, labelled.

Cuts: rm20 (20-second roadmap, 20 s), rm12 (12-second roadmap, 12 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists claims.

Scenes: `board` (roadmap), `end` (end-card).

## screenshot-showcase · Screenshot showcase

A store screenshot set as a video: each feature's picture in a clean generic device frame with its caption above, one after another on a tinted ground, then all of them together in an overview. No store badges.

Cuts: ss20 (20-second set, four screens and the overview, 20 s), ss10 (10-second set, two screens and the overview, 10 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles none; lists features.

Scenes: `shot` (screenshot-frame), `overview` (screenshot-overview).

## social-teaser · Social vertical teaser

Fifteen seconds for a feed: a hook in the first second, three features cut fast with the camera on each click, the price and the end card. Vertical first.

Cuts: v15 (15-second teaser, 15 s), v10 (10-second teaser, 10 s). Aspects: 9:16, 1:1, 16:9. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `hook` (headline), `feature` (feature-card), `price` (headline), `end` (end-card).

## split-compare · Split-screen comparison

Two recordings side by side (or stacked in 9:16), each labelled, playing together under one line, then the price and the end card. The kit's roles compare-a and compare-b are the two takes.

Cuts: c20 (20-second cut, 20 s), c12 (12-second cut, 12 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles compare-a, compare-b, logo; lists claims.

Scenes: `split` (split-screen), `price` (headline), `end` (end-card).

## stat-reveal · Stat and number reveal

One number that matters, counting up to its value and landing on the hit, its label rising under it, then the end card. The kit's claim `stat` carries the number and its source. The cut r12 draws the kit's claim `results` as a chart instead: bars growing with their numbers counting up, then turning into a line; sample figures wear an illustrative label on every frame.

Cuts: x10 (10-second cut, 10 s), x6 (6-second cut, 6 s), r12 (12-second results chart, 12 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists claims.

Scenes: `stat` (stat), `chart` (chart), `end` (end-card).

## story-sequence · Story sequence

Five full-bleed story frames for 9:16: each feature's take filling the screen, the progress segments filling along the top, its name big at the bottom, then the end card.

Cuts: y15 (Five frames, 15 seconds, 15 s), y10 (Three frames, 10 seconds, 10 s). Aspects: 9:16. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `frame` (story-frame), `end` (end-card).

## talking-head-captions · Talking head with captions

A person talking to camera, full frame, with the word-synced captions big and centred, a name lower third that slides in and out, and b-roll takes cut in over the voice (on the bed's markers when it has them, else on bar lines). With no speaker video it shows a lit stand-in picture, labelled as one, with example captions and the Example text tag.

Cuts: th30 (Talking head, 30 seconds, 30 s), th15 (Talking head, 15 seconds, 15 s). Aspects: 9:16, 1:1, 16:9, 4:5. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists none.

Scenes: `talk` (talking-head), `end` (end-card).

## testimonial-quotes · What people say

Up to three quotes from real people, one at a time in large type with the person's name and role under it, then the end card. Quotes come from the kit's copy list testimonials as "quote | name | role" lines, each one recorded in the kit with where it was said; a kit without them shows the example wording, labelled, never invented people.

Cuts: tq20 (20-second quotes, 20 s), tq10 (10-second quotes, 10 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists claims.

Scenes: `reel` (quote-reel), `reel_short` (quote-reel), `end` (end-card).

## theme-showcase · Themes

The same app screen in its themes: stills with the roles theme-light and theme-dark (and theme-contrast), wiping from one to the next with the theme's name, then side by side. Without theme stills it uses the kit's two compare pictures and labels the names as examples.

Cuts: ths16 (16-second themes, 16 s), ths8 (8-second themes, 8 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists none.

Scenes: `themes` (theme-wipe), `end` (end-card).

## this-or-that · This or that

A split choice: a question, two options side by side (stacked in tall frames) with their pictures, a deciding ring while the options take turns to glow, then a reveal that lifts the answer and dims the other, and the answer line. Generic shapes only, no platform poll look and no vote numbers.

Cuts: tt12 (This or that, 12 seconds, 12 s), tt8 (This or that, 8 seconds, 8 s). Aspects: 9:16, 1:1, 4:5, 16:9. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists none.

Scenes: `choice` (choice), `end` (end-card).

## tips-list · Tips list

Numbered tips, one at a time: a big outline number, the tip in one line, a short detail and the take that matches it, with a progress row along the top, then a save-this call to action that recaps the list. Tips come from a kit copy list, one 'tip | detail | take' line each.

Cuts: tl25 (Tips list, 25 seconds, 25 s), tl12 (Three tips, 12 seconds, 12 s). Aspects: 9:16, 1:1, 4:5, 16:9. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists none.

Scenes: `list` (list-reveal), `list_short` (list-reveal), `end` (end-card).

## title-3d · 3D title sequence

An opener: the product name extruded in depth and lit by a moving light while a slow camera dollies in, then the tagline pulls into focus beneath it. Ten seconds for the head of a film, six for a short.

Cuts: t3d10 (10-second title, 10 s), t3d6 (6-second title, 6 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles none; lists none.

Scenes: `title` (title-3d).

## tutorial-opener · Tutorial chapter opener

The head of a tutorial chapter: the chapter number in outline, a progress rule filling, the chapter's title, and a preview of the take it teaches with the camera on each click.

Cuts: h8 (8-second opener, 8 s), h5 (5-second opener, 5 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles none; lists features.

Scenes: `chapter` (chapter).

## type-poster · Typographic poster

The feature list as a Swiss poster in motion: one feature per row in huge type, weights and outlines alternating, colour blocks spinning in, rows drifting in opposite directions, the name at the foot. Pure type, no screens.

Cuts: x12 (12-second poster, 12 s), x8 (8-second poster, 8 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `poster` (type-poster), `end` (end-card).

## use-case-trio · Three ways to use it

Three audiences or jobs, one after the other: a rail of all three names with the current one lit, its title, a short line and its take, then one closing line that ties them together and the end card. Names and lines come from the copy lists `use_titles` and `use_lines`, paired in order with the kit's first three features (the feature's own title and line stand in when a list is missing); the copy list `use_takes` names the take each job shows (the feature's own take stands in); the closing line is `use_close`.

Cuts: uc30 (30-second cut, 30 s), uc18 (18-second cut, 18 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features.

Scenes: `use` (use-case), `tie` (statement), `end` (end-card).

## webinar-promo · Webinar or live session

A live session announced: its title with the date and time, who is speaking as cards with a photo (kit assets with the roles speaker-1 to speaker-4) or initials, an agenda of three points and the sign-up address. Wording comes from the kit's copy (webinar_title, webinar_when, webinar_speakers as "name | role" lines, webinar_agenda, webinar_url); the event wording of the Event or webinar promo is the fallback.

Cuts: wb20 (20-second webinar promo, 20 s), wb10 (10-second webinar promo, 10 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists claims.

Scenes: `event` (event-card), `speakers` (speaker-card), `agenda` (agenda-list), `signup` (signup-card), `end` (end-card).

## website-hero-loop · Loop for a website hero

A full-bleed ambient loop for behind a website's headline: soft colour fields drifting and the product's results floating on an orbit, everything periodic in the loop's length so the last frame meets the first. No words, silent.

Cuts: w10 (10-second loop, 10 s), w20 (20-second loop, 20 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles none; lists features.

Scenes: `loop` (ambient-loop).

## whats-new · What's new

Release notes as a film: the release line, then each new feature as a card and its take with the camera on each click, alternating layouts, the price and the end card.

Cuts: n30 (30-second cut, up to five features, 30 s), n15 (15-second cut, up to three features, 15 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `title` (headline), `feature` (feature-card), `price` (headline), `end` (end-card).

## youtube-pair · YouTube intro and outro pair

A channel's bookends: a 5 s intro (results sliding in as strips, then the logo on the hit at 0.8 s with one white flash, the series and the title) and a 20 s outro that holds a calm frame with the logo, name and address, and leaves two empty video regions and room for the subscribe element where YouTube places its end screen.

Cuts: y5 (5-second intro, 5 s), y20 (20-second outro, 20 s). Aspects: 16:9. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `intro` (yt-intro), `outro` (end-screen).

## zoom-tour · Screen-recording zoom tour

A guided tour of one recording: the camera flying to each control as it is clicked, the control's name in a pill at the bottom, the feature's name at the top, then the end card.

Cuts: z20 (20-second tour, two features, 20 s), z10 (10-second tour, 10 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `tour` (zoom-tour), `end` (end-card).

