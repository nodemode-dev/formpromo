# Manual: Preview and Outputs

The top bar decides what is built: the kit, the template, the **Cut** (a length such as `s30`), the **Aspect** (16:9, 9:16 and so on) and the **Track**. Preview and every output use the same choice, so what you preview is what you render.

## Preview

With no kit or template the page offers **Pick a kit** and **Pick a template**.

1. Choose the cut and aspect at the top of the page (or in the top bar) and the **Track**.
2. Choose **Build**. **Building the preview** shows while it works.
3. Play the film in the player.

### The player

| Control | What it does |
|---|---|
| Play button, or Space | Play and pause |
| Back button | Back to the first frame |
| Left and Right arrows | One frame back or forward; with Shift, ten frames |
| Loop button | Play again from the start at the end |
| Mute button | Sound off and on |
| The slider | Move to any frame |

The strip under the player lists the scenes.

### The build report

The **Build** card shows the **Length**, **Size**, **Track** and **Checks**. If the build stopped, it shows why (for example a claim with no source, or something the template needs that the kit lacks). The tabs list the **Shots**, the **Claims** used, the claims still to **Check**, **Notes**, and the **Credits** the film carries.

## Outputs

Each output has a card with its state (**Ready**, **Starts on demand**, **Checking**, **Busy**, **Needs setup** or **Not found**), its options and one button.

| Output | Button | What you get | Options |
|---|---|---|---|
| **Film** | **Render film** | The finished MP4, rendered by FormPromo itself from the takes, with the music bed | **Motion blur, 1 to 8**, **Sound design**, the output file or folder (default: the kit's builds folder) |
| **FormCut** | **Export to FormCut** | A FormCut project (`.fc`), written by FormCut | The output file or folder |
| **FormVFX** | **Export to FormVFX** | A FormVFX project (`.fvxproj`) with the template's slots as Template Controls, written by FormVFX | The output file or folder |
| **FormEncoder** | **Encode and deliver** | Delivery files, one per kit target, encoded by FormEncoder from FormCut projects and verified | **Aspects and presets**, the output folder (default: the deliver folder inside the kit's builds folder), a time limit |

FormCut, FormVFX and FormEncoder must be installed, because each writes its own project. FormPromo finds them where FormPortal installed them or in the usual install folders. The options are remembered for the next start.

For FormCut and FormVFX projects, **Contact sheet** renders six frames of the project and shows them as one picture.

While a job runs its card shows progress and **Cancel**; the Jobs list in the status bar shows every job. A cancelled or failed render never replaces the film already there.

### Builds in this kit

The list of what was exported from the kit (**Nothing exported from this kit yet.** at first). Each build shows the **Files written**, with **View**, **Download** and **Show in the folder** (desktop). **Save as template** keeps a build's cut and aspect as a template of your own. A build and its files are named after the template, the cut, the track and the aspect (`launch-film__c26__graphite-run.mp4`), so films from two templates stay side by side.

## Loops and other exports

A looping GIF or WebM is not on the Outputs page. Make it from the command line with `./formpromo export loop --kit <kit> --template <template> --cut <cut>` (options `--format gif|webm|both`, `--width`, `--fps`, `--budget-kb`), or ask an agent to use the `export_loop` tool. Loops are made from a desktop film render, so they are not available on Android.

## Step by step: deliver every aspect

1. On Kits, Targets and motion, add a target for each place the film goes (id, cut, aspect).
2. On Outputs, on the FormEncoder card, tick the **Aspects and presets** you want.
3. Choose **Encode and deliver**. FormEncoder writes one file per target and verifies it.

Related: [[User-Manual]] · [[Manual-Templates]] · [[Manual-Android]]
