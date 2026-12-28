# contracts

The three documents FormPromo reads and writes. A kit says what a product is and what may be said about it, a template says how a promo is arranged, and a promo document is one film resolved from both, which is all an output (the preview renderer, FormCut, FormVFX) ever receives. JSON Schema 2020-12, `format_version` 1 throughout.

| File | Document | `format` |
| --- | --- | --- |
| `promo-kit.schema.json` | A kit: product info, claims with sources, copy, features, style, assets, music beds, targets | `formpromo-kit` |
| `template.schema.json` | A template, built-in or user: scenes with slot bindings, and per cut a timed sequence | `formpromo-template` |
| `promo-document.schema.json` | One resolved film: shots with frames and filled slots, the assets and claims it uses | `formpromo-document` |
| `scene-params.json` | Not a schema: the catalogue of controls each scene type takes in its `params`, read by the template editor, the resolver and agents (see Scene params) | `formpromo-scene-params` |

Worked example, the formvis launch films of v1.0.0 written out as data: `examples/formvis-launch/kit.json`, `templates/builtin/launch-film/template.json`, and the expected document for the 26 s cut on Graphite Run, `examples/formvis-launch/c26__graphite-run.document.json` (its shot timing is v1.1.0's `data/versions.js`, so the resolver can be checked against it).

## Rules the schemas cannot say

- Field names are snake_case, as in the family catalogue. Ids are lowercase slugs; references between documents (`ref`) may keep a recording's own capitals (`C14_wall`).
- A template names no product. Product words reach it only through bindings, so the same template builds any kit. Fixed text (`{"text": ...}`) is for template wording, never for a fact about a product.
- Every sentence that states a fact about the product is a claim with a source. A claim marked `check` builds with a warning shown in FormPromo; a claim marked `cut` is never built, and binding to it is an error. A `backs` slot that a scene does not draw records which claim the scene's words rest on.
- A kit's paths are relative to the kit's folder. The example kit uses the v1.x workspace layout, so it sits at the workspace root.
- An asset without `sha256` is listed but not yet ingested; ingesting hashes it, and the hash is what a document carries.
- The `source: generated` binding is reserved: format_version 1 refuses it, so no slot is filled by generation until a later plan allows it.

## Optional fields added within version 1

These are optional and format_version stays 1: a kit or document without them is read exactly as before, and nothing in the film changes unless a field is used.

- `style.never` (list of strings): what the brand's motion and look must never do, in the owner's words. Read by agents and checks; no scene reads it.
- `style.references` (list of asset ids) and the asset role `reference`: pictures or films the owner admires, for ideas only (pace, moves, structure). The resolver never offers them to a template, they never reach a document or the credits, and `kit_check` errors when one is used as a take, logo or track.
- `style.palette_origin` (name to `sampled` or `default`): which palette colours the owner did not type. A name that is not listed was typed, and a colour sent as sampled never replaces it (`kit_set_style` reports `kept_typed`); a typed colour replaces anything. New kits list their starting colours as `default`. The resolver leaves this field and `references` out of the document's copy of the style.
- claim `drafted` (boolean): the claim was written by a tool or an agent from a site, a folder or a conversation. A new drafted claim always enters with status `check`; `kit_check` notes a drafted claim marked verified.
- asset `licence_class` (`own`, `public-domain`, `attribution`, `limited`, `restricted`, `unknown`) and `not_for` (channels the licence excludes); target `channels` (`social`, `web-ad`, `store`, `broadcast`, `client`, `template`). `kit_check` notes a credit a licence asks for and the kit lacks, an unconfirmed or unknown music licence (an absent class is never read as fine for music), restricted assets, and any asset whose `not_for` meets a target's channels. An export writes a `.credits.txt` beside the file listing the assets the document uses and nothing else.
- document slot `placeholder` (boolean) and top-level `placeholders` (shot, slot, text, why): slots filled by a template's non-empty fallback (`stand-in`) or by wording such as "lorem ipsum", "placeholder", "TBD" or "your ... here" (`wording`). A build prints a warning for each and the export notes repeat them; the on-screen label is the film's job. The film draws a dashed "Example text" label in the top corner of every scene that holds a placeholder slot.
- `style.motion.profile` (`calm`, `crisp`, `lively`), `style.motion.feeling` (joy, surprise, urgency, confidence, trust, calm, elegance, tenderness) and `style.motion.signature` (`duration`, `stagger`, `travel`, `drift` as scales from 0.5 to 2 or 0 to 2, `overshoot` as a fraction up to 0.15): motion as data. The profile sets how long an arrival takes, the easing tail, the overshoot of a word, the stagger a line may spend and the travel and drift of the camera; the film and the lint both read the same table (`backend/app/engine/motion.py`). The order is profile, then feeling, then the v1 `character` (`calm` is calm, `steady` is crisp, `punchy` is lively), so a kit that only has `character` builds as before. A scene may carry `params.profile` to differ from the kit; the lint flags a film that mixes profiles (`profile-mixed`), a word stagger past 120 ms (`stagger-step`) and a closing shot that does not hold its finished frame as long as the profile wants (`final-hold`).
- `style.safe_area.preset` (`feed`, `stories`, `youtube`, `app-store`) with `top`, `bottom`, `left`, `right` overriding single edges (fractions of height for top and bottom, of width for left and right). Each preset keeps a table of margins per aspect: a 9:16 story keeps the top 14 percent and the bottom 22 percent clear of the platform's name bar and reply box, a 16:9 YouTube film keeps the bottom 10 percent clear of the player's controls, an App Store preview keeps 6 to 8 percent. The film sets headline, quote, statement, end-card, caption and tag text inside the zone, and `export film --safe-overlay` (the `safe_overlay` tool option) shades the zone on review stills. The v1 `x` and `y` still work and the lint reads both.
- claim `evidence` (`measured`, `target`, `sample`) and claim `data` (`title`, `unit`, `points` of `label`, `value` and an optional `shown` string, at most 12; `data` needs `evidence`). `kit_check` errors on a target that holds chart numbers without saying "target" in its text or data title, and on repeated labels. A document slot carries the claim's `evidence` and `data`. The `chart` scene draws them exactly as given: bars grow while their numbers count up, then the bars turn into a line. `sample` wears an "Illustrative data" label on every frame, `target` is drawn dashed with "Target, not a result". The stat-reveal template's cut `r12` shows it for the sample kit's claim `results`.
- asset kind `transcript` (`.srt` or `.vtt`, in UTF-8, in UTF-16 with a byte order mark, or else read as Windows-1252, which `kit_check` notes) with the role `transcript`, hints `offset` (seconds to shift the cues) and `cuts` (the cuts that burn it in). A document then carries `captions`: pages of two to four words with each word's time, taken from the cue's own inline `<00:00:01.200>` stamps or, when the file has none, spread over the cue by character count (`estimated`). The film draws them word-synced inside the safe zone, the lint checks page length, reading speed, sync and flicker gaps (`caption-length`, `caption-rate`, `caption-sync`, `caption-gap`), and a film export writes `name.srt` and `name.vtt` beside the MP4.
- scene params `highlight` (a phrase) and `cycle` (words separated by commas, or a `cycle` list slot) on `headline`, `statement`, `quote` and `end-card`: a highlight sweep behind the phrase, and a rotating word that takes the `{}` in the line (added when the line has none).

## Bindings

| Form | Fills a slot with |
| --- | --- |
| `{"text": "..."}` | that wording |
| `{"from": "info.product.name"}`, `{"from": "info.copy.session_tag"}`, `{"from": "item.title", "fallback": ""}` | a kit field, or inside an `each` step the current item's field |
| `{"claim": "free"}`, `{"claim": "item.claim"}` | the claim's text, with its id and its check flag |
| `{"role": "backdrop"}`, `{"role": "item.take"}`, `"many": true` | the asset (or all assets) with that role, or the item's take |
| `{"role": "features.take", "many": true}` | every feature's take, in kit order |
| `{"from": "info.features.title"}` | a list: that field of every item of a kit list, in kit order |
| `{"from": "info.copy.maker_name", "fallback_from": "info.product.by"}` | the first field, or the second when the kit lacks the first |
| `{"role": "maker-portrait", "fallback_role": "logo"}` | the first role's asset, or the second's when the kit has none |
| `{"claim": "item.id"}` | inside an `each` step over claims, the current claim |

A `from` or `fallback_from` binding may not read `info.claims`, nor `item.text` or `item.data` inside an `each` step over claims: the claim would be shown without its source and its check mark, and a claim that is cut could appear. The template check and the build refuse it; use a `claim` binding.

## Timing

A cut's sequence is a list of steps, each a scene or one scene per item of a kit list (`each`). A step starts where the previous one ends unless `start_at` pins it to a bed marker (`offset_bars` moves it by whole or part bars). Between two pins, `bars` steps take their bars, `fit: item` steps take the bars each kit item gives for this cut (dropping in `drop` order and shrinking to `min` when the span is short, gaining bars in `grow` order when it is long), and `fill` steps share what is left by weight. Every boundary lands on a frame; every pinned boundary lands on its marker. Optional steps whose `requires` role the kit lacks drop out and give their time to their neighbours.

The markers are roles: a kit's bed lists, in film seconds, the moments a template may pin to. The Launch film needs `drop1` (the first drop), `turn` (where the film turns to its third act), `launch` (the biggest drop) and `close` (where the close begins).

Fill steps share whole bars (at least one each) when there is a bar of free time per fill step, and the last one takes what remains, so cuts stay on bar lines. A span may come up short by up to half a frame, which the last step in it absorbs. A feature's `order` for a cut overrides kit order in that cut. An `each` step over claims leaves out claims under `check` or `cut` and any listed in its `skip`. An `each` step over features (or claims) may carry `per_item` (the bars a feature takes when the kit gives none for this cut, so a template builds from any kit's features; later features drop first) and `limit` (at most that many items). When a kit has no bed for the cut, the film is built on a silent bed: the template cut's `seconds`, 2 s bars, no markers (a template that pins to markers then refuses the kit).

