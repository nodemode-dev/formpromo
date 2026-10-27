# FormPromo built-in templates

Generated from the FormPromo engine by `./formpromo agents sync`; do not edit by hand.

39 built-in templates. `template_describe` returns a template's whole document.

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

## bento-grid · Bento feature grid

Everything at a glance in a bento grid: tiles of different sizes, each a feature's result with its name in a chip, assembling with a stagger, then lighting one at a time; the price and the end card.

Cuts: b15 (15-second grid, 15 s), b10 (10-second grid, 10 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `grid` (bento), `price` (headline), `end` (end-card).

## brand-manifesto · Brand manifesto

What the product stands for, in its own sourced words: the name, then each verified claim set big in turn (a full statement, a split with a picture, one word at a time on the beat), a montage of results on the beat, and the end card. 60 s and 30 s.

Cuts: m60 (60-second manifesto, 60 s), m30 (30-second manifesto, 30 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `open` (headline), `line` (statement), `montage` (montage), `end` (end-card).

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

## countdown · Countdown to launch

The days before a launch: big numerals counting down on the beat, a ring pulsing with each, then the line and the address on the hit, and the end card.

Cuts: d12 (12-second countdown, 12 s), d8 (8-second countdown, 8 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists claims.

Scenes: `count` (countdown), `end` (end-card).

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

## family-showcase · Family showcase

Several apps of one family in one film: a grid of each app's picture, one lit at a time with its name, then a feature from each and the end card. Pictures from the role family-app, names from the kit's copy (family_names).

Cuts: f15 (15-second showcase, 15 s), f10 (10-second showcase, 10 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists claims.

Scenes: `grid` (family-grid), `end` (end-card).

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

## kinetic-quote · Kinetic type quote

One sourced sentence set big: a quote mark, the words rising one after another with the longest word in the accent, who said it, then the end card. The kit's claim `quote` is the sentence.

Cuts: q12 (12-second cut, 12 s), q8 (8-second cut, 8 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists claims.

Scenes: `quote` (quote), `end` (end-card).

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

## milestones-timeline · Timeline of milestones

A product's story on a line that draws itself: each milestone's date and name popping in as the line reaches it, the camera following. Milestones from the kit's copy as "date · name" lines; without them, the features in order.

Cuts: ml20 (20-second timeline, 20 s), ml12 (12-second timeline, 12 s). Aspects: 16:9, 9:16, 1:1. Outputs: preview, formcut, formvfx.

Needs: markers none; roles logo; lists features, claims.

Scenes: `line` (milestones), `end` (end-card).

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

