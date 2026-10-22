# formvis promo: script, timeline and shot list

Oct 7, 2026 · @Mackinations

Three cuts (a 2:19 master, 67 seconds and 26 seconds), each cut to all four of your tracks: 12 versions, 16:9, music only. Every shot is recorded from formvis itself. The agent act is a real Claude Code session, which now runs end to end on formvis with the fixes in bug-bounty.md. Two small questions remain at the end.

## 1. Decisions

| Question | Your answer | What it changes |
| --- | --- | --- |
| Runtime and cuts | 2:19 master, a 67 s cut and a 26 s cut, 16:9, no verticals | 4,170, 2,010 and 780 frames at 30 fps |
| Music | Your four tracks, cleared because you made them; every cut with every track | 12 versions; each one's cuts sit on its own track's bars |
| Generative Fill (C6) | Cut the FORMs out, lasso the empty areas, run for 3 seconds, fill with the finished image, prompt as given | The shot is staged inside formvis's real Generative Fill dialog; see C6 in section 8 |
| The bugs | A separate bug-bounty.md with the patches | Delivered. The shoot runs on the patched build |
| Logo | The repo mark in the previz end card | The app's paint-roller tile (frontend/public/favicon.svg) |
| Opener | Keep "Photon Studio is dead" | Kept as is |