## Scene types

A scene type is a renderer the preview and each host output know. The template's `type` names it; its slots and params are what that type reads. The fourteen of v1.x, then the five that template wave 1 (v1.8.0) added:

| Type | What it shows | Slots |
| --- | --- | --- |
| `plate-camera` | A picture under a slow camera (push or pan) | image |
| `app-reveal` | Pull back to the whole picture, onto the app's canvas; the window floats out on a marker; a lead, name and maker | image, take, lead, name, by |
| `feature-card` | One recorded take in a floating window with a zoom panel on the result, its title typed in, keycaps from its event log | title, sub, take |
| `card-wall` | A tilted wall of stills rising out of the floor; how they rise (together, one by one, a ripple, a wave, random), the grid, the camera and the title are params (see Scene params) | title, stills |
| `headline-pills` | A lead line, a typed title and a row of pills | lead, title, pills |
| `terminal-type` | A terminal typing a setup, then a typed title | terminal, title |
| `consent` | The app's consent dialog, the click landing on a marker | backdrop, take, title, title_short, sub |
| `launch-burst` | The backdrop rushing past in layered zooms | image |
| `agent-session` | A recorded agent session sped up: terminal, app window, step chips | backdrop, take, terminal, log, tag |
| `take-card` | A span of a take as a card | title, backdrop, take |
| `export-fan` | Stills fanning out, one per aspect, with labels | backdrop, stills, labels |
| `platform-windows` | The app in a window per platform | title, sub, still, names |
| `headline` | One typed line | title |
| `end-card` | Logo, name, maker, address, licence, and a call to action when `cta` is filled | logo, name, by, url, licence, cta |
| `before-after` | A take's first frame wiped to its last (or two pictures) under one moving line, labelled | title, take, before, after, before_label, after_label |
| `logo-sting` | The logo on a hit with a ring and a halo, the name and maker rising | logo, name, by |
| `lower-third` | A take full frame with an accent bar, a name and a line sliding in and out | take, backdrop, title, sub |
| `step-card` | A numbered step beside its take | title, take |
| `hero-loop` | Stills crossfading in one orbiting card; the last frame meets the first | stills |

