# Prompt library (charlie947/motion-graphics-skills)

The five upstream files under `prompts/`, merged verbatim so the pack stays inside its file budget.

## Contents

- `prompts/start-here.md`
- `prompts/briefs.md`
- `prompts/brand-design-system.md`
- `prompts/effects.md`
- `prompts/polish.md`

## prompts/start-here.md

## Start here

The one line that gets you a motion graphic in about 60 seconds, and the way to change it once it exists.

### The one-line starter

Paste this into Claude Code on Opus 5.5 before you install anything else. It writes the animation as code, draws every frame, then turns the frames into an MP4.

```
Make a dynamic 15-second motion graphics video that shows what an incredible motion designer you are. Go all out.
```

On a fresh Claude Code it picks its own colours, type and idea of motion. Once you have a brand design system (see [brand-design-system.md](#promptsbrand-design-system-md)), the same line comes out in your brand.

### Edit it by describing the change

You never touch the code. Say what you want different, one change at a time.

Use this when one part runs too fast:

```
Slow down the second scene.
```

Use this to put your own words in:

```
Swap the text for mine.
```

Use this when the text needs to be specific:

```
Swap the text for mine: [your words].
```

Use this to change one colour for another:

```
Make the orange navy.
```

Use this before you have a MOTION.md:

```
Use my brand colours: [hex codes].
```

Use this when it is going on LinkedIn:

```
Make it 1080 x 1350 for LinkedIn.
```

### Do this tonight

1. **Build your brand design system first.** Save five frames of motion you love (Dribbble and Pinterest are full of them) and run the design system prompt in [brand-design-system.md](#promptsbrand-design-system-md). Your brand design system is everything. Get it right and the model does most of the heavy lifting.
2. **Then paste the one-line prompt above** and watch what comes back.
3. **Not on Claude Code yet?** [Start there instead](https://charliehills.substack.com/p/give-me-10-minutes-ill-teach-you), then come back to this.

## prompts/briefs.md

## Briefs and designer notes

One line gets you surprisingly close. For something people actually share, give it a proper brief, then give it notes like you would a designer.

### The brief behind my "Why do we dream?" film

I picked a question everyone has asked and nobody can answer, because we all want to know and AI can explain it visually. This is exactly what I typed, with `vox-explainer` installed. Use it as a model for any "why" film:

```
Why do we dream? And then someone suddenly wakes up, zooms out of the eye, and goes into outer space. There are neural networks of interconnectivity to convey the brain.
```

It found a source for every fact before it drew a thing, wrote the script as spoken lines, added a voice and rendered it.

A good brief has the same three parts:

1. **The question** people half understand.
2. **The visual turn** that surprises (wakes up, zooms out of the eye, goes into space).
3. **The metaphor** that carries the idea (neural networks for the brain).

Use this to write your own in the same shape:

```
[The question your audience keeps asking]? And then [the visual turn: what happens on screen that nobody expects]. [The metaphor that shows the idea: what it looks like].
```

### Notes on the dream film

These are the two notes I gave it, word for word. It fixed both.

Use this when the opening does not earn the rest of the film:

```
the text at the start undersells what’s coming next
```

Use this when the voice is fighting the sound design:

```
you can’t really hear the audio on top of the sound effects
```

### Notes on my launch video

These are the four notes I gave on my LinkedIn AI OS launch video, word for word. Each note names one thing to change and leaves the rest alone.

Use this when it looks generic:

```
I wouldn’t say it looks very premium.
```

Use this when it has drifted from your colours:

```
This just isn’t in my brand colours.
```

Use this when the pacing drags before the payoff:

```
It needs a full stop at the end of ‘in your voice.’ It takes a while to get to the reveal.
```

Use this when the voiceover is the problem:

```
I hate the voice. Maybe we should just go for a nice backing soundtrack instead.
```

### How to give a note

- **One thing per note.** Name the part and what is wrong with it. Claude changes that and leaves the motion you liked alone.
- **Say how it feels, not how to fix it.** "It doesn't look very premium" works. You do not need the technical word.
- **Point at a moment when you can.** "The text at the start" or "at 3 seconds" tells Claude where to look.

## prompts/brand-design-system.md

## Your brand design system

On a fresh Claude Code with nothing set up, the one-line prompt picks its own colours, its own type and its own idea of motion. The fix is one file of rules (your colours, type, timing and what never to do) that Claude reads before it animates anything.

These two prompts are what the `brand-intake` skill runs for you. Use them directly if you want to set it up by hand.

### 1. Write MOTION.md from your references

Put five frames from motion you already like in a folder called `examples`. Screenshots from Dribbble or Pinterest are fine. Then paste this:

```
I am giving you five frames from motion graphics I already like. They are in the examples folder.

Write me one file called MOTION.md that any AI can read before it animates anything for me. It must cover:

1. Every colour as a hex code, and what each one is for
2. The fonts and the type sizes
3. Timing: how things come in, how long they hold, and how they leave
4. How things move: the frame rate, the easing, and anything that makes it feel handmade
5. Texture and finish
6. Five things my motion must never do, named plainly
7. One example, described shot by shot, of it done right

Work only from what is in the frames. Where you cannot tell, write ASK ME rather than guessing.

Show me the file before you save it.
```

When I ran it on five frames from my own work, it noticed I use four different looks and asked which one to use. Pick one master look, or say which look goes with which job.

### 2. Make Claude read it first

Use this once, straight after MOTION.md is saved. It adds the read-first rule to CLAUDE.md:

```
Add this to CLAUDE.md, and create the file if it does not exist:

Before designing, generating or animating anything, read MOTION.md in full.

Every colour, font, timing and motion value comes from that file.

The file sets the look, not the ambition. When I say go all out, go all out.

If something I ask for is not covered there, ask me rather than choosing for yourself.

When you have finished, check your own frames against MOTION.md, fix what fails, and only then show me.
```

The ambition line matters. Without it, the first build with the file comes out far too polite.

### 3. Compare the two

Run the one-line prompt from [start-here.md](#promptsstart-here-md) again, once in an empty folder and once in this project. With the file in place it should stop and ask before it builds anything. That is the file working. Both versions go all out. Only one of them looks like yours.

## prompts/effects.md

## The 16 effects, one prompt each

Each prompt builds one effect from scratch, in your brand, as a single `effect.html` that loops every 8 seconds and exports to MP4 frame for frame. Fill in the square brackets and paste it into Claude Code.

They work on their own. With the `motion-effects` skill installed, Claude also reads the full recipe for that effect (the exact timing and the detail that makes it look premium) and checks its own frames before it shows you.

Run `brand-intake` first so Claude has your MOTION.md. Without it, every prompt below comes back in Claude's colours, not yours.

### Interfaces: show your product doing something

#### 01 Button → player

Use this to add a "watch the demo" moment to a landing page or launch email.

```
Read MOTION.md first. Build effect.html from scratch: a small pill button labelled [BUTTON TEXT] grows into a full video player titled [VIDEO TITLE], with a thumbnail, a time readout and a progress bar. The play icon travels to the centre and turns into pause. One 8-second loop with window.seek(seconds), ending exactly where it starts. Size: [SIZE]. Embed the fonts.
```

#### 02 Search → results

Use this to show what people find when they search your help centre or content library.

```
Read MOTION.md first. Build effect.html from scratch: a search pill opens, types "[SEARCH QUERY]" letter by letter, then three results rise in one after another: [RESULT 1 + ONE METRIC], [RESULT 2 + ONE METRIC], [RESULT 3 + ONE METRIC]. One 8-second loop with window.seek(seconds), ending where it starts. Size: [SIZE]. Label sample numbers as examples.
```

#### 03 Card → workspace

Use this to announce a feature, where one small card becomes the whole editor.

```
Read MOTION.md first. Build effect.html from scratch: a small card titled [CARD TITLE] grows from its own corner into a full editor window called [WORKSPACE NAME], with a sidebar, a document and status chips. The card's title travels into the window's title bar. One 8-second loop with window.seek(seconds), ending where it starts. Size: [SIZE]. Embed the fonts.
```

#### 04 Tabs → panels

Use this to compare plans, packages or channels without a wall of text.

```
Read MOTION.md first. Build effect.html from scratch: three tabs, [TAB 1], [TAB 2] and [TAB 3]. The selection pill stretches from the first tab to the second, and the panel below swaps from [TAB 1 CONTENT] to [TAB 2 CONTENT], row by row. One 8-second loop with window.seek(seconds), ending where it starts. Size: [SIZE]. Label sample numbers as examples.
```

### Data and lists: make a point land

#### 05 Chart morph

Use this to drop a weekly result into a client report or a results post.

```
Read MOTION.md first. Build effect.html from scratch: a bar chart titled [CHART TITLE] with these values: [LABEL: VALUE, six of them]. The bars slim down and turn into a line through their own tops, and the last value gets a tag. Never change a value. One 8-second loop with window.seek(seconds), ending where it starts. Size: [SIZE]. Label sample numbers as examples.
```

#### 06 Dashboard zoom

Use this to pull the one KPI that matters out of your monthly dashboard.

```
Read MOTION.md first. Build effect.html from scratch: a simple dashboard with three KPI tiles. Brackets snap around the [KPI NAME] tile, the rest dims, and the tile scales forward from its exact place into a large card showing [THE REAL FIGURE], [THE CHANGE] and a sparkline. One 8-second loop with window.seek(seconds), ending where it starts. Size: [SIZE]. Label sample numbers as examples.
```

#### 07 Spring stack

Use this to show three offers, case studies or testimonials, one after another.

```
Read MOTION.md first. Build effect.html from scratch: three cards, [CARD 1], [CARD 2] and [CARD 3], stacked neatly, then fanning out on real springs. The top card overshoots its resting angle and settles, with a faint ghost of where it lands. One 8-second loop with window.seek(seconds), ending back in the stack. Size: [SIZE]. Embed the fonts.
```

#### 08 Magnetic dock

Use this to show the tools you use, or the integrations your product has.

```
Read MOTION.md first. Build effect.html from scratch: a dark app dock of [NUMBER] icons for [TOOL NAMES]. A cursor glides across and the icons nearest it swell smoothly, with a label over the biggest one. During the hold the cursor sweeps once more. One 8-second loop with window.seek(seconds), ending where it starts. Size: [SIZE]. Use my own logo files, never redrawn ones.
```

### Type: make the words move

#### 09 Masked type

Use this to reveal a campaign name, newsletter issue or launch headline.

```
Read MOTION.md first. Build effect.html from scratch: the word [BIG WORD] as a thin outline. Artwork rises through the letters from the bottom up, with a line marking the fill edge, then [SECOND LINE] rises into view underneath through a mask. One 8-second loop with window.seek(seconds), ending where it starts. Size: [SIZE]. Embed the fonts.
```

#### 10 Elastic type

Use this to open an event, webinar or podcast with a moving title card.

```
Read MOTION.md first. Build effect.html from scratch: the word [TITLE WORD] on a locked baseline. Each letter stretches taller and narrower, the middle letter most, spreading out from the centre, then everything relaxes. The baseline never moves. One 8-second loop with window.seek(seconds), ending where it starts. Size: [SIZE]. Embed the fonts.
```

#### 11 Text → layout

Use this to turn a blog headline into a carousel cover or article teaser.

```
Read MOTION.md first. Build effect.html from scratch: the headline "[HEADLINE]" as one small line. It splits in two and each half travels to its place in a full article page, growing as it goes. Then a kicker, body lines, an image and the pull quote "[PULL QUOTE]" arrive in reading order. One 8-second loop with window.seek(seconds), ending where it starts. Size: [SIZE].
```

#### 12 Image reveal

Use this to tease a product drop, and swap in your own photo afterwards.

```
Read MOTION.md first. Build effect.html from scratch: [MY IMAGE FILE] covered by seven dark vertical slats. The slats pull back left to right, one after another, and a label reading [LABEL] fades in. One 8-second loop with window.seek(seconds), ending where it starts. Size: [SIZE]. Inline the image so the file works offline.
```

### Systems: explain how things connect

#### 13 Perspective shift

Use this to explain the layers of your service, brand system or tech stack.

```
Read MOTION.md first. Build effect.html from scratch: three flat layers stacked like one page, [LAYER 1], [LAYER 2] and [LAYER 3], each showing its own content. They pull apart in depth towards one vanishing point, back layer first, and breathe gently during the hold. One 8-second loop with window.seek(seconds), ending flat again. Size: [SIZE].
```

#### 14 Glass focus

Use this to make people read the one line of a report or pricing table you care about.

```
Read MOTION.md first. Build effect.html from scratch: a card titled [CARD TITLE] with five rows: [ROW: VALUE, five of them], all softly blurred. A glass lens slides down the rows and only the row inside it is sharp and slightly magnified, resting on [THE ROW THAT MATTERS]. One 8-second loop with window.seek(seconds), ending where it starts. Size: [SIZE].
```

#### 15 Flowing paths

Use this to show one piece of content feeding several channels, or a simple funnel.

```
Read MOTION.md first. Build effect.html from scratch: labelled nodes on a dark ground, [SOURCE] on the left, [CHANNEL 1], [CHANNEL 2] and [CHANNEL 3] in the middle, [RESULT] on the right. Pulses of light travel the curved connectors, and each node answers with a ring when a pulse arrives. One 8-second loop with window.seek(seconds), ending where it starts. Size: [SIZE].
```

#### 16 Particle logo

Use this to close a video, reel or launch post with your mark.

```
Read MOTION.md first. Build effect.html from scratch: scattered dots fly in on gentle arcs and pack into the shape of [MY LOGO FILE], with [BRAND NAME] and [TAGLINE] underneath. Seed the scatter so every loop is identical. One 8-second loop with window.seek(seconds), ending where it starts. Size: [SIZE]. Trace my real logo, never a redrawn one.
```

### When it is close but not right

Name one thing at a time. It gets you there faster, and it stops Claude changing the motion you liked.

```
effect.html is close. Fix one thing only: [what looks wrong, e.g. the headline runs past its box at 3 seconds]. Keep the motion, the timing and the loop exactly as they are. Tell me what you changed.
```

Want the 16 effects as one editable animated board, plus a PDF guide? Get it free at https://charliehills.substack.com/p/opus-55-motion-graphics

## prompts/polish.md

## Polish

Three prompts for the last 10%: turn "it feels a bit cheap" into a list of fixes, stop Claude drawing fake UI, and fix one thing without breaking the rest.

### Audit it against Apple's motion rules

A free skill (not mine) turns Apple's design guidelines into rules Claude follows. Install it once, in your terminal:

```
npx skills add emilkowalski/skills --skill apple-design
```

Use this on any animation that feels off but you cannot say why:

```
Use the apple-design skill to audit this animation. Give me a ranked list of everything that feels off, worst first.
```

Paste the fixes back as notes, one at a time.

### Use real components, not drawn ones

If your video shows a product, do not let Claude draw the buttons and cards from scratch. It guesses the spacing, and the UI looks fake (anyone who uses good software spots it in a second). [21st.dev](https://21st.dev) publishes real components with a prompt under each one.

Paste this once, then paste any component prompt straight in:

```
Add this rule to CLAUDE.md: whenever I paste a component prompt or third-party component code, treat it as a structural donor only. Keep its engineering. Replace its demo copy with my real copy, and translate every colour, border, shadow, font and timing to MOTION.md.
```

### Fix one thing at a time

Use this when it is close but not right. Name one thing. It gets you there faster, and it stops Claude changing the motion you liked:

```
effect.html is close. Fix one thing only: [what looks wrong, e.g. the headline runs past its box at 3 seconds]. Keep the motion, the timing and the loop exactly as they are. Tell me what you changed.
```
