# formvis promo: script, timeline and shot list

Oct 7, 2026 · @Mackinations

Three cuts (a 2:19 master, 67 seconds and 26 seconds), each cut to all four of your tracks: 12 versions, 16:9, music only. Every question is answered and the footage is recorded: every shot was captured in formvis itself in 4K, and the agent act is a real Claude Code session on the patched build. Section 11 has every take. What is left is the edit, and one question about where it happens.

## 1. Decisions

| Question | Your answer | What it changes |
| --- | --- | --- |
| Runtime and cuts | 2:19 master, a 67 s cut and a 26 s cut, 16:9, no verticals | 4,170, 2,010 and 780 frames at 30 fps |
| Music | Your four tracks, cleared because you made them; every cut with every track | 12 versions; each one's cuts sit on its own track's bars |
| Generative Fill (C6) | Cut the FORMs out, lasso the empty areas, run for 3 seconds, fill with the finished image, prompt as given | The shot is staged inside formvis's real Generative Fill dialog; see C6 in section 8 |
| The bugs | A separate bug-bounty.md with the patches | Delivered. The shoot runs on the patched build |
| Logo | The repo mark in the previz end card | The app's paint-roller tile (frontend/public/favicon.svg) |
| Opener | Keep "Photon Studio is dead" | Kept as is |
| E1 platforms | It can name macOS, Windows and Linux | E1 reads "Runs where you work." over macOS, Windows and Linux windows, sub "Also in your browser and inside NodeMode." |
| C7 | Build the look live, without the cyborg overlay | The ghost-and-light look is made in the take from your before photo; the after image is not used |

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
| layer-effects, C5EE64E7 (1376 x 768) | The same, with a chromatic double exposure and a cyborg overlay | C7 | The look C7 builds live; not shown |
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
| E1 | 2:08 | 4.0 s | Where it runs | "Runs where you work." over macOS, Windows and Linux windows; sub "Also in your browser and inside NodeMode." | Dip to black, 9 frames |
| E2 | 2:12 | 2.0 s | Price | "Free. Open source." | Dip to black, 9 frames |
| E3 | 2:14 | 5.0 s | End card | The paint-roller mark, "formvis", "by NodeMode", github.com/nodemode-ai/formvis | Holds; the mark pulses on the last hit at 2:16 |

The same master on each track:

| Track | "Meet formvis." on the drop | Feature cards | Turn (A1) | Allow, in the silence | Launch | Agent session (A5) | Close (E1) | End card |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| graphite-run | 0:16.0 | 0:20 to 1:20, all 14 | 1:20.0 | 1:34.0 | 1:36.0 | 22.0 s | 2:08.0 | 2:14.0 |
| open-horizon | 0:08.0 | 0:12 to 1:26, all 14; C2, C3, C6, C7, C8, C11 and C14 each get a bar more | 1:26.0 | 1:42.0 | 1:44.0 | 16.0 s | 2:10.0 | 2:14.0 |
| precision-velocity | 0:13.5 | 0:17 to 1:00, ten (no Type, Liquify, PSD or 600 MP) | 1:00.0 | 1:13.5 | 1:15.5 | 29.0 s | 1:56.1 | 2:05.8 |
| the-snap-point | 0:15.9 | 0:20 to 1:24, all 14; C2, C6 and C14 each get a bar more | 1:23.6 | 1:35.2 | 1:36.7 | 21.3 s | 2:07.7 | 2:13.5 |

The recorded session ran 94 s after Allow (154 s from launch), so A5 plays it at about 3 to 6 times speed depending on the track. Every tool line in the terminal is from the run.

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

Every shot is the real app doing the edit, on the patched build; the one staged result is C6's fill, as you asked. Status: Recorded means the 4K take is done (section 11); Edit means the shot is made in the edit from recorded material or type.

