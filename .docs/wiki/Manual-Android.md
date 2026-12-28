# Manual: FormPromo on Android

FormPromo for Android runs the same window and engine as the desktop app on a tablet, a phone or a desktop-size Android window. It needs Android 14 or later on an arm64 device. **It is in testing**: it has not yet been checked on a real device for a release, so tell the maintainers what does and does not work.

## Install

1. Download `formpromo-<version>-android-arm64.apk` from the FormPromo release, when the release carries one.
2. Open it on the device and allow the install when Android asks.
3. Open FormPromo.

## The layout follows the device

| Device | Layout |
|---|---|
| A wide window (at least 1024dp) with a mouse or touchpad | The desktop layout |
| A tablet (at least 600dp) | The desktop layout with touch-sized controls |
| A phone | One column, with a scrolling top bar |

The full menu row (File, Edit, View, Window, Help) is always at the top and scrolls sideways when the screen is narrow.

## What works

- Kits, Style, Info and claims, Templates, the Template editor and Preview, as on a computer.
- **Render film**: the film is drawn on the device and encoded with FFmpeg. When it is done Android asks where to save the MP4.
- Sharing into FormPromo: pictures, video and audio shared from other apps join the kit you are working on, with the licence from Preferences, General. `.fptemplate` files opened or shared from other apps are imported.
- Providers and the Assistant.

## What stays on the computer

The app says so where you ask for one of these:

- the Loop export (GIF, WebM),
- FormCut, FormVFX and FormEncoder projects and their contact sheets,
- music analysis (Cut a bed and the measured tempo),
- terminal tabs and agent setup (use Termux instead).

## Saving files

Every save opens Android's save sheet (`ACTION_CREATE_DOCUMENT`): you pick the folder and the name. This is how a rendered film and an exported template are saved. FormPromo says **Saved** with the file's name once the file is in its place; if you close the sheet, nothing is saved and nothing is claimed. A film you did not save stays on the Outputs page with a **Download** button until FormPromo restarts.

Your theme, panel sizes and layout are kept between starts.

## If FormPromo does not start

The screen says why, with a **Try again** button. Version 2.15.1 stopped with "No module named 'opentelemetry'", version 2.16.0 with "library "libjpeg_chaquopy.so" not found", and version 2.16.1 opened on "This window has no session with the engine"; update to 2.17.0 or later.

If the engine stops while you work, FormPromo says so within about five seconds. **Try again** starts it and opens the window again; saved kits and templates are kept, and a change you had not saved is lost.

## Agents in Termux

1. Install Termux from F-Droid or its GitHub releases.
2. Open **View, Termux Agents** (or the dock's **Termux** tab).
3. If FormPromo asks, choose **Allow Running Commands in Termux** and follow the two setup steps, then **Check Again**.
4. Choose **Start Claude Code** (or Codex, OpenCode, Grok Build). Each shows only when Termux has it installed.

Ollama is reached by its address, set in Preferences, Providers.

## Known limits

- A very long film render (over about 30 minutes) can lose media it has not fetched yet.
- Some WebView versions may draw video as black in the render; this has not been checked on a device.

Related: [[User-Manual]] · [[Android]]