Wave 2 (v1.9.0) added twelve more:

| Type | What it shows | Slots |
| --- | --- | --- |
| `countdown` | Numerals counting down on the beat (`params.from`, default 3), then a line | title, sub |
| `quote` | One sentence set big, word by word, its longest word in the accent, who said it | quote, by |
| `stat` | The number in a claim counting up to its value, a label under it | stat, label |
| `split-screen` | Two takes or pictures side by side (stacked in 9:16), labelled | title, left, right, left_label, right_label |
| `device` | A take on the screen of a generic laptop turning slowly | take, image, title |
| `zoom-tour` | One take with the camera on each click and the clicked control's name in a pill | take, title |
| `slide` | A card sliding in, its name under it, page dots for every slide of the film | take, image, title |
| `story-frame` | A take full bleed with progress segments for every frame of the film | take, title |
| `event-card` | An event's name, when and where rising over the backdrop, a pill above; a long title wraps to as many lines as it needs and the date and place sit below its measured height | backdrop, kicker, title, when, where |
| `changelog` | A list of lines rising in with a NEW tag, rolling up when longer than the frame | title, lines |
| `plan-card` | A plan's name, its price, every included line ticked off, a button | plan, price, lines, cta |
| `bumper` | Stills flashing on the beat, then the logo sting | stills, logo, name, by |