Defaults I took, cheap to change: the end card URL is github.com/nodemode-ai/formvis (the README's clone URL), and the agent's brief stays the astronaut poster.

## 2. The reference film

The Photon Studio film runs 2:17 at 1080p30 with no voiceover, cut to a music bed of about 125 BPM whose silence at 1:18 and drop at 1:32 mark the act changes.

| Act | Time | What happens | Music |
| --- | --- | --- | --- |
| I. Cold open | 0:00 to 0:07 | "Photoshop is DEAD" is typed over a desert photo. The camera pulls back: it was a document in the app all along. The window floats in a black void, then "Meet Photon Studio." | Intro, first hit at 0:05 |
| II. Feature parity | 0:08 to 1:17 | "Full Photoshop feature parity." then 14 cards of about 4 s (two bars) each, ending on a tilted wall of windows: "And everything else." | Steady groove |
| III. AI agents | 1:18 to 2:05 | "Now Photoshop can be used by your AI agents." Settings, Codex installed, "MCP connection verified". Hyperspace transition at 1:32. A Codex terminal runs 8 tool calls while the canvas updates, then three exports fan out. | Silence at 1:18, build, loudest section from 1:32 |
| IV. Close | 2:06 to 2:17 | "All platforms supported.", "100% free.", "No premium tier.", logo end card | Outro |

What we keep: the four acts, the provocation-then-reveal opener, the window-plus-zoom-panel card and an agent act built from real tool calls. What we change: formvis's own near-black UI and orange accent, a different plate from your pack on each card, a recorded Claude Code session instead of a mocked terminal, and a consent beat Photon does not have. None of the reference's footage or music is reused.

## 3. What we have

Every asset has a shot, and the build was exercised here. With the patches, everything the film shows ran in this build except the Generative Fill result, which is staged as you asked.

| Asset (folder, file) | What it shows | Shot | Use |
| --- | --- | --- | --- |
| MAIN-OPENER, photon-studio-is-dead_v3.png (6720 x 4480) | Neon "PHOTON STUDIO IS DEAD" in a red corridor, a "FORM VIS" mural on the right wall | S01 to S03, C1, C11 | The cold open, then the same picture as a layered formvis document |
| remove-bkgd, pexels-cottonbro-7170768-org.jpg (3500 x 2333) | Astronaut on a dark, smoky backdrop | C2, A5 | Remove background by hand, then the agent's poster |
| remove-bkgd, pexels-cottonbro-7170768.png | Your cut-out | none | The expected result; formvis's own cut-out matched it |
| remove-bkgd, pexels-cottonbro-7170768-replaced-bkgd.png | Astronaut on light trails | A5 | The look the agent's poster aims for, and got |
| remove-bkgd, pexels-markusspiske-1679719.jpg (5760 x 3840) | Light trails on a night road | A4, A5 | The agent act's backdrop and its transition |
| generative-fill, 901A0032 (896 x 1200) | Rainy street with "FORM CITY" and "FORM FORM" in neon | C6 | Its three FORMs are cut out for the fill to put back |
| layer-effects, 55C5002A (1376 x 768) | Woman in sunglasses on a concrete deck | C7 | The photo the layer effects are built on |
| layer-effects, C5EE64E7 (1376 x 768) | The same, with a chromatic double exposure and a cyborg overlay | C7 | Open question 2 |
| layer-effects, 40BEEA8A (1376 x 768) | Portrait in colour-block light | C9 | Liquify with the Face-Aware sliders |
| storytelling, pexels-eberhardgross-1287083.jpg | Foggy pine forest | C3 | Curves, then a Gradient Map |
| storytelling, pexels-myatezhny39-30171530.jpg | Sunlit street | C4 | Type and Warp Text |
| storytelling, pexels-darya-grey_owl-132130036-29264872.jpg | Carved pumpkins | C5 | The Remove tool |
| storytelling, pexels-lusaya-401107.jpg | Edison bulbs | C8 | Halation, Glow, Grain and a Light Leak |
| storytelling, pexels-lebele-10255956.jpg | Lamppost in purple fog | C10 | Neural filters: Depth Blur, Style Transfer |
| storytelling, pexels-james-lee-932763-2017021.jpg | Lotus on black | C12 | The PSD round trip |
| storytelling, pexels-mikitayo-16566081.jpg | Storefront reflected in rain | C13 | A giant document |

What the build did here (formvis 1.63.0 plus the five patches, engine on 8190, dev frontend on 5190, headless Chromium, CPU only):

| Feature | Result |
| --- | --- |
| Remove Background (U2-Net) on the astronaut | Clean, editable layer mask in 1.8 s |
| Curves, Layer Style, Liquify with Face-Aware sliders, Field Blur, the video timeline, the Assistant, Help, Preferences | All open and draw correctly |
| Local models for the film: LaMa (Remove tool), YuNet (Face-Aware Liquify), Depth Anything (Depth Blur) | Downloaded and ready |
| Claude Code 2.1.292 driving formvis, the full poster brief | Done in 136 s: opened the trails, placed the astronaut by path, cut her out, matched her light, headline, light leak, a 1 s fade-in on a timeline, three exports |
| Object Selection (SAM 2.1) | Its model failed its checksum here, so it stays out of the film |

## 4. The music

All four tracks are fixed-tempo with clean drops and at least one near-silent break, so each can carry every cut. I read them by analysis (tempo, bars, loudness and section changes), not by ear; the 12 music beds are attached so you can hear every edit before the picture exists.

| Track | Tempo, length | Shape | How the 2:19 master uses it |
| --- | --- | --- | --- |
| graphite-run | 120 BPM, 2:20.1 | 16 s intro, drop at 0:16, quieter middle, 2 s of near silence at 1:34, biggest drop at 1:36, outro from 2:08 | Whole track, last second trimmed. Its shape matches the film almost exactly |
| open-horizon | 120 BPM, 2:29.4 | 17.6 s intro, drop at 0:17.6, breaks at 1:04 and 1:52, biggest drop at 1:53.6, loud to 2:23.6, short tail | Starts 9.6 s in, so the cold open is 8 s; the end card rides the last loud bar into the tail |
| precision-velocity | 124 BPM, 2:24.9 | 17 s intro, drop at 0:17, break at 1:02, its biggest section early (1:03.5 to 1:54), stutters, quiet outro from 2:05 | Two music edits move the break later: the second half of the first groove plays twice, and 8 bars come out of the long loud section. Four cards drop (Type, Liquify, PSD, 600 MP) and the agent gets 29 s |
| the-snap-point | 124 BPM, 2:26.4 | 23 s ambient intro with no drums, drop at 0:23.3, break at 0:54, a 1.5 s silence at 1:42.6, biggest drop at 1:44.1, outro from 2:15 | Starts 7.4 s in, where the intro's swell begins; no edits |

The 67 s and 26 s cuts are three pieces of each track joined on bar lines: into the first drop, the break into the biggest drop, and the ending. Every join has a 40 ms crossfade and lands in matching harmony (similarity 0.87 to 1.00). All 12 beds are mastered to -14 LUFS with peaks at -1 dBFS, the level Instagram and Reddit play at.

![The 12 versions: every shot on its own track's bars; dashed lines are the first drop and the biggest drop](/home/claude/previz/versions.png)

## 5. The film at a glance

Format: a kinetic feature deck for Acts I, II and IV, with a real workspace tour for the agent act. The runner-up was one continuous tour across a single canvas; it lost because your assets are organised by feature and the feature tour is what you asked for.

The look, in four rules:

- A near-black void (#050506), white Inter Bold titles, and one accent: formvis orange (#f97316) for the title caret, cursor clicks and keycaps. The logo's blue-to-amber paint gradient appears only in Act III and on the end card.
- One transition in Act II: the title types on with an orange caret while the window slides in over 12 frames. Acts change on cuts to black at the music's break and drop; Act IV uses 9-frame dips.
- Each card shows the floating window plus one enlarged panel, cropped from the same 4K frame.
- The three moments that carry each version sit on its music: "Meet formvis." on the first drop, the click on Allow in the silence, and the agent's launch on the biggest drop.

Previz, built from real formvis captures and your assets (not final art; toasts and labels are cleaned up in the shoot):

![S01: the neon sign fills the frame](/home/claude/previz/frame_f1.jpg)

![S02: the camera finds the FORM VIS mural](/home/claude/previz/frame_f2.jpg)

![S03: the same picture as a layered formvis document, floating](/home/claude/previz/frame_f3.jpg)

![C2: Remove background, the real 1.8 s result](/home/claude/previz/frame_f4.jpg)

![A3: the real consent dialog](/home/claude/previz/frame_f5.jpg)

![A5: the real Claude Code session; the brief and every tool line are from the run (paths shortened)](/home/claude/previz/frame_f6.jpg)

![A7: the three files the agent exported, as it made them](/home/claude/previz/frame_f8.jpg)

![E3: the end card with the app's own mark](/home/claude/previz/frame_f7.jpg)

## 6. The 2:19 master

27 shots, 4,170 frames. Times below are the graphite-run version; the other three tracks keep the same shots and order with their own timings (table after). There is no voiceover: all copy is on screen.

| # | Start | Length | Beat | On screen | Transition in |
| --- | --- | --- | --- | --- | --- |
| S01 | 0:00 | 8.0 s | Provocation | No copy. The neon sign fills the frame and flickers on. | From black on the first sound |
| S02 | 0:08 | 6.0 s | The wall answers | No copy. The camera pans right onto the FORM VIS mural. | Continuous camera |
| S03 | 0:14 | 6.0 s | Reveal | "Meet" / "formvis." / "by NodeMode", landing on the drop at 0:16 | Continuous pull-back until the window floats |
| C1 | 0:20 | 4.0 s | Layers | "Layers." Keycap: Cmd G | Title types on with an orange caret; window slides in over 12 frames |
| C2 | 0:24 | 6.0 s | Remove background | "Remove background." | Same as C1 |
| C3 | 0:30 | 4.0 s | Adjustment layers | "Adjustment layers." | Same |
| C4 | 0:34 | 4.0 s | Type | "Type." retyped as "Warp." | Same |
| C5 | 0:38 | 4.0 s | Remove | "Remove anything." Sub: "On your computer. No key, no cost." | Same |
| C6 | 0:42 | 8.0 s | Generative Fill | "Generative Fill." The prompt is the on-screen copy. | Same |
| C7 | 0:50 | 4.0 s | Layer effects | "Layer effects." | Same |
| C8 | 0:54 | 4.0 s | Film looks | "Film looks." | Same |
| C9 | 0:58 | 4.0 s | Liquify | "Liquify." | Same |
| C10 | 1:02 | 4.0 s | Neural filters | "Neural filters." Sub: "On your machine." | Same |
| C11 | 1:06 | 4.0 s | Animation | "Keyframes. Video out." | Same |
| C12 | 1:10 | 2.0 s | PSD | "PSD in. PSD out." | Same |
| C13 | 1:12 | 2.0 s | Scale | "600 megapixels. 4 GB of memory." | Same |
| C14 | 1:14 | 6.0 s | Breadth | "And everything else." | Windows tilt into a wall; cut to black on the downbeat |
| A1 | 1:20 | 4.0 s | The turn | Small: "formvis works with". Large: "your AI agents." Icons: Claude Code, Codex, Cursor. | From black |
| A2 | 1:24 | 4.0 s | Connect | A terminal types the one-line setup, then "50 tools." | Type-on |
| A3 | 1:28 | 8.0 s | Consent | "You stay in control." Sub: "Every agent edit is one undoable step. Anything that costs money asks first." The cursor clicks Allow at 1:34, in the silence. | Cut |
| A4 | 1:36 | 2.0 s | Launch | No copy. Light trails rush past the camera. | Light-trail streak, on the biggest drop |
| A5 | 1:38 | 22.0 s | The agent at work | The brief typed into Claude Code. Step chips: Cut out, New backdrop, Light matched, Headline, Light leak, Fade-in, Exported. Corner tag: "Real session, sped up". | Continuous; the camera favours terminal or canvas on bar lines |
| A6 | 2:00 | 4.0 s | Undo | "Every edit is a step you can undo." | Push into the History panel |
| A7 | 2:04 | 4.0 s | Payoff | "1:1, Instagram" / "16:9, X" / "9:16, Stories" | The three exports fan out |
| E1 | 2:08 | 4.0 s | Where it runs | "Runs where you work." Open question 1 | Dip to black, 9 frames |
| E2 | 2:12 | 2.0 s | Price | "Free. Open source." | Dip to black, 9 frames |
| E3 | 2:14 | 5.0 s | End card | The paint-roller mark, "formvis", "by NodeMode", github.com/nodemode-ai/formvis | Holds; the mark pulses on the last hit at 2:16 |

The same master on each track:

| Track | "Meet formvis." on the drop | Feature cards | Turn (A1) | Allow, in the silence | Launch | Agent session (A5) | Close (E1) | End card |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| graphite-run | 0:16.0 | 0:20 to 1:20, all 14 | 1:20.0 | 1:34.0 | 1:36.0 | 22.0 s | 2:08.0 | 2:14.0 |
| open-horizon | 0:08.0 | 0:12 to 1:26, all 14; C2, C3, C6, C7, C8, C11 and C14 each get a bar more | 1:26.0 | 1:42.0 | 1:44.0 | 16.0 s | 2:10.0 | 2:14.0 |
| precision-velocity | 0:13.5 | 0:17 to 1:00, ten (no Type, Liquify, PSD or 600 MP) | 1:00.0 | 1:13.5 | 1:15.5 | 29.0 s | 1:56.1 | 2:05.8 |
| the-snap-point | 0:15.9 | 0:20 to 1:24, all 14; C2, C6 and C14 each get a bar more | 1:23.6 | 1:35.2 | 1:36.7 | 21.3 s | 2:07.7 | 2:13.5 |

The agent's real session took 136 s, so A5 plays it at about 5 to 8 times speed depending on the track. Every tool line in the terminal is from the run.

## 7. The 67-second and 26-second cuts

The 67 s cut keeps one beat from each act and the whole agent payoff; the 26 s cut is the hook, three cards, the agent and the end card. Times are graphite-run; the 124 BPM tracks run about 3% tighter, and precision-velocity's 67 s cut drops C4.

| # | 67 s cut | 26 s cut | On screen |
| --- | --- | --- | --- |
| S01 | 0:00, 2 s | 0:00, 2 s | The neon sign |
| S03 | 0:02, 4 s: pan, pull back, "Meet formvis." on the drop at 0:04 | 0:02, 2 s: "Meet formvis." on the drop | "Meet formvis." |
| C2 | 0:06, 4 s | 0:04, 2 s | "Remove background." |
| C6 | 0:10, 6 s: lasso, prompt, the full 3 s run | 0:06, 2 s: prompt, Generate, then the last moment of the run and the reveal | "Generative Fill." |
| C3, C4, C8, C9, C10, C11 | 0:16 to 0:28, 2 s each | C8 only, 0:08, 2 s | Their titles |
| C14 | 0:28, 4 s | none | "And everything else." |
| A1 | 0:32, 2 s | none | "your AI agents." |
| A3 | 0:34, 6 s: Allow in the silence at 0:38 | 0:10, 2 s: "Your AI agent edits it." Allow in the silence | Consent |
| A5 | 0:40, 12 s, launching on the drop | 0:12, 8 s | The agent at work, sped up |
| A7 | 0:52, 4 s | none | The three exports |
| E2 | 0:56, 4 s | 0:20, 2 s | "Free. Open source." |
| E3 | 1:00, 7 s | 0:22, 4 s | End card |

Frame-accurate timelines for all 12 versions are in the music-beds bundle (all_versions_shot_timings.csv), one row per shot.

## 8. Blocking and capture

Every shot is the real app doing the edit, on the patched build; the one staged result is C6's fill, as you asked. Status: Verified here means I ran it in this build; To rehearse means the feature works here but the exact move is not scripted yet.

| # | What formvis does on camera | Framing | Asset | Status |
| --- | --- | --- | --- | --- |
| S01 | The Neon layer carries an Outer Glow and its opacity is keyed in formvis's own timeline, so the flicker is rendered by formvis (shown in C11) | Full bleed, slow 4% push-in | Opener | To rehearse |
| S02 | Same picture; the move from sign to mural is a camera move in the edit | Full bleed pan right | Opener | Verified here |
| S03 | The opener as a layered document (Corridor, Neon, Mural), fit to window | Window floats in the void, floor reflection, text left | Opener | Verified here |
| C1 | Select the Neon and Mural rows, Cmd G puts them in a folder, the Neon eye toggles off and on | Window left, Layers panel enlarged right | Opener | To rehearse |
| C2 | Layer, Remove Background, OK: the mask lands on the checkerboard and the cut-out floats out as the zoom panel | Window left, cut-out right | Astronaut | Verified here |
| C3 | New Curves layer, the cursor drags an S-curve, then a Gradient Map turns the fog teal | Window left, curve graph enlarged right | Forest | To rehearse |
| C4 | Type tool types "Golden hour." at 4 frames a letter, the font changes in Character, Warp Text bends it | Window, Character panel enlarged | Sunlit street | To rehearse |
| C5 | Remove tool (J) brushed over one small pumpkin; LaMa fills it in one step | Window, before and after strip below | Pumpkins | To rehearse |
| C6 | Starts with the three FORMs cut out (checkerboard holes). Lasso (L) draws round the holes with Shift to add, Edit, Generative Fill, the prompt fill in the empty areas with "FORM" in the correct style and perspectives types in, Generate, 3 s of formvis's own progress, and the fill lands as a masked layer. The fill is your finished image, served to the dialog by a stand-in model | Window, the prompt field enlarged, then the sign enlarged | FORM CITY | To rehearse |
| C7 | The look built live from layers on the before photo: a Motion Blur copy in Screen, a pink-to-blue gradient in Color, Outer Glow (open question 2) | Window, Layer Style enlarged | Woman | To rehearse |
| C8 | Halation, Glow and Grain (ISO 800) adjustment layers, then a Light Leak and a Frame film layer; the bulbs bloom step by step | Window, Layers panel stack enlarged | Bulbs | To rehearse |
| C9 | Filter, Liquify, Find faces, Smile and Eye Size nudged slightly; the preview follows | Liquify dialog full frame | Colour-block portrait | To rehearse |
| C10 | Neural Filters: Depth Blur focuses on the lamp, then a Style Transfer preset | Gallery dialog full frame | Lamppost | To rehearse |
| C11 | Back on the opener: the timeline shows the Neon opacity keys behind S01, the playhead scrubs, Render Video | Window with timeline, keys enlarged | Opener | To rehearse |
| C12 | Export PSD of a layered lotus composite, reopen it, layers intact | Save dialog, then the reopened Layers panel | Lotus | To rehearse |
| C13 | A 30,000 x 20,000 document; the status bar reads its size; deep zoom from fit to 100% | Window full frame | Storefront | To rehearse |
| C14 | 12 to 16 windows of features not shown above: CMYK channels, Lab, 32-bit HDR, Vanishing Point, Perspective Warp, Puppet Warp, Place 3D Model, Content-Aware Scale, Actions and Batch, Plugins, ComfyUI, Send to NodeMode, Develop, Pen paths, Help | Tilted wall, slow drift | All plates | To rehearse |
| A1 | Motion graphics with the agents' official icons | Centred type | None | To rehearse |
| A2 | The setup line from Preferences, Plugins: claude mcp add --transport http formvis http://127.0.0.1:8190/mcp, then /mcp lists formvis with 50 tools | Terminal full frame | None | Verified here |
| A3 | The real consent dialog; the cursor clicks Allow | Dialog enlarged over the blurred light trails | Light trails | Verified here |
| A4 | Radial streak on the light-trails photo | Full bleed | Light trails | Verified here |
| A5 | A real Claude Code 2.1.292 session given the brief; the formvis window is recorded throughout; the terminal panel is drawn from the session's own log, every line real, time compressed | Terminal left, window right, step chips under the canvas | Astronaut, light trails | Verified here |
| A6 | The History panel lists each agent step; Cmd Z steps back one and forward again | History panel enlarged | The poster | To rehearse |
| A7 | The agent's three exports: 3840 x 3840, 5760 x 3240 and 2160 x 3840 | Three floating cards | The poster | Verified here |
| E1 | Windows showing where formvis runs (open question 1) | Windows in a row | The poster | To rehearse |
| E2 | Type only | Centred | None | Verified here |
| E3 | The paint-roller mark and the URL | Centred | favicon.svg | Verified here |

The agent's brief, word for word (the file paths are shortened on screen):

> In formvis, make a launch poster from the astronaut photo: cut the astronaut out, put her on the light-trails road, match her light to the scene, add the headline FORMVIS and a magenta light leak, fade the headline in over the first second on a short timeline, then export the poster for Instagram (1:1), X (16:9) and Stories (9:16). Keep every step editable.

How it gets recorded:

- Frame-stepped 4K capture. Playwright drives the real app at 1920 x 1080 with a device scale of 2, so every frame is a 3840 x 2160 PNG. Each drag, slider move and keystroke is split into per-frame steps with a screenshot after each, so motion lands at exactly 30 fps however slow this CPU-only machine is (1.46 s per 4K frame measured).
- Each shot is captured once at its longest length across the 12 versions, then trimmed per version.
- Waits for processing are cut straight to the result, except C6's 3-second run, which stays in.
- The cursor is a macOS-style arrow drawn into the page along the scripted path, since headless screenshots draw none. Keycaps and step chips are added in the edit.
- Zoom panels are crops of the same 4K frames, so they always match the window.
- Floating windows, reflections, camera moves and titles are built in the edit.
- Before capture: layers renamed from file names, agent toasts cleared outside Act III, one panel layout throughout.

## 9. Claims and rights

| On-screen claim | Shot | Source | Status |
| --- | --- | --- | --- |
| "Meet formvis." / "by NodeMode" | S03, E3 | The app's home screen reads "formvis by NodeMode" | Fine |
| "50 tools." | A2 | tools/list returns 50 in 1.63.0; the docs now agree (patch 0005) | Fine |
| Claude Code, Codex, Cursor | A1 | README. Claude Code ran the whole brief here; Codex and Cursor were not tested | Check Codex and Cursor on your machine |
| "Every agent edit is one undoable step. Anything that costs money asks first." | A3 | The consent dialog's own wording | Fine |
| "On your computer. No key, no cost." | C5, C10 | README, local generation; LaMa and the neural filter models ran here on the CPU | Fine |
| "PSD in. PSD out." | C12 | README, Photoshop files | Confirm the round trip in rehearsal |
| "600 megapixels. 4 GB of memory." | C13 | CHANGELOG 1.63.0, 3 Oct 2026; not reproduced here | Kept in three masters; confirm in rehearsal |
| Desktop app on macOS, Windows and Linux | E1 | README, Status: desktop bundles are untested | Open question 1 |
| "Free. Open source." | E2 | LICENSE, GPL-3.0 | Fine |
| "Photon Studio is dead" | S01 | Your opener image | Kept, your call for Reddit and Instagram |

Rights: the music is yours. The nine Pexels photos are free for commercial use; their licence bars implying that the people shown endorse the product or showing them in a bad light, so C9's Liquify stays subtle. Agent icons are Anthropic, OpenAI and Anysphere (Cursor) trademarks, used only to say formvis works with them. Fonts: Inter and JetBrains Mono, both SIL Open Font License.

## 10. Open questions

- [ ] E1: can it name macOS, Windows and Linux? The README says the desktop builds are untested. Until you say so, E1 reads "In your browser. On your desktop. Inside NodeMode." with no OS names.
- [ ] C7: the cyborg overlay in your after image is not something layer effects make, so C7 builds the ghost-and-light look live without it. Or should C7 end on your after image, staged the way C6 is?