| # | What formvis does on camera | Framing | Asset | Status |
| --- | --- | --- | --- | --- |
| S01 | The Neon layer carries an Outer Glow and its opacity is keyed on formvis's own video timeline; formvis's Full Screen Mode shows the picture, and the flicker and the 4% push-in are formvis's own timeline and view, stepped one film frame at a time | Full bleed | Opener | Recorded |
| S02 | Same take: formvis's view pans right and in onto the FORM VIS mural | Full bleed pan right | Opener | Recorded |
| S03 | Same take: the view pulls back to the whole picture, then Full Screen Mode is left and the window appears; the edit floats it | Window floats in the void, floor reflection, text left | Opener | Recorded |
| C1 | Click Neon, Cmd-click Mural, Cmd G folds them into Folder 1; the Neon's eye goes off (the sign goes dark) and on | Window left, Layers panel enlarged right | Opener | Recorded |
| C2 | Filter > Remove Background (the subject is found in 1.7 s), OK: the mask lands and the backdrop goes to checkerboard | Window left, cut-out right | Astronaut | Recorded |
| C3 | Layer > New Adjustment Layer > Curves: the cursor drags an S-curve; then a Split Toning layer, its shadow saturation dragged up, turns the fog teal. (Split Toning replaces the Gradient Map: the Gradient Map's colours come only from the system colour picker, which a recording cannot show) | Window left, curve graph enlarged right | Forest | Recorded |
| C4 | The Type tool sets "Golden hour." at 4 frames a letter, Font Style goes to Bold, then Layer > Warp Text, Arc | Window, the type enlarged | Sunlit street | Recorded |
| C5 | The Remove tool paints over the small orange pumpkin; on release formvis fills it from its surroundings (content-aware, on the computer; LaMa is for Remove People and Distractions) | Window, before and after | Pumpkins | Recorded |
| C6 | Starts with the three FORMs cut out. The Lasso draws round the sign, Shift adds the marquee, Edit > Generative Fill, the prompt fill in the empty areas with "FORM" in the correct style and perspectives types in, Generate, 3 s of formvis's own run (the marching ants and the Working spinner on formvis's clock), and the fill lands as a masked layer; Cmd D. The fill is your finished image, served to the dialog by a stand-in model | Window, the prompt field enlarged, then the sign enlarged | FORM CITY | Recorded |
| C7 | Built live on your before photo: before the take, a cut-out copy of her, Motion Blur 70 px, slid right in Screen (the ghost); in the take, Layer Style gives the ghost a pink-to-blue Gradient Overlay, the angle and opacity dragged, OK | Window, Layer Style enlarged | Woman | Recorded |
| C8 | Halation, Glow and Grain layers, then a Light Leak and a Frame film layer, each from the Layer menu; the bulbs bloom step by step | Window, Layers panel stack enlarged | Bulbs | Recorded |
| C9 | Filter > Liquify, Find faces, Smile and Eye Size nudged (kept subtle for the Pexels licence), OK | Liquify dialog full frame | Colour-block portrait | Recorded |
| C10 | Filter > Neural Filters, Depth Blur: formvis reads the depth on the computer, the blur is dragged up, OK | Gallery dialog full frame | Lamppost | Recorded |
| C11 | Back on the opener: the timeline opens the Neon track on its opacity keys, the playhead scrubs through the flicker and the canvas follows, then Render opens Render Video | Window with timeline, keys enlarged | Opener | Recorded |
| C12 | A layered lotus document goes out through File > Export > Export PSD, is opened again, and arrives in a new tab with its layers | Export, then the reopened Layers panel | Lotus | Recorded |
| C13 | File > New Canvas, 30,000 by 20,000 typed in, Create; the status bar reads 30000 x 20000 px. A brush stroke across it takes minutes per dab on this CPU-only machine, so the take stops at the open document; I would cut C13 and give its 2 s to C14 | Window full frame | None | Recorded, weak |
| C14 | 14 4K stills, each the real window with the feature open: CMYK channels, Lab, Vanishing Point, Place 3D Model (a torus made for the shot), Content-Aware Scale, Actions, Plugins, Run ComfyUI Workflow, Send to NodeMode, Develop, Field Blur, Help, the Assistant, Color Range | Tilted wall, slow drift | All plates | Recorded |
| A1 | Motion graphics with the agents' official icons | Centred type | None | Edit |
| A2 | The real setup, run here: claude mcp add --transport http formvis http://127.0.0.1:8190/mcp, then claude mcp list shows formvis Connected; drawn as a terminal from the transcript, "50 tools." as the title | Terminal full frame | None | Recorded |
| A3 | The real consent dialog on the agent's first call; the cursor hesitates over Don't, then clicks Allow | Dialog enlarged over the blurred light trails | Light trails | Recorded |
| A4 | Radial streak on the light-trails photo | Full bleed | Light trails | Edit |
| A5 | A real Claude Code session given the brief, 43 tool calls in 154 s, the window recorded in 4K throughout; the terminal panel is drawn from the session's own log (every line and result real, paths shortened), as transparent stills timed to the session | Terminal left, window right, step chips under the canvas | Astronaut, light trails | Recorded (two takes) |
| A6 | After the session: Cmd 0, the History panel opens on the agent's steps, Cmd Z steps back one and Shift Cmd Z forward again | History panel enlarged | The poster | Recorded |
| A7 | The agent's three exports from that session: 3840 x 3840, 5760 x 3240 and 2160 x 3840 | Three floating cards | The poster | Recorded |
| E1 | The formvis window with the agent's poster (a 4K frame of the session) in macOS, Windows and Linux window frames | Windows in a row | The poster | Edit |
| E2 | Type only | Centred | None | Edit |
| E3 | The paint-roller mark and the URL | Centred | favicon.svg | Edit |