Wave 3 (v1.10.0) and the three that follow it (wave 4) added fifteen more:

| Type | What it shows | Slots |
| --- | --- | --- |
| `statement` | One sentence set big, in one of three treatments by its place in the film (a full statement with a rule, a split with a picture, one word at a time on the beat) | text, stills |
| `maker-card` | A portrait in a ringed disc, the maker's name, role and line | portrait, kicker, name, role, line |
| `chapter` | A chapter number in outline, a progress rule, the title and a preview of the take | kicker, title, take |
| `audiogram` | A cover, titles, a waveform driven by the bed's own spectrum, captions lighting word by word, a progress bar | cover, show, title, lines |
| `montage` | One picture per beat, a flash on each bar, a counter, then a line | stills, title |
| `map` | A dotted world (Natural Earth, public domain) flying to a pin with ripples and a card; no pin without coordinates | coords, place, sub |
| `milestones` | A line drawing itself with dated nodes popping in ("date · name" lines) | title, items |
| `family-grid` | A grid of several apps' pictures, one lit at a time with its name | title, apps, names |
| `app-capture` | A take full frame at its native size with a ring on each click and a caption (App Store rules) | take, title |
| `yt-intro` | Pictures sliding in as strips, then a series line and a title on the hit | stills, series, title |
| `end-screen` | A calm 20 s frame with the logo and empty regions for YouTube's end screen elements | logo, name, url, label |
| `ambient-loop` | Colour fields and floating pictures, periodic in the shot's length | stills |
| `credits` | Who made it, every asset's licence and every claim's source from the document, then thank you | name, by, made_label, thanks, logo |
| `bento` | Tiles of different sizes, each a picture with a name chip, assembling and lighting one at a time | title, stills, names |
| `agent-chat` | A chat panel (the request typed, the agent thinking and answering) beside the session at work | take, prompt, reply |
| `type-poster` | Lines of huge type in rows, weights and outlines alternating, colour blocks, rows drifting | lines, title |

Added within version 1 without a wave: `chart` (slots `claim`, `title`, `label`; a claim with `data` drawn as bars with counting numbers that turn into a line, `evidence` setting the label and the dashed target style).

Wave 5 (v2.0.8) added the 37 templates and forty-five scene types below. A list slot (a `list` of strings, or `each` over `info.copy.<key>`) takes one item per entry, and a row such as "title | detail | take" is split on the bar by the type that reads it. Lists, second pictures, the chart-like types and the table are drawn by the FormCut and FormVFX plan; the rest draw their text and pictures only.

