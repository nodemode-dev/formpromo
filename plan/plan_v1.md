# formvis promo: script, timeline and shot list

Oct 6, 2026 · @Mackinations

A 2:00, 16:9, music-only film that follows the Photon Studio film's four-act shape, recorded from the real formvis 1.63.0 build. Its centrepiece is a real Claude Code session editing formvis over MCP, given 20 seconds. Six answers from you unlock the shoot; they are at the end.

## 1. The reference film

The Photon Studio film runs 2:17 at 1080p30 with no voiceover, cut to a music bed of about 125 BPM whose silence at 1:18 and drop at 1:32 mark the act changes.

| Act | Time | What happens | Music |
| --- | --- | --- | --- |
| I. Cold open | 0:00 to 0:07 | "Photoshop is DEAD" is typed over a desert photo. The camera pulls back: it was a document in the app all along. The window floats in a black void, then "Meet Photon Studio." | Intro, first hit at 0:05 |
| II. Feature parity | 0:08 to 1:17 | "Full Photoshop feature parity." then 14 cards of about 4 s (two bars) each: Layers, Pen and shapes, Layer effects, Adjustment layers, Type, Warp, Liquify, Remove background, Healing and clone, Brushes and gradients, Blend modes, Filters, Keyframe animation, PSD in and out. Ends on a tilted wall of windows: "And everything else." | Steady groove |
| III. AI agents | 1:18 to 2:05 | "Now Photoshop can be used by your AI agents." with six agent icons. Command palette to Settings, Integrations, Codex installed, "MCP connection verified". Hyperspace transition at 1:32. A Codex terminal runs 8 tool calls while the canvas updates, one caption per step. History panel, then three exports fan out (1:1, 16:9, 9:16). | Silence at 1:18, build, loudest section from 1:32 |
| IV. Close | 2:06 to 2:17 | "All platforms supported." (macOS, Windows, Linux), "100% free.", "No premium tier.", logo end card. | Outro |

What makes it work:

- One test image (the desert) runs through every card, so each edit reads as a change rather than a new picture.
- Each card pairs the floating app window with an enlarged copy of the one panel doing the work, plus keycaps (Cmd G, Cmd K) and a visible cursor.
- Titles arrive by typing, scrambling or glitching, and the camera moves continuously instead of cutting.
- The agent act is the payoff: it gets the most time (47 s) and the loudest music.

What we keep: the four acts, the provocation-then-reveal opener, the window-plus-zoom-panel card and an agent act built from real tool calls. What we change: formvis's own near-black UI and orange accent instead of purple, a different plate from your pack on each card, a recorded Claude Code session instead of a mocked terminal, and a consent beat Photon does not have. None of the reference's footage or music is reused; it is a structural reference only.

## 2. What we have

Every one of your 16 assets has a shot, and the formvis build ran here: the features below were opened and exercised, and three issues turned up that matter for the agent act.

| Asset (folder, file) | What it shows | Shot | Use |
| --- | --- | --- | --- |
| MAIN-OPENER, photon-studio-is-dead_v3.png (6720 x 4480) | Neon "PHOTON STUDIO IS DEAD" in a red corridor, a "FORM VIS" mural on the right wall | S01 to S03, C1, C11 | The cold open, then the same picture as a layered formvis document |
| remove-bkgd, pexels-cottonbro-7170768-org.jpg (3500 x 2333) | Astronaut on a dark, smoky backdrop | C2, A5 | Remove background by hand, then the agent's poster |
| remove-bkgd, pexels-cottonbro-7170768.png | Your cut-out | none | The expected result; formvis's own cut-out matched it |
| remove-bkgd, pexels-cottonbro-7170768-replaced-bkgd.png | Astronaut on light trails | A5 | The look the agent's poster aims for |
| remove-bkgd, pexels-markusspiske-1679719.jpg (5760 x 3840) | Light trails on a night road | A4, A5 | The agent act's backdrop and its transition, our version of Photon's hyperspace |
| generative-fill, 901A0032 (896 x 1200) | Rainy street with a "FORM CITY" neon sign | C6 | The Generative Fill result; there is no before image |
| layer-effects, 55C5002A (1376 x 768) | Woman in sunglasses on a concrete deck | C7 | Before |
| layer-effects, C5EE64E7 (1376 x 768) | The same, with a chromatic double exposure and a cyborg overlay | C7 | After; how it was made is not known yet |
| layer-effects, 40BEEA8A (1376 x 768) | Portrait in colour-block light | C9 | Liquify with the Face-Aware sliders |
| storytelling, pexels-eberhardgross-1287083.jpg | Foggy pine forest | C3 | Curves, then a Gradient Map |
| storytelling, pexels-myatezhny39-30171530.jpg | Sunlit street | C4 | Type and Warp Text |
| storytelling, pexels-darya-grey_owl-132130036-29264872.jpg | Carved pumpkins | C5 | The Remove tool |
| storytelling, pexels-lusaya-401107.jpg | Edison bulbs | C8 | Halation, Glow, Grain and a Light Leak |
| storytelling, pexels-lebele-10255956.jpg | Lamppost in purple fog | C10 | Neural filters: Depth Blur, Style Transfer |
| storytelling, pexels-james-lee-932763-2017021.jpg | Lotus on black | C12 | The PSD round trip |
| storytelling, pexels-mikitayo-16566081.jpg | Storefront reflected in rain | C13 | A giant document (optional shot) |