The agent's brief, word for word (the file paths are shortened on screen):

> In formvis, make a launch poster from the astronaut photo: cut the astronaut out, put her on the light-trails road, match her light to the scene, add the headline FORMVIS and a magenta light leak, fade the headline in over the first second on a short timeline, then export the poster for Instagram (1:1), X (16:9) and Stories (9:16). Keep every step editable.

How it was recorded:

- 4K frames, stepped. Playwright drives the real app at 1920 x 1080 with a device scale of 2; each frame is a 3840 x 2160 capture from Chromium's compositor. Every drag, slider move and keystroke is one film frame with a capture after it, so motion lands at exactly 30 fps however slow this CPU-only machine is.
- formvis's own animations run on a film clock: for C6's 3-second run the page's timers and CSS animations are stepped one frame at a time, so the marching ants and the Working spinner move at their real speed in the film.
- Waits for processing are cut straight to the result (each cut is logged with its real duration); C6's run stays in. The agent act is the exception: it is captured in real time, a frame about every 0.45 s, for the edit to speed up.
- The cursor is a macOS-style arrow drawn into the page along the scripted path, with an orange ring on each click, since headless captures draw none. The page reports itself as a Mac, so menus show the Command-key shortcuts the keycaps use. Keycaps and step chips are added in the edit from each take's event log.
- Each take has shot.json beside its frames: every frame's time and duration, every click, key, drag and cut, and the cursor path, so the edit can place keycaps, zoom panels and chips on the exact frame.
- Floating windows, reflections, titles and camera moves outside formvis are built in the edit.

## 9. Claims and rights

| On-screen claim | Shot | Source | Status |
| --- | --- | --- | --- |
| "Meet formvis." / "by NodeMode" | S03, E3 | The app's home screen reads "formvis by NodeMode" | Fine |
| "50 tools." | A2 | tools/list returns 50 in 1.63.0; the docs now agree (patch 0005) | Fine |
| Claude Code, Codex, Cursor | A1 | README. Claude Code ran the whole brief here; Codex and Cursor were not tested | Check Codex and Cursor on your machine |
| "Every agent edit is one undoable step. Anything that costs money asks first." | A3 | The consent dialog's own wording | Fine |
| "On your computer. No key, no cost." | C5, C10 | README, local generation; LaMa and the neural filter models ran here on the CPU | Fine |
| "PSD in. PSD out." | C12 | Recorded: exported and reopened with its layers | Fine |
| "600 megapixels. 4 GB of memory." | C13 | CHANGELOG 1.63.0. The 30,000 x 20,000 document opened here at once; painting it was too slow on this machine to film | Suggest cutting C13 |
| Desktop app on macOS, Windows and Linux | E1 | README; you confirmed it can be named (the README calls the desktop bundles untested) | Fine, your call |
| "Free. Open source." | E2 | LICENSE, GPL-3.0 | Fine |
| "Photon Studio is dead" | S01 | Your opener image | Kept, your call for Reddit and Instagram |