| Type | What it shows | Slots |
| --- | --- | --- |
| `annotate` | A frozen frame of a take with a highlighter stroke, circles on its clicks, numbered arrows and the claim with its source | title, claim, take, source |
| `faq` | One question set big, then its answer beside the take, with progress dots; one shot per feature, the nth shot reads the nth question | title, sub, take, questions, answers |
| `use-case` | A rail of pills with the current use filling, its name, a line and the take zoomed to what it does; the nth shot reads the nth name. `params.style: "steps"` draws a solid step badge and "Step n of m" instead of the rail | title, sub, take, names, lines, takes, stills |
| `kinetic` | Word groups slamming in on the beat, skins swapping between three colours, a flash and a counter; the close can cycle a word. `params.split: true` splits a single line at its commas, semicolons and full stops into slammed clauses; `params.takes: true` shows the `stills` one per beat, each named by its `lines` entry and zoomed (`params.max` sets how many, up to 4). Three plain modes skip the slammed skins: `params.stack: true` sets the `lines` as a stack of large rows landing one per two beats, the first word of each in the accent (a single line is split at its commas, semicolons and full stops), with an optional `params.kicker` text above; `params.stat: true` counts the first number in `stat` (else `text`, else the first line) up beside a `label` and prints the source of a claim under it, or the `by` slot, and `params.source: false` hides that row; `params.claim: true` sets the first line as a pull quote under a quotation mark with its source printed beneath | lines, highlight, cycle, title, stills, stat, text, label, by |
| `bar-race` | Bars of a claim's data growing to their values with labels counting up, the subject's bar in the accent, then a source and a takeaway | title, takeaway, source, claim, subject |
| `line-growth` | A curve drawn through a claim's points with annotation cards and the last value counting up | title, label, notes, claim |
| `kpi-tiles` | Up to six tiles, each a claim's last value counting up with a sparkline, one tile lifting at the end | title, tile1 to tile6, focus |
| `milestone-burst` | One number counting up and landing with rings, rays and dots, then a thanks line | stat, label, thanks |
| `compare-table` | Rows of claims against two or three columns, a check or a cross per cell, drawn in turn, then a takeaway | title, takeaway, row1 to row6 |
| `logo-morph` | Shapes assembling a mark that is revealed through a clip of the real logo, then the wordmark | logo, name, by |
| `boot-splash` | A loading bar with stalls and status words, then the mark opening into a take | take, logo, name, status |
| `exit-sting` | The take shrinking into the icon, a sign-off line, an iris closing on the mark and fading to black | take, logo, name, line |
| `title-3d` | The product name as an extruded object under a moving light, the tagline pulled into focus | title, sub |
| `cover-loop` | A looping cover: the mark and name with every motion periodic in the shot, so its last frame meets its first | logo, name |
| `reel-hook` | A vertical hook or payoff line on the stories safe zone, on a hard cut; a payoff (`params.kind` other than hook) with a `cta` shows a call to action pill that springs in at half the scene and holds | title, take, cta |
| `reel-take` | One take full bleed with a caption for a vertical reel | title, take |
| `talking-head` | A speaker video or stand-in with captions lighting by word and b-roll cutaways | speaker, name, role, lines, broll |
| `list-reveal` | A numbered list of tips revealed one by one over stills, then a save call to action | title, items, stills, cta |
| `choice` | Two pictures labelled A and B under a question, a pick and the answer | title, left, right, pics, cleft, cright, left_label, right_label, answer |
| `quote-reel` | One large quote at a time with its name and role and progress dots; each quote gets its own part of the shot | title, quotes |
| `roadmap` | Now, Next and Later lanes of cards, the first Now card pulsing | title, items, note |
| `issue-stack` | Issue cards stacked then fanned, the newest in front, then the subscribe line and address | title, issues, line, url |
| `agenda-list` | A numbered agenda joined by a growing line | title, items |
| `speaker-card` | Speaker cards in a row, list or grid, an initials disc when no photo | title, speakers, speaker_1 to speaker_4 |
| `name-grid` | Names flying into an auto-sized grid, a highlight cycling through the chips, an address pill | title, names, url |
| `logo-grid` | Tiles orbiting in and settling on a ring with wires and travelling pulses from the centre mark | title, names, logos, logo, name |
| `palette` | The style's colours as swatches with their hex codes, the accent lifted | title, colour_void to colour_paint_4 |
| `type-specimen` | The style's typefaces as panels, a stand-in note for a face not installed | title, name, font_display, font_body, font_mono |
| `dont-list` | The style's never lines, or three labelled example lines | title, lines |
| `icon-grid` | A grid of icons assembling from the centre, a few enlarged one at a time with their names, a closing line | icons, names, line |
| `theme-wipe` | Two or three theme pictures revealed by a wipe with a glowing edge, then side by side with their names | first, second, third, names, title |
| `micro-ui` | One drawn micro-interaction chosen by `params.kind` (toggle, button, check, ring) with the white cursor | label |
| `broll-drift` | Panels on a conveyor in depth with parallax, soft focus and bokeh, periodic in the shot | stills, title |
| `transition` | Shape wipes (bars, iris, diagonal) covering the frame, peeling away to a numbered chapter card and closing to black | kicker, names |
| `screenshot-frame` | One capture in a flat generic frame on a tinted ground with a caption | take, title, sub |
| `screenshot-overview` | Up to eight captures in the best grid for the aspect, each with its name | title, stills, names |
| `keynote-lines` | Keynote-paced lines blurring in word by word on a dim drifting ground, or the name tracking in | lines |
| `lit-plate` | A take or picture lit by a cone and an ellipse under a slow push, with a lead word and an optional `name` that resolves beside or under it ("Meet" then the product name; the lead alone also serves a result title such as `info.copy.cli_result_title` in cli-demo); the `row` layout sets the text column left and the take at 0.6 of the width, `stack` and `square` set the text above a taller cropped take | take, image, lead, name |
| `keynote-word` | The longest word or leading number of a feature's title set huge, its sub under it, ticks showing which of how many; a `take` shows its picture lit below | title, sub, take |
| `chapter-tour` | A numbered chapter card with a tilted peek of the take, then a zoom tour with the clicked control's name; a rail of chapters across both | kicker, title, take |
| `cli-session` | A terminal typing each command and its output, scrolling when full; `params.limit` keeps only the first commands | title, commands |
| `keycaps` | Physical keys pressed in turn with an action name and its effect on a take; a combo line is the keys, the action and an optional third field n, the 1-based take shown for that combo, bar separated | title, combos, takes |
| `countdown-beat` | A quiet line, then numerals one per beat ending exactly on the cut, a ring per beat and a short white dip | title |
| `session-card` | A live session's name, date and time and place over a backdrop or a tinted ground, each line fitted and measured so a long title can never overprint the date; a pulsing kicker pill above | backdrop, kicker, title, when, where |
| `signup-card` | A large card with the date and time, where, a pulsing sign-up button and the address; every slot is plain text | title, when, where, url, cta |