What the build did here (formvis 1.63.0, engine on 8190 and dev frontend on 5190, headless Chromium, CPU only):

| Feature | Result |
| --- | --- |
| Remove Background (U2-Net) on the astronaut | Clean, editable layer mask in 1.8 s |
| Curves, Layer Style, Liquify with Face-Aware sliders, Field Blur, the video timeline, the Assistant panel, Help with ask-the-manual, Preferences | All open and draw correctly |
| MCP server | 50 tools listed. The consent dialog appears. open_file, place_image, move_layer, color_match, add_adjustment, add_text, add_film_layer and set_layer all worked |
| Claude Code 2.1.292 driving formvis | Works only with fix 1 below. With it, Claude Code opened the photo, added the headline and a light leak, looked, saw the headline was clipped and moved it, in 21 s |
| LaMa model for the Remove tool | Download reachable (208 MB), not fetched yet |
| Object Selection (SAM 2.1) | Its model failed its checksum here, so it stays out of the film |

Issues found:

1. Claude Code cannot load formvis's tools. Under protocol 2026-07-28 the tools/list reply lacks ttlMs and cacheScope, which Claude Code 2.1.292 requires ("Invalid result for tools/list"). A test shim that adds the two fields fixed it without touching the repo; the real fix belongs in backend/app/routers/mcp.py.
2. The MCP remove_background reports success but applies nothing. The bridge awaits removeBackground() in frontend/src/app.ts, which computes the mask and then opens the Remove Background dialog to wait for OK. The agent says "Removed the background", the layer has no mask, and the dialog stays on screen.
3. The manual and docs/AGENT_EVALS.md say agents get 39 tools; the code and README say 50. On screen we would say 50.

## 3. The film at a glance

Format: a kinetic feature deck for Acts I, II and IV, with a real workspace tour for the agent act, the same shape as the reference because mirroring it is the brief. The runner-up was one continuous tour across a single canvas; it lost because your assets are organised by feature and the feature tour is what you asked for.

![Timeline: acts, shots and music over 2:00](/home/claude/previz/timeline.png)

The look, in four rules:

- A near-black void (#050506), white Inter Bold titles, and one accent: formvis orange (#f97316) for the title caret, cursor clicks and keycaps. The logo's blue-to-amber paint gradient appears only in Act III and on the end card.
- One transition in Act II: the title types on with an orange caret while the window slides in over 12 frames. Acts change on cuts to black at the music's breakdown and drop; Act IV uses 9-frame dips.
- Each card shows the floating window plus one enlarged panel, cropped from the same 4K frame.
- Where Photon used one desert and a purple starfield, we use a different plate per card and your light-trails photo.

Previz, built from real formvis captures and your assets (not final art; the toasts and labels will be cleaned up):

![S01: the neon sign fills the frame](/home/claude/previz/frame_f1.jpg)

![S02: the camera finds the FORM VIS mural](/home/claude/previz/frame_f2.jpg)

![S03: the same picture as a layered formvis document, floating](/home/claude/previz/frame_f3.jpg)

![C2: Remove background, the real 1.8 s result](/home/claude/previz/frame_f4.jpg)

![A3: the real consent dialog](/home/claude/previz/frame_f5.jpg)

![A5: the tool lines come from a real Claude Code pilot run with a shorter brief](/home/claude/previz/frame_f6.jpg)

![E3: end card, logo and URL to confirm](/home/claude/previz/frame_f7.jpg)

## 4. Script and timeline

27 shots, 3,600 frames at 30 fps, every boundary on a 120 BPM bar (60 frames). There is no voiceover: all copy is on screen. If the chosen track has another tempo, the boundaries move to its beat grid and the order stays.

| # | Start (frame, time) | Frames | Beat | On screen | Transition in |
| --- | --- | --- | --- | --- | --- |
| S01 | 0, 0:00 | 120 | Provocation | No copy. The neon sign fills the frame and flickers on. | From black on the first hit |
| S02 | 120, 0:04 | 120 | The wall answers | No copy. The camera pans right onto the FORM VIS mural. | Continuous camera |
| S03 | 240, 0:08 | 120 | Reveal | "Meet" / "formvis." / "by NodeMode" | Continuous pull-back until the window floats |
| C1 | 360, 0:12 | 120 | Layers | "Layers." Keycap: Cmd G | Title types on with an orange caret; window slides in over 12 frames |
| C2 | 480, 0:16 | 180 | Remove background | "Remove background." | Same as C1 |
| C3 | 660, 0:22 | 120 | Adjustment layers | "Adjustment layers." | Same |
| C4 | 780, 0:26 | 120 | Type | "Type." retyped as "Warp." | Same |
| C5 | 900, 0:30 | 120 | Remove | "Remove anything." Sub: "On your computer. No key, no cost." | Same |
| C6 | 1020, 0:34 | 120 | Generative Fill | "Generative Fill." | Same |
| C7 | 1140, 0:38 | 120 | Layer effects | "Layer effects." | Same |
| C8 | 1260, 0:42 | 120 | Film looks | "Film looks." | Same |
| C9 | 1380, 0:46 | 120 | Liquify | "Liquify." | Same |
| C10 | 1500, 0:50 | 120 | Neural filters | "Neural filters." Sub: "On your machine." | Same |
| C11 | 1620, 0:54 | 120 | Animation | "Keyframes. Video out." | Same |
| C12 | 1740, 0:58 | 60 | PSD | "PSD in. PSD out." | Same |
| C13 | 1800, 1:00 | 60 | Scale (optional) | "600 megapixels. 4 GB of memory." | Same |
| C14 | 1860, 1:02 | 180 | Breadth | "And everything else." | Windows tilt into a wall; cut to black on the downbeat |
| A1 | 2040, 1:08 | 120 | The turn | Small: "formvis works with". Large: "your AI agents." Icons: Claude Code, Codex, Cursor. | From black, in the breakdown |
| A2 | 2160, 1:12 | 120 | Connect | A terminal types the one-line setup, then "50 tools." | Type-on |
| A3 | 2280, 1:16 | 120 | Consent | "You stay in control." Sub: "Every agent edit is one undoable step. Anything that costs money asks first." | Cursor clicks Allow on the beat |
| A4 | 2400, 1:20 | 60 | Launch | No copy. Light trails rush past the camera. | Light-trail streak, on the drop |
| A5 | 2460, 1:22 | 600 | The agent at work | The brief typed into Claude Code. Step chips: Cut out, New backdrop, Light matched, Headline, Light leak, Motion, Exported. Corner tag: "Real session, sped up". | Continuous; the camera favours terminal or canvas on bar lines |
| A6 | 3060, 1:42 | 120 | Undo | "Every edit is a step you can undo." | Push into the History panel |
| A7 | 3180, 1:46 | 120 | Payoff | "1:1, Instagram" / "16:9, X" / "9:16, Stories" | The three exports fan out in space |
| E1 | 3300, 1:50 | 120 | Where it runs | "Runs where you work." Browser, Desktop, NodeMode | Dip to black, 9 frames |
| E2 | 3420, 1:54 | 60 | Price | "Free. Open source." | Dip to black, 9 frames |
| E3 | 3480, 1:56 | 120 | End card | Logo, "formvis", "by NodeMode", the URL | Holds 60 frames, fades on the last note |

The agent act (A1 to A7) runs 42 s and A5 alone runs 20 s, five times a feature card: that is the one thing that is hard to explain in text and obvious in motion.

## 5. Blocking and capture

Every shot is the real app doing the real edit; nothing in the window is mocked. Status: Verified here means I ran it in this build, To rehearse means the feature opened but the exact move is not scripted yet, Needs your input is blocked on a question in section 7.

| # | What formvis does on camera | Framing | Asset | Status |
| --- | --- | --- | --- | --- |
| S01 | The Neon layer carries an Outer Glow and its opacity is keyed in formvis's own timeline, so the flicker is rendered by formvis (revealed in C11) | Full bleed, slow 4% push-in | Opener | To rehearse |
| S02 | Same picture; the move from sign to mural is a camera move in the edit | Full bleed pan right | Opener | Verified here |
| S03 | The opener as a layered document (Corridor, Neon, Mural), fit to window; built and captured already | Window floats in the void, floor reflection, text left | Opener | Verified here |
| C1 | Select the Neon and Mural rows, Cmd G puts them in a folder, the Neon eye toggles off and on | Window left, Layers panel enlarged right | Opener | To rehearse |
| C2 | Layer, Remove Background, OK: the mask lands on the checkerboard and the cut-out floats out as the zoom panel | Window left, cut-out right | Astronaut | Verified here |
| C3 | New Curves layer, the cursor drags an S-curve, then a Gradient Map turns the fog teal | Window left, curve graph enlarged right | Forest | To rehearse |
| C4 | Type tool types "Golden hour." at 4 frames a letter, the font changes in Character, Warp Text bends it | Window, Character panel enlarged | Sunlit street | To rehearse |
| C5 | Remove tool (J) brushed over one small pumpkin; LaMa fills it in one step | Window, before and after strip below | Pumpkins | To rehearse |
| C6 | Marquee over the original sign, Edit, Generative Fill, prompt "neon sign that reads FORM CITY" | Window, prompt field enlarged | FORM CITY | Needs your input |
| C7 | The after look built from layers (blend modes, a Motion Blur copy, gradient overlay, layer styles), only if that is how it was made. Fallback: chrome "FORM VIS" type with Bevel and Emboss, Gradient Overlay and Outer Glow | Window, Layer Style enlarged | Woman, before and after | Needs your input |
| C8 | Halation, Glow and Grain (ISO 800) adjustment layers, then a Light Leak and a Frame film layer; the bulbs bloom step by step | Window, Layers panel stack enlarged | Bulbs | To rehearse |
| C9 | Filter, Liquify, Find faces, Smile and Eye Size nudged slightly; the preview follows | Liquify dialog full frame | Colour-block portrait | To rehearse |
| C10 | Neural Filters: Depth Blur focuses on the lamp, then a Style Transfer preset | Gallery dialog full frame | Lamppost | To rehearse |
| C11 | Back on the opener: the timeline shows the Neon opacity keys behind S01, the playhead scrubs, Render Video | Window with timeline, keys enlarged | Opener | To rehearse |
| C12 | Export PSD of a layered lotus composite, reopen it, layers intact | Save dialog, then the reopened Layers panel | Lotus | To rehearse |
| C13 | A 30,000 x 20,000 document; the status bar reads its size; deep zoom from fit to 100% | Window full frame | Storefront | Needs your input |
| C14 | 12 to 16 windows of features not shown above: CMYK channels, Lab, 32-bit HDR, Vanishing Point, Perspective Warp, Puppet Warp, Place 3D Model, Content-Aware Scale, Actions and Batch, Plugins, ComfyUI, Send to NodeMode, Develop, Pen paths, Help | Tilted wall, slow drift | All plates | To rehearse |
| A1 | Motion graphics with the agents' official icons | Centred type | None | To rehearse |
| A2 | The setup line from Preferences, Plugins: claude mcp add --transport http formvis http://127.0.0.1:8190/mcp, then /mcp shows formvis with 50 tools | Terminal full frame | None | Needs your input |
| A3 | The real consent dialog; the cursor clicks Allow | Dialog enlarged over the blurred light trails | Light trails | Verified here |
| A4 | Radial streak on the light-trails photo | Full bleed | Light trails | Verified here |
| A5 | A real Claude Code 2.1.292 session given the brief; the formvis window is recorded throughout; the terminal panel is drawn from the session's own log, every line real, time compressed | Terminal left, window right, step chips under the canvas | Astronaut, light trails | Needs your input |
| A6 | The History panel lists each agent step; Cmd Z steps back one and forward again | History panel enlarged | The poster | To rehearse |
| A7 | The agent's three exports (crop or canvas size, then export_image) | Three floating cards | The poster | To rehearse |
| E1 | Three windows: a browser tab, the desktop app, formvis inside NodeMode | Three windows in a row | The poster | Needs your input |
| E2 | Type only | Centred | None | Needs your input |
| E3 | The logo and URL | Centred | Logo file | Needs your input |

How it gets recorded:

- Frame-stepped 4K capture. Playwright drives the real app at 1920 x 1080 with a device scale of 2, so every frame is a 3840 x 2160 PNG. Each drag, slider move and keystroke is split into per-frame steps with a screenshot after each, so motion lands at exactly 30 fps however slow this CPU-only machine is (1.46 s per 4K frame measured, about an hour per 2,400 frames, shots in parallel).
- Waits for processing (Remove Background, LaMa, renders) are cut straight to the result; the edit itself is never faked.
- The cursor is a macOS-style arrow drawn into the page along the scripted path, since headless screenshots draw none. Keycaps and step chips are added in the edit.
- Zoom panels are crops of the same 4K frames, so they always match the window.
- Floating windows, reflections, camera moves and titles are built in your editor platform, or rendered frame by frame from an HTML timeline if you prefer.
- Before capture: layers renamed from file names, agent toasts cleared outside Act III, one panel layout throughout.
- Handed to the editor: a folder per shot (PNG sequence, cursor path, notes), the A5 session log, and an edit decision list with in and out frames.

## 6. Claims and rights

Most on-screen claims trace to the repo or to what ran here; the desktop and NodeMode claims do not yet, and the music and four images need clearing.

| On-screen claim | Shot | Source | Status |
| --- | --- | --- | --- |
| "Meet formvis." / "by NodeMode" | S03, E3 | The app's home screen reads "formvis by NodeMode" | Fine |
| "50 tools." | A2 | tools/list returned 50 in 1.63.0; README agrees, the manual says 39 | Fine; the manual needs updating |
| Claude Code, Codex, Cursor | A1 | README. Claude Code ran here (with fix 1); Codex and Cursor were not tested | Check Codex and Cursor on your machine |
| "Every agent edit is one undoable step. Anything that costs money asks first." | A3 | The consent dialog's own wording | Fine |
| "On your computer. No key, no cost." | C5, C10 | README, local generation; LaMa and the neural filter models run on the CPU | Fine once the models download |
| "PSD in. PSD out." | C12 | README, Photoshop files | Confirm the round trip in rehearsal |
| "600 megapixels. 4 GB of memory." | C13 | CHANGELOG 1.63.0, 3 Oct 2026; not reproduced here | Your call: keep or cut |
| Desktop app on macOS, Windows and Linux | E1, E3 | README, Status: desktop bundles are untested and the desktop workflow has not run | Blocked until a build runs on each OS |
| formvis inside NodeMode | E1 | README: the host side of the portal message is not confirmed | Confirm |
| "Free. Open source." | E2 | LICENSE, GPL-3.0 | Fine; Generative Fill through fal bills the user's own key |
| "Photon Studio is dead" | S01 | Your opener image | A comparative claim naming a real competitor; worth a legal look before paid placement |

Rights to clear:

- Music: the reference track cannot be reused. The plan wants a licensed track of about 120 to 128 BPM with a breakdown and a drop.
- The nine Pexels photos (and your two cut-outs made from one): free for commercial use, but the Pexels licence bars implying that the people shown endorse the product or showing them in a bad light. That touches the astronaut and C9's Liquify, which stays subtle.
- The opener, the FORM CITY image and the three layer-effects images: source and licence unknown to me.
- Agent icons: Anthropic, OpenAI and Anysphere (Cursor) trademarks, used only to say formvis works with them, from each brand's official assets.
- Fonts: Inter and JetBrains Mono, both SIL Open Font License.

## 7. Open questions

Six answers unlock the shoot; until then I would capture only the shots marked Verified here or To rehearse.

- [ ] Runtime and cuts: is a 2:00, 16:9 master right? Do you also want a 60 s cut and a 9:16 vertical later?
- [ ] Music: which licensed track? Its tempo sets the grid; without one I keep the 120 BPM placeholders.
- [ ] Generative Fill (C6) and Layer effects (C7): how were the FORM CITY and cyborg images made? If in formvis, send the layered .fmv or .psd files and the original street photo. A live Generative Fill on camera also needs a fal key, or that shot runs on your own Krea 2 machine.
- [ ] Agent act: will you ship the two fixes in section 2 (the list cache fields and remove_background applying without its dialog), or should I patch only my capture copy and say so? Keep the astronaut poster as the brief?
- [ ] End card and claims: which logo (the app's paint-roller mark or the orange pencil in assets/), which URL (github.com/nodemode-ai/formvis?), can we say macOS, Windows and Linux, is there any paid tier, and keep or cut C13?
- [ ] Opener: keep naming Photon Studio, given the comparative-claim note in section 6?