Rights: the music is yours. The nine Pexels photos are free for commercial use; their licence bars implying that the people shown endorse the product or showing them in a bad light, so C9's Liquify stays subtle. Agent icons are Anthropic, OpenAI and Anysphere (Cursor) trademarks, used only to say formvis works with them. Fonts: Inter and JetBrains Mono, both SIL Open Font License.

## 10. Questions

Answered:

- [x] E1 names macOS, Windows and Linux.
- [x] C7 builds the look live, without the cyborg overlay.

Open:

- [ ] The edit: share the editor platform you mentioned and I will cut the 12 versions there from these takes, or say so and I will render all 12 myself (4K masters plus 1080p for Reddit and Instagram).
- [ ] C13: cut it and give its 2 s to C14, or keep the plain 600-megapixel take?

## 11. The recordings

Every take is 3840 x 2160 at 30 fps, recorded in formvis 1.63.0 with the eight bug-bounty patches, and comes as a 4K clip, its frames and its shot.json. The rushes reel strings the 1080p previews together in film order.

| Take | Shots | Length | Frames | Real processing cut out |
| --- | --- | --- | --- | --- |
| S01-S03_opener | S01, S02, S03 | 20.2 s | 499 | None |
| C1 | C1 | 4.9 s | 88 | None |
| C2 | C2 | 4.1 s | 51 | Finding the subject 1.7 s, the matte 0.6 s |
| C3 | C3 | 11.0 s | 241 | None |
| C4 | C4 | 10.3 s | 183 | The warp 0.9 s |
| C5 | C5 | 3.7 s | 58 | The fill 1.5 s |
| C6 | C6 | 15.6 s | 343 | None (the 3 s run stays in) |
| C7 | C7 | 10.1 s | 212 | The style 1.5 s |
| C8 | C8 | 17.6 s | 347 | About 1 s per layer |
| C9 | C9 | 7.8 s | 135 | Finding the face 2.5 s, applying 1.2 s |
| C10 | C10 | 7.3 s | 135 | Reading the depth and the preview, about 7 s |
| C11 | C11 | 5.9 s | 116 | None |
| C12 | C12 | 4.2 s | 58 | Saving and reopening, 1.3 s |
| C13 | C13 | 10.0 s | 179 | Creating, 2 s |
| C14_wall | C14 | 14 stills | 14 | None |
| A2_terminal | A2 | 34 states | 34 | None |
| A3-A6_agent | A3, A5, A6, E1 | 105.6 s | 310 | None: the session is real time (154 s from launch; 94 s of it after Allow) |
| A3-A6_agent_take1 | A5 alternate | 140.2 s | 313 | None |
| A5_terminal | A5 | 115 states | 115 | None |
| A7_exports | A7 | 3 files | 3 | None |

![S01 to S03: the flicker, the pan to the mural, the pull-back and the window](/home/claude/deliver/sheets/S01-S03_opener.jpg)

![C1: Layers](/home/claude/deliver/sheets/C1.jpg)

![C2: Remove background](/home/claude/deliver/sheets/C2.jpg)

![C3: Adjustment layers](/home/claude/deliver/sheets/C3.jpg)

![C4: Type and Warp](/home/claude/deliver/sheets/C4.jpg)

![C5: Remove](/home/claude/deliver/sheets/C5.jpg)

![C6: Generative Fill, the 3-second run and the fill](/home/claude/deliver/sheets/C6.jpg)

![C7: the ghost-and-light look, built live](/home/claude/deliver/sheets/C7.jpg)

![C8: Film looks](/home/claude/deliver/sheets/C8.jpg)

![C9: Liquify](/home/claude/deliver/sheets/C9.jpg)

![C10: Depth Blur](/home/claude/deliver/sheets/C10.jpg)

![C11: the timeline](/home/claude/deliver/sheets/C11.jpg)

![C12: PSD round trip](/home/claude/deliver/sheets/C12.jpg)

![C13: 600 megapixels](/home/claude/deliver/sheets/C13.jpg)

![C14: the wall stills](/home/claude/deliver/sheets/C14_wall.jpg)

![A3 to A6: the real session in the window](/home/claude/deliver/sheets/A3-A6_agent.jpg)

![A5: the terminal panel at the end of the session, drawn from its log](/home/claude/deliver/sheets/A5_terminal.jpg)

![A7: the agent's three exports](/home/claude/deliver/sheets/A7_exports.jpg)