Store sizes: a template may list `886:1920` (iPhone, 886x1920) and `3:4` (iPad, 1200x1600) among its aspects, as Apple's app preview specification asks; the Mac preview is `16:9` at 1920x1080.

From v1.8.0 the film output also draws `card-wall` (a floor of cards rising and drifting) and `agent-session` (a terminal typing beside the recorded session), and every `feature-card` after the first alternates with a split layout.

Each type's own numbers (camera framings, moments in a take, which event retitles a card) come from the asset's `hints` or the item's fields, never from the template, because they belong to that one recording.

## Layouts per aspect

A scene may carry `layouts`, an object keyed by aspect (`16:9`, `9:16`, `1:1`, `4:5`, `886:1920`, `3:4`; each key must be one of the template's `aspects`). Each value is a partial `params` object that the resolver merges over the scene's `params` when it builds for that aspect, so the promo document's shot carries plain `params` and an output never sees `layouts`. The key `layout` names the arrangement a scene type draws: `stack` (one column, for tall frames), `row` (side by side, for wide frames) and `square`. A scene type reads the names it knows and treats any other as `row`. With no `layout` the preview picks `stack` for a tall frame and `row` for every other, which is what v2.0.0 drew, so a template without `layouts` builds the same document as before. Merge order is the scene's `params`, then `layouts[aspect]`, then the item's own `wide` and `retitle`.

The preview reads `layout` in `feature-card` and `take-card`, `headline`, `before-after`, `card-wall`, `split-screen`, `slide`, `plan-card`, `app-capture` and `bento`; `square` has its own drawing in `feature-card` (its split form), `before-after`, `card-wall`, `split-screen`, `plan-card` and `bento`, and is drawn as `row` elsewhere. FormCut and FormVFX read only the shot's frames and slots, and size by the document's width and height, so they need no layout.

## Scene params

`scene-params.json` says what every scene type accepts in a scene's `params` and in each `layouts` entry, so an editor can draw real controls and the engine can refuse what a type does not take. It is served as `GET /api/scene-params` and the MCP tool `scene_params` (read-only, `type` narrows it to one scene type).

```json
{ "format": "formpromo-scene-params", "format_version": 1,
  "types": { "card-wall": { "label": "Card wall", "groups": [ { "id": "rise", "label": "Rise", "icon": "rise", "params": [
    { "key": "rise", "label": "How the cards arrive", "kind": "choice", "default": "stagger",
      "options": [ { "value": "together", "label": "Together", "icon": "together" }, { "value": "ripple", "label": "Ripple", "icon": "ripple" } ], "help": "..." },
    { "key": "rise_gap", "label": "Time between cards", "kind": "number", "min": 0, "max": 0.4, "step": 0.01, "unit": "s", "default": 0.05,
      "when": { "key": "rise", "in": ["stagger", "ripple", "wave", "random"] } } ] } ] } } }
```

- `types` holds every scene type the film renderer draws, each built-in template's types among them, with a `label` and its `groups`. A type with nothing to set would have `"groups": []`.
- A group has `id`, `label`, `params` and optionally `icon`, a name from the window's icon set (`rise`, `grid`, `motion`, `type`, `palette`, `text`, `sliders`). A choice option may carry an `icon` too.
- Every param has `key`, `label`, `kind` and `default`, and optionally `help` (one sentence) and `when` (`{ "key": "rise", "in": ["ripple", "wave"] }`: show and apply it only while that other param of the same scene holds one of those values, its default counting).
- Kinds: `choice` (`options`, each `value` and `label`; the value must be one of them), `number` (`min`, `max`, `step`, optional `unit` such as `s`, `px`, `deg`, `Hz`, `x` for a multiplier, `bars`, `frames`; a whole `step` with a whole `min` means a whole number), `toggle` (true or false), `colour` (a hex colour `#rgb` or `#rrggbb`, or a palette name: `accent`, `p1` to `p4`, `ink`, `dim`, `void`, or a name from the kit's palette such as `paint-2`), `text` (a string).
- Defaults are what the scene draws with the key left out, so a template without params renders exactly as before. Pixel lengths are at 1080 pixels on the frame's short side and scale with it.
- Validation: `formpromo template check`, the template editor's Validate, `template_check`, saving or importing a user template, and every build refuse a key the scene's type does not declare and a value of the wrong kind or out of range, naming the place, the key, its label, the type and the range (`scenes/wall/params/rise_gap (Time between cards, card-wall scene): 0.9 is out of range; it takes 0 to 0.4 s`). `layouts` entries are checked the same way. A type missing from the catalogue takes the plain scene's (`generic`) params.
- The schema keeps `params` values to strings, numbers and booleans; a list such as the old `cycle` array is written as text.

Every scene type takes these where its drawing has them:

| Group | Key | What it does | Range, default |
| --- | --- | --- | --- |
| Look | `layout` | The arrangement (`auto`, `row`, `stack`, `square`); `auto` picks stack for a tall frame, row otherwise | auto |
| Look | `text_scale` | Scales every line the scene sets with the word rise (types that use it) | 0.5 to 1.6, 1 |
| Look | `background` | The floor behind the scene: `glow` (two soft colour glows), `wash` (accent from the top), `plain` | glow |
| Look | `glow` | Strength of the glow or wash | 0 to 2, 1 |
| Motion | `profile` | The motion profile for this scene only (`kit`, `calm`, `crisp`, `lively`) | kit |
| Motion | `speed` | Plays the scene's entrances and moves faster or slower; the scene keeps its length | 0.5 to 2, 1 |
| Motion | `push` | The slow push in over the scene (not on the steady types such as loops, stings and kinetic type) | 0 to 3, 1 |
| Motion | `enter` | How the scene arrives from the one before (`auto`, `whip`, `zoom`, `blur`, `dip`, `hard`) | auto |

The card wall takes the most:

| Group | Key | What it does | Range, default |
| --- | --- | --- | --- |
| Rise | `rise` | `together`, `stagger` (one by one), `ripple` (rings spreading from a point), `wave` (a sweep from one side), `random` | stagger |
| Rise | `rise_order` | Stagger order: `rows`, `columns`, `centre` (outward), `diagonal` | rows |
| Rise | `rise_origin` | Ripple origin: `centre`, `top-left`, `top-right`, `bottom-left`, `bottom-right` | centre |
| Rise | `rise_direction` | Wave start side: `left`, `right`, `top`, `bottom` | left |
| Rise | `rise_seed` | Random order seed | 0 to 999, 1 |
| Rise | `rise_gap` | Delay between cards, rings or steps | 0 to 0.4 s, 0.05 |
| Rise | `rise_crest` | Ripple and wave: how far a card lifts past the wall as the crest passes, as a share of the depth | 0 to 1, 0.35 |
| Rise | `rise_delay` | Wait before the first card | 0 to 2 s, 0 |
| Rise | `rise_spring` | Spring speed | 0.5 to 4 Hz, 1.8 |
| Rise | `rise_damping` | Settle (lower overshoots) | 0.3 to 1, 0.8 |
| Rise | `rise_depth` | How far below the wall a card starts | 0 to 800 px, 260 |
| Rise | `rise_fade` | Fade cards in as they rise | true |
| Wall | `columns` | Columns; 0 lets the layout choose (5 wide, 4 square, 3 tall) | 0 to 8, 0 |
| Wall | `rows` | Rows | 1 to 8, 4 |
| Wall | `card_size` | Scales the layout's card width | 0.5 to 2, 1 |
| Wall | `card_gap`, `card_radius` | Gap and corner radius | 0 to 80 px, 26; 0 to 60 px, 14 |
| Wall | `card_shadow` | Shadow strength | 0 to 2, 1 |
| Wall | `card_colour` | Behind a card with no picture | #0d0d10 |
| Wall | `brick` | Offset every second row by half a card | false |
| Wall | `wall_y` | Moves the wall up or down, as a share of the frame height | -0.3 to 0.3, 0 |
| Camera | `tilt_start`, `tilt_end` | Tilt back over the scene | 0 to 80 deg, 58 and 46 |
| Camera | `turn_start`, `turn_end` | Rotation over the scene | -45 to 45 deg, -10 and -6 |
| Camera | `drift`, `drift_direction` | How far and which way the wall travels (`up-right`, `up-left`, `up`, `down`, `right`, `left`) | 0 to 3, 1; up-right |
| Camera | `perspective` | Lower exaggerates depth | 600 to 4000 px, 1600 |
| Title | `title`, `title_size`, `title_position` | Show the title, its size, `top` or `bottom` | true; 0.5 to 1.6, 1; top |

The other type-specific keys (`from` on the countdowns, `max` and `limit` on the lists, `kind` on `micro-ui` and `reel-hook`, `winner` on `choice`, `style` on `use-case` and `keynote-lines`, `number` on `chapter`, `count` and `first_style` on `transition`, the `kinetic` modes, `highlight`, `cycle` and `key` on the type scenes, `click_on` and `short_below_frames` on `consent`) are listed in the file with their ranges. A few keys built-in templates carry for the formvis film timeline (`land_on`, `pulse_on`, `camera_switch_bars`, `span_hint`, `move`, `camera`, `ease_share`) are declared so those templates stay valid; their help says the preview does not read them yet.

FormCut and FormVFX place a card wall as its first still with the title over it and no per-card animation, so they have no card keyframes to carry these params into.

## User templates

A user template is the same document with `"origin": "user"` and, when it was duplicated, `based_on`. FormPromo keeps them apart from the built-in set, under `templates/user/<id>/` in its data folder. One is shared as a `.fptemplate` file: a zip with `template.json` at its root, its `poster.webp`, and a `media/` folder for graphics the template itself owns (never a kit's assets), stored with one fixed date and sorted keys so the same template always makes the same file.
