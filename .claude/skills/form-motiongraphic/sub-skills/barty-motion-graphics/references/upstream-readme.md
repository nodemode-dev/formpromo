# Upstream documentation (Barty-Bart/motion-graphics)

The repository README and every per-skill README, merged verbatim so the pack stays inside its file budget.

## Contents

- Repository README
- explainer-default README
- explainer-engaging README
- explainer-high-energy README
- motion-broll README
- object-separation README
- sound-effects README

## Repository README

Upstream file: `README.md`

## motion-graphics

Free video-editing skills for Claude Code. Each skill does one job.

### Skills

| Skill | What it does |
|---|---|
| [`motion-broll`](#motion-broll-readme) | Give it a video and a transcript and it makes motion-graphic B-roll timed to your words. |
| [`object-separation`](#object-separation-readme) | Separates a person, product or hand from the background in a video, on your own computer. |
| [`explainer-high-energy`](#explainer-high-energy-readme) | A 12–20 s hype promo for any product: beat-locked kinetic type and shape transitions. |
| [`explainer-default`](#explainer-default-readme) | A clean 45–90 s product demo: your product's UI rebuilt and filmed up close while it's used. |
| [`explainer-engaging`](#explainer-engaging-readme) | A 10–30 s one-take story: one element travels through your product's workflow. |
| [`sound-effects`](#sound-effects-readme) | Adds real sound effects timed to the beat and measured, so it doesn't sound like cheap beeps. |

> **Want the full course?** I teach my entire AI video editing process step by step in my community: **[Join Bart's AI Workshop on Skool](https://www.skool.com/barts-ai-workshop-4507/about)**

### Install

```
npx skills add Barty-Bart/motion-graphics
```

Pick the skills you want. It works in Claude Code and other agents that read skills. Or copy a skill's folder from `skills/` into `.claude/skills/`.

### Examples

#### motion-broll

[Motion B-roll cutaway timed to speech (video: demo-cutaway.mp4)](../assets/demos/demo-cutaway.mp4)

[Full guide →](#motion-broll-readme)

#### object-separation

[Original footage beside the same footage with the speaker separated onto a new background (video: object-separation.mp4)](../assets/demos/object-separation.mp4)

[Full guide →](#object-separation-readme)

#### explainer-high-energy

[A brief turning into a hype promo (video: explainer-high-energy.mp4)](../assets/demos/explainer-high-energy.mp4)

[Full guide →](#explainer-high-energy-readme)

#### explainer-default

[A brief turning into a clean product demo (video: explainer-default.mp4)](../assets/demos/explainer-default.mp4)

[Full guide →](#explainer-default-readme)

#### explainer-engaging

[A brief turning into a one-take product story (video: explainer-engaging.mp4)](../assets/demos/explainer-engaging.mp4)

[Full guide →](#explainer-engaging-readme)

#### sound-effects

[A silent clip, then the same clip with sound effects (video: sound-effects.mp4)](../assets/demos/sound-effects.mp4)

[Full guide →](#sound-effects-readme)

### Licence

MIT. Geist fonts: SIL Open Font License. Icon paths adapted from Lucide (ISC). Sound effects in `skills/sound-effects/sfx/`: CC0 1.0 (see that skill's [`LICENSES.md`](../../sound-effects/SUB-SKILL.md)). Sound-pass method by Vox ([@Voxyz_ai](https://x.com/Voxyz_ai/status/2109358372873183564)); full credits are in each skill's README.

## explainer-default README

Upstream file: `skills/explainer-default/README.md`

## explainer-default

[explainer-default before and after: the brief, then a clean product demo (video: explainer-default.mp4)](../assets/demos/explainer-default.mp4)

### Product explainers

**Three skills that turn a few sentences about any product into a finished explainer video**, written in code and rendered to MP4 with its own soundtrack. Pick the energy you want:

This is the **default** one. Sister skills: [`explainer-high-energy`](#explainer-high-energy-readme) · [`explainer-engaging`](#explainer-engaging-readme).

| Skill | Style | Default length |
|---|---|---|
| `explainer-high-energy` | Showreel energy. A new idea on every beat (title slam, kinetic words, a signature 3D or particle moment, a product micro-interaction, an end card), and every transition is a shape carrying into the next scene. | 15 s |
| `explainer-default` | The calm homepage demo. Airy canvas, one short line at a time that the camera pushes into, then your product's real interface shown big while it's used: typing, results, tables, clicks. | 60 s |
| `explainer-engaging` | A one-take visual story. One hero element travels through your product's workflow, laid out as stations on one big canvas. Each station reacts as it passes, then the camera pulls out to show the whole journey. | 12 s loop |

**Use it:** in Claude Code, run the skill (e.g. `/explainer-default`) and answer one short brief: the product (a URL is best), the one thing viewers must remember, brand colours or "use the website", 16:9 or 9:16. Everything else it decides by itself, and it takes direction if you have any.

**What you get:** `demo.html` (scrub it live in your browser), a fast draft MP4 to review, then the final 60 fps MP4 with motion blur and audio, plus a silent copy.

It never invents facts: no made-up stats, customers or offers. Numbers appear only if you or your website give them.

**Requirements:** Node 18+, ffmpeg, and Playwright (`npm i playwright`; the skill sets it up). Each skill is a single [`SKILL.md`](SKILL.md) with its renderer inside it.

### Licence

MIT. Geist fonts: SIL Open Font License. Icon paths adapted from Lucide (ISC).

## explainer-engaging README

Upstream file: `skills/explainer-engaging/README.md`

## explainer-engaging

[explainer-engaging before and after: the brief, then a one-take story through the product (video: explainer-engaging.mp4)](../assets/demos/explainer-engaging.mp4)

### Product explainers

**Three skills that turn a few sentences about any product into a finished explainer video**, written in code and rendered to MP4 with its own soundtrack. Pick the energy you want:

This is the **engaging** one. Sister skills: [`explainer-high-energy`](#explainer-high-energy-readme) · [`explainer-default`](#explainer-default-readme).

| Skill | Style | Default length |
|---|---|---|
| `explainer-high-energy` | Showreel energy. A new idea on every beat (title slam, kinetic words, a signature 3D or particle moment, a product micro-interaction, an end card), and every transition is a shape carrying into the next scene. | 15 s |
| `explainer-default` | The calm homepage demo. Airy canvas, one short line at a time that the camera pushes into, then your product's real interface shown big while it's used: typing, results, tables, clicks. | 60 s |
| `explainer-engaging` | A one-take visual story. One hero element travels through your product's workflow, laid out as stations on one big canvas. Each station reacts as it passes, then the camera pulls out to show the whole journey. | 12 s loop |

**Use it:** in Claude Code, run the skill (e.g. `/explainer-default`) and answer one short brief: the product (a URL is best), the one thing viewers must remember, brand colours or "use the website", 16:9 or 9:16. Everything else it decides by itself, and it takes direction if you have any.

**What you get:** `demo.html` (scrub it live in your browser), a fast draft MP4 to review, then the final 60 fps MP4 with motion blur and audio, plus a silent copy.

It never invents facts: no made-up stats, customers or offers. Numbers appear only if you or your website give them.

**Requirements:** Node 18+, ffmpeg, and Playwright (`npm i playwright`; the skill sets it up). Each skill is a single [`SKILL.md`](SKILL.md) with its renderer inside it.

### Licence

MIT. Geist fonts: SIL Open Font License. Icon paths adapted from Lucide (ISC).

## explainer-high-energy README

Upstream file: `skills/explainer-high-energy/README.md`

## explainer-high-energy

[explainer-high-energy before and after: the brief, then a beat-locked hype promo (video: explainer-high-energy.mp4)](../assets/demos/explainer-high-energy.mp4)

### Product explainers

**Three skills that turn a few sentences about any product into a finished explainer video**, written in code and rendered to MP4 with its own soundtrack. Pick the energy you want:

This is the **high-energy** one. Sister skills: [`explainer-default`](#explainer-default-readme) · [`explainer-engaging`](#explainer-engaging-readme).

| Skill | Style | Default length |
|---|---|---|
| `explainer-high-energy` | Showreel energy. A new idea on every beat (title slam, kinetic words, a signature 3D or particle moment, a product micro-interaction, an end card), and every transition is a shape carrying into the next scene. | 15 s |
| `explainer-default` | The calm homepage demo. Airy canvas, one short line at a time that the camera pushes into, then your product's real interface shown big while it's used: typing, results, tables, clicks. | 60 s |
| `explainer-engaging` | A one-take visual story. One hero element travels through your product's workflow, laid out as stations on one big canvas. Each station reacts as it passes, then the camera pulls out to show the whole journey. | 12 s loop |

**Use it:** in Claude Code, run the skill (e.g. `/explainer-default`) and answer one short brief: the product (a URL is best), the one thing viewers must remember, brand colours or "use the website", 16:9 or 9:16. Everything else it decides by itself, and it takes direction if you have any.

**What you get:** `demo.html` (scrub it live in your browser), a fast draft MP4 to review, then the final 60 fps MP4 with motion blur and audio, plus a silent copy.

It never invents facts: no made-up stats, customers or offers. Numbers appear only if you or your website give them.

**Requirements:** Node 18+, ffmpeg, and Playwright (`npm i playwright`; the skill sets it up). Each skill is a single [`SKILL.md`](SKILL.md) with its renderer inside it.

### Licence

MIT. Geist fonts: SIL Open Font License. Icon paths adapted from Lucide (ISC).

## motion-broll README

Upstream file: `skills/motion-broll/README.md`

## motion-broll

**Motion-graphic B-roll for your videos, made by Claude Code.** Give it a video and a transcript and it plans, animates and renders clips timed to your words. Each clip is one continuous shape that keeps morphing (pill → card → terminal → chart) and never cuts, with a cursor driving every change.

  [A transparent panel animating beside a picture-in-picture shot of the speaker (video: demo-panel.mp4)](../assets/demos/demo-panel.mp4)
  [A full-frame cutaway: build notes turning into a master prompt that is dragged into a session (video: demo-cutaway.mp4)](../assets/demos/demo-cutaway.mp4)

### What you get

You run `/motion-broll`, answer a few questions, approve a plan, and get back:

- **The clips**, named by where they go on your timeline (`04-master-prompt_0m32s40.mp4`). Full-frame cutaways are MP4. Panels that sit in empty space next to you are transparent ProRes 4444 `.mov`.
- **A preview render** of your video with the clips cut in.
- **`compare.html`**: original vs. with motion graphics, synced, as side by side, stacked or wipe.
- **`viewer.html`**: step through the clips one by one.
- **`TIMING.md`**: every clip with its in/out point and the line it covers.

The preview is for review. For your final cut, drop the clips into your own editor.

### Install

```
npx skills add Barty-Bart/motion-graphics
```

That installs the skills from this repo (pick `motion-broll`, `object-separation`, or both). It works in Claude Code and other agents that read skills.

Or copy a skill's folder from `skills/` into your project's `.claude/skills/` (or `~/.claude/skills/` to use it everywhere).

**Requirements for motion-broll:** Node 18+, Python 3, and ffmpeg (with the ProRes encoder, standard in Homebrew builds). On first run the skill installs Playwright and Chromium into a local `motion/` folder.

### Use it

```
/motion-broll
```

Then point it at your video and transcript (an SRT from your editor, Descript or YouTube works). It will:

1. **Inspect the footage.** It reads resolution, frame rate and layout, including picture-in-picture sections and whether the box changes size.
2. **Estimate word timings** from your transcript.
3. **Plan the clips** in a table and wait for your OK. For each clip it chooses a full-frame cutaway, a transparent panel in empty space, or nothing, and tells you why.
4. **Build each clip**, check stills on the key words, and fix what's off.
5. **Render** with motion blur at your video's frame rate, then make the preview and the comparison pages.

It never invents numbers or results. Bars show relative size and text uses skeleton lines until you give it the real figures.

### How it works

- Every frame is a pure function of time. Springs are closed-form step responses, and a value that changes target many times is the sum of one spring per change. There are no CSS transitions or timers, so any frame can be rendered on its own.
- Clips are small HTML files on a shared engine ([`engine/motion.js`](../../motion-broll/engine/motion.js)). Headless Chromium captures 4 sub-frames per frame across a 180° shutter, and ffmpeg blends them into motion blur.
- The worked example in [`examples/opus-aoe2/`](../../motion-broll/examples/opus-aoe2.bundle.txt) is the six clips from the demo above.

### Licence

MIT. Geist fonts: SIL Open Font License. Icon paths adapted from Lucide (ISC).

## object-separation README

Upstream file: `skills/object-separation/README.md`

## object-separation

[Before and after: talking-head footage, then the same footage with the speaker separated and separated onto a new background (video: object-separation.mp4)](../assets/demos/object-separation.mp4)

**Separate anything from the background in a video, on your own computer.** Point it at a video and tell it what to separate (you, a product, a hand). It uses SAM 2.1 (Segment Anything, from Meta), which is free and runs locally, so nothing gets uploaded.

The whole skill is one file, [`SKILL.md`](SKILL.md). Run it in Claude Code, which works directly on your computer and can use your graphics chip.

**What it does**

1. **Scans your computer** and picks the right model size, then downloads it:

   | Your machine | Model | Download |
   |---|---|---|
   | NVIDIA GPU with 12 GB+ | large | 898 MB |
   | Smaller NVIDIA GPU, or Apple Silicon | base-plus | 323 MB |
   | No GPU (CPU only) | tiny | 156 MB |

2. **Picks the subject** with a couple of click points on the first frame.
3. **Separates it** in every frame, trying a short test range first and then the full clip.
4. **Gives you back your video with the subject separated onto a new background**, with the original audio, so you can see exactly what it picked up. It also saves a mask for every frame.

Once you have the masks, your video is effectively two layers, so you can ask Claude for whatever you want to do with the subject next without running the separation again.

**Install:** `npx skills add Barty-Bart/motion-graphics` and pick `object-separation`, or copy `skills/object-separation` into `.claude/skills/`.

**Use it:** in Claude Code, ask something like *"use object-separation to separate me from the background in clip.mp4"*.

**Requirements:** any 64-bit Windows, Mac or Linux computer with 8 GB RAM, Python 3.10+ and ffmpeg. No GPU needed: on a plain CPU it works but is slow (about 5 seconds per frame). Apple Silicon or an NVIDIA GPU makes it much faster. Everything installs into one `.object-separation` folder in your project, and the skill tells you how to delete it and the model when you're done.

### Licence

MIT.

## sound-effects README

Upstream file: `skills/sound-effects/README.md`

## sound-effects

[Before and after: a silent explainer clip, then the same clip after the sound pass with its audio level meter moving (video: sound-effects.mp4)](../assets/demos/sound-effects.mp4)

**Makes Claude's motion graphics sound like a real editor scored them, not cheap electronic beeps.** It's a measured sound pass with a free CC0 sound library built in.

Based on the sound-pass prompt by **Vox ([@Voxyz_ai](https://x.com/Voxyz_ai/status/2109358372873183564))**.

### What it does
1. Builds a cue list from your animation: cuts, pops, clicks, typing and reveals.
2. Finds the music's beats with librosa, then **checks the grid against the kick drums below 120 Hz** and shifts it if librosa locked onto the off-beat.
3. Lands cuts on the beat, by retiming the animation or moving where the music starts.
4. Places one real sound effect per cue from the bundled library: whoosh, transition, pop, click, typing, riser, impact, ding, glitch, UI blips and ambience.
5. Mixes to **-16 LUFS with true peaks below -4 dBFS, measured on the exported MP4**, and checks the mono downmix too.
6. Writes `report.html`, where you can hear each cue, swap sounds or let the model decide.
7. Proves it with frames and waveforms for each cue, plus 5 timestamps for you to check with headphones.

### What you get
The video with sound (`after.mp4`), a `report.html` where you can play every cue and swap sounds (or let the model decide), proof frames and waveforms for each cue, and 5 timestamps to check with headphones.

### The sounds
A 7-sound default kit plus 103 alternatives (whoosh, transition, pop, click, typing, riser, impact, ding, glitch, UI blips, ambience), all CC0 from Kenney and Freesound and bundled as small OGG files. The default typing sound and 40 optional extras come from Mixkit, which allows use in videos but not redistribution, so the skill downloads them into your project when needed and they're never stored in this repo. Every file's creator, source and licence is in [`LICENSES.md`](../../sound-effects/SUB-SKILL.md).

### Use it
Run `npx skills add Barty-Bart/motion-graphics` and pick `sound-effects`, then ask Claude Code something like *"add sound effects to this video"*.

### How it measures
Claude can't hear, so this skill measures everything instead: it checks the music's beat grid against the kick drums, lands cuts on the beat, places one real sound effect per cue, and mixes to -16 LUFS measured on the exported MP4.

### Library
`sfx/` contains a 7-sound **default kit** (`sfx/kit/`, 6 CC0 files plus Mixkit typing fetched at runtime) and 103 CC0 alternatives, stored as small OGG Vorbis files (about 2.7 MB in total). Every bundled file is **CC0**, from Kenney and Freesound. `sfx/manifest.json` lists each file's category, duration, source URL and licence. There are also 40 optional Mixkit links that are downloaded at runtime and never stored in this repo. See `LICENSES.md`.

The bundled files are compressed OGG previews. If one sounds too rough, every entry in the manifest links to its original (Freesound or Kenney), and the skill can help you grab it. Ask for more sounds and it will search Freesound, Kenney, Mixkit and other free libraries and suggest options with their licences, checking each one against your use case first.

**Music:** `MUSIC.md` suggests free tracks by feel (high energy, product demo, calm, tension), all from Mixkit. They're downloaded into your project when picked, never stored in this repo.

### Install
```
npx skills add Barty-Bart/motion-graphics
```
Then ask Claude Code: "add sound effects to this video".
Requirements: ffmpeg and Python 3.10+. The skill installs librosa and its dependencies into a local venv.

### Licences
The bundled sounds are listed as CC0 (free, no credit needed) by their sources, Freesound and Kenney. The optional Mixkit sounds are under Mixkit's Free License, which allows monetised videos. Sources can change their terms, so check the source page now and then, especially before an important release. Music is your responsibility: use a track you have a licence for. If YouTube's Content ID claims a free sound by mistake, dispute it and link the source page (every sound's link is in `sfx/manifest.json`).

While editing, Claude asks where the video will be published (unless it's obvious), then opens the current licence page of every source actually used and checks two things: the terms haven't changed, and your use case is allowed (for example, Mixkit music is fine on YouTube and Instagram but not on TV or in a video game). Every run also names any sound whose licence isn't a known free one (CC0 or Mixkit Free License), and flags the music until you confirm its licence. It also writes `CREDITS.txt`, a paste-ready list of the sounds and music used. Credit is optional for CC0, but the list is handy for a YouTube, Instagram or TikTok description and proves where the audio came from if a platform ever flags it.

### Credits
- Default kit (short list): qubodup, adh.dreaming, ethernel0, BeaconStudio, peoplearehappy, Squirrel_404 and Mixkit; alternatives by Kenney and the Freesound creators listed in [`TOP-PICKS.md`](../../sound-effects/SUB-SKILL.md) and [`LICENSES.md`](../../sound-effects/SUB-SKILL.md).

The top picks per category, with links, are in `TOP-PICKS.md`. Every file's source and licence is in `LICENSES.md`.

### Licence
Skill code: MIT. Sound effects in `sfx/`: CC0 1.0 (see [`LICENSES.md`](../../sound-effects/SUB-SKILL.md)). Mixkit sounds are downloaded at runtime under the Mixkit Free License and never stored in this repo.
