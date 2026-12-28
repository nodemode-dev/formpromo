# Changelog

## v2.17.1 · 2026-12-25

A fix release: templates, films and kits keep what you made, and films come out at the right length with music to the end.

### Changed

- Templates: a slot can no longer show a claim's words without its source. Such a slot is refused with a message that says how to bind it, also in a template of your own, which stops building until you change the slot. Before, the claim appeared with no source and no "Not yet verified" label, even when it was marked cut. No built-in template is affected.
- Builds: films, projects and build documents are named after their template too, such as `launch-film__c26__graphite-run.mp4`. Files made before keep their names and stay listed.
- Music beds: a bed the track is too short for is refused, and the message gives the longest one it can fill. Before, the music stopped part way and the rest was silent. When the drop comes late in the track, the bed starts a few bars earlier.
- Motion blur works at every step: a lower number renders faster, a higher one is smoother. Before, 2 to 8 gave the same film. The default looks as it did; 5 to 8 take longer than before.

### Fixed

- Importing a template with Replace keeps your own version when the file is damaged, and says so. Before, your version was deleted first and lost.
- Kits: what an agent adds while you type in the same section stays. Before, your next save removed it.
- Kits: a colour you typed is never replaced by one an agent sampled.
- A second template no longer writes over the first one's film, project and build document.
- An export that fails half way leaves your earlier FormCut project as it was.
- A target with a frame rate other than 30 makes a film of the right length. Before, 15 seconds at 60 frames a second came out as 7.5.
- Replacing a video in a kit shows the new one in the preview and the film. Before, the old recording was drawn, at its old length.
- FormCut and FormVFX projects: takes with an odd width or height, and takes in a folder with an apostrophe in its name, are no longer missing.
- A long headline no longer stops the FormCut export, and the film shows it to its last letter.
- Subtitle files saved in Windows-1252 or UTF-16 work, accents included. Before, Preview and Render film stopped with a decoding error.
- Two claims with the same wording each show their own source.
- A colour in a kit that is not a real colour is drawn in FormPromo's own, and a poster is refused with the reasons when its kit is not valid.
- Windows: cancelling a film render leaves no unfinished file in the builds folder.
- Exporting a template leaves nothing in the temporary folder.
- FormVFX panel: its instructions say how to install it so that it works, as an HTML panel in FormVFX and not through FormPortal.

## v2.17.0 · 2026-12-28

FormPromo opens on Android, and a start that goes wrong has a way back.

### Fixed

- Android: FormPromo opened on "This window has no session with the engine" and went no further. The window now receives its key and opens.
- Android: in the Template editor on a tablet, the player's position slider was too short to drag. It now has the full width.
- Android: the choices for aspect and wave, the template tags and the side panel's button were small for a finger. They are now at least 36 pixels.

### Added

- Android: when the window does not open, or the engine stops while you work, FormPromo says what happened and has a Try again button. Saved kits and templates are kept.

## v2.16.1 · 2026-12-26

FormPromo starts on Android.

### Fixed

- Android: FormPromo did not start and showed "library "libjpeg_chaquopy.so" not found". The app now carries every library its pictures, fonts and film timing need, and a build that lacks one is stopped before it is released.

## v2.16.0 · 2026-12-25

FormPromo starts on Android again, and the telemetry package that stopped it is gone on every system.

### Fixed

- Android: FormPromo did not start and showed "No module named 'opentelemetry'". It starts again.
- Android: exporting a template opens Android's save sheet, and FormPromo says Saved, with the name you chose, once the file is in its place. Closing the sheet claims nothing.
- Android: your theme, panel sizes and layout come back at each start. They were lost when the app started again.
- Android: the window shows what changed while the app was in the background. A dead connection used to go unnoticed for a while.
- Android: menus stay open when the on-screen keyboard appears, and the field you type in stays in view.
- Android: controls no longer overlap or leave the page on phones and upright tablets. A tablet with a pen or touch screen gets the tablet layout, not the desktop one.
- One window that stopped answering no longer holds up the other windows or the engine.
- Template editor: a drag of a step that is interrupted changes nothing.

### Added

- Android: when FormPromo cannot start, the screen says why and has a Try again button.
- Android: a rendered film stays on the Outputs page with a Download button, so closing the save sheet does not mean rendering it again.
- Touch: a finger near the edge of a panel or a timeline step takes hold of it. A mouse works as before.

### Changed

- Privacy: the opentelemetry package is gone on macOS, Windows, Linux and Android. It came with the web framework FormPromo is built on, FastAPI, whose newer versions require it. FormPromo never used it, and the packages that send data were never installed. FormPromo uses the FastAPI version without it, and the project's checks now fail when a known telemetry package comes in.
- Android: the usage statistics that Google's WebView can send are turned off for FormPromo.
- Android: pages no longer show paths inside the app's private storage, and media is added with Choose files.

Android was checked on a computer that imitates it, not on a phone or tablet, and no APK was built for the check.

## v2.15.1 · 2026-12-23

A small fix release.

### Fixed

- Right-clicking the window or a preview no longer opens the browser's menu (Back, Refresh, Save as, Print). Text fields and the terminal keep Cut, Copy and Paste.

## v2.15.0 · 2026-12-21

### Fixed

- Windows: FormPromo starts without unpacking its engine first. Two ways a start could hang are closed: the engine no longer asks a Windows service (WMI) that may never answer, and nothing it loads or starts can wait on the pipe to its window, which stopped FormWav on one PC. Neither was reported for FormPromo. If the engine does not start, a dialog says so with its last lines and where its log is, instead of nothing appearing.
- Agents: Claude Code, Codex and the others get an answer from FormPromo's MCP server at once, also when FormPromo is not open. The engine starts when a tool is first used.

### Changed

- Agents: `./formpromo run mcp` starts the MCP server, the same words as in every Form app. `mcp` still works, and `./formpromo run mcp --check` prints the version and how many tools it has.
- Menus: on Windows and Linux the menus work from the keyboard. Alt or F10 goes to the menu bar, Alt with a letter opens a menu, the arrows move, and a letter jumps to an item. Value lists look like the rest of the window instead of the system's.
- Agent dock: the tour shows once, the first time you open the dock. Skip or finish it and it stays away, after a restart and after an update. Preferences, Workspace, Show agent dock tour again brings it back.
- Preferences: drag the window by its title; it stays where you put it. The arrow keys move through the sections, and Ctrl or Cmd and comma closes it again.
- Themes: all 26 Form themes are here, with Aurora, Cocoa, Dusk, Fjord and Graphite new. FormPromo's other looks are under More looks.
- Home: Preferences sits at the foot of the side panel under Help and Local only, and the panel's edge can be moved with the arrow keys. Double-click it for the usual width.
- The settings button has the same gear as the other Form apps.
- Providers: opening the page no longer asks the system keychain for every key; it shows the last four characters of a stored key instead.
- The desktop app keeps the window's settings with the app, so they survive a restart and an update.

## v2.14.1 · 2026-12-16

A small fix release.

### Fixed

- Android: the app now carries its FFmpeg, so Render film encodes the MP4 on the device; before, the build found no Android FFmpeg to put in the app.
- Licences: the third-party notices name the FFmpeg release FormPromo now downloads, 7.1.5-3.

## v2.14.0 · 2026-12-15

- Android: FormPromo for Android (Android 14 or newer, arm64) runs the same window and engine on a tablet, a phone or a desktop-size Android window: kits, style, claims, templates, the editor and the preview. The layout follows the device: the desktop layout on a wide window with a mouse, a touch-sized one on tablets and one column on phones, with the full menu row always at the top, scrolling sideways when narrow
- Android: Render film draws every frame on the device and encodes the MP4 with FFmpeg, then asks where to save it. The Loop export and FormCut, FormVFX and FormEncoder projects stay on the computer, and the app says so where you ask for them
- Android: `.fptemplate` files open from other apps, and pictures, video and audio shared to FormPromo join the kit you are working on, with the licence from Preferences. Exported templates and other downloads go through Android's save sheet
- Android: agents run in Termux. The dock's Termux tab starts Claude Code, Codex, OpenCode and Grok Build when Termux has them, or shows the two steps that allow it; Ollama is reached by its address. Other Form apps signed with the same key find FormPromo's engine on the device
- Providers: Preferences, Providers sets a language model provider (OpenCode at its current address, OpenCode Go, Anthropic, OpenAI, xAI, Google, OpenRouter, Ollama, LM Studio, or your own OpenAI-compatible address) with its model and key, and lists the models it offers. Keys go to the system keychain, or to an encrypted file readable only by you when there is none, and only ever to their own provider
- Assistant: a new tab in the terminal dock (View, Assistant) takes a request in words and runs FormPromo's own commands through the chosen model. It is off until you turn it on in Preferences, Providers
- Agents: OpenCode and Ollama join the dock, Home and the Install commands. OpenCode opens connected to FormPromo; Ollama runs the model chosen for it. Grok is now called Grok Build everywhere
- Window: on Linux and Windows FormPromo draws its own titlebar with the icon, the menus, the title and minimise, maximise and close; drag or double-click empty titlebar space, and resize from any edge. A Window menu joins File, Edit, View and Help. Linux has Use the desktop's titlebar in Preferences, Interface, which puts the menus in a row under the desktop's titlebar
- macOS: the menus are only in the menu bar at the top of the screen; Menus in Window is gone
- FormPortal: FormCut, FormVFX and FormEncoder are also found where FormPortal installed them, including an apps folder you chose in FormPortal
- Checked: the engine and interface test suites, the type check, the production build, `cargo check` of the desktop shell, the Android engine started on Linux with a stand-in key (window claim, outputs, providers, MCP), MCP `initialize` and `tools/list` over stdio (37 tools), the Kotlin of the Android app compiled with its Android wheels, and the notices, counts, text and agents checks. Not run: an APK build, the app on an Android device (the on-device film render, Termux, sharing and the save sheet), the titlebar on a real Linux or Windows desktop, the macOS menu bar, live provider calls, and the window smoke

## v2.13.0 · 2026-12-11

- Agents: `./formpromo agents install` and the Install button on the Agents page set up Grok Build too, so Grok started anywhere on the computer (not only in FormPromo's own dock tab or in this repository) has the formpromo MCP server and the harness skill. FormPromo adds its own `[mcp_servers.formpromo]` table to `~/.grok/config.toml` (or `$GROK_HOME/config.toml`), keeps every other setting and comment in the file as it was, copies the file to a `.bak` beside it first, and leaves a file it cannot read safely alone with a message
- Agents: the Agents page has a Grok row with the same Installed, MCP and Skill chips, What will change and Install as the other four, and `./formpromo agents status` lists Grok and says for every client whether the MCP server is set up
- Agents: `./formpromo agents uninstall` takes FormPromo's MCP server out of Claude Code, Codex, Cursor, Antigravity and Grok again (or the ones you name, `--dry-run` to see first), with the same backups; the skill folders are kept because several agents read them
- Developers: the capture scripts that drive Claude Code (`run_cc.py`, `pilot_cc.py`, `shots/agent.py`) find it the way FormPromo does and pass the prompt on standard input, so they run on Windows, where Claude Code is often a `claude.cmd`
- Checked: 1100 engine tests, 1883 interface tests, the type check, the production build, and the text, counts, packages, paths, notices, compile and agents checks pass on Linux; Grok's file was written, rewritten, left alone and removed in scratch home folders (empty, with other servers and comments, with an old formpromo table and sub-table, with Windows line endings, with an inline entry, and not TOML); the capture start was checked with a stand-in program. Not run: Grok Build itself, a Windows machine, a real Claude Code capture session, the window smoke, and the desktop build

## v2.12.0 · 2026-12-10

- Agents: Grok (xAI's Grok Build, the `grok` program) is the fifth agent program beside Claude Code, Codex, Cursor and Antigravity. It gets a button in the terminal dock when it is on the computer and opens in a tab with the FormPromo server already connected through a `.mcp.json` of its own, which is removed when the tab closes
- Agents: the dock has an Install button for any of the five programs that is missing, and the command palette has Install Claude Code, Install Codex, Install Cursor, Install Antigravity and Install Grok. One click runs the maker's own install command in a new terminal tab (PowerShell on Windows, your shell elsewhere) with the command shown at the top; when it finishes, FormPromo looks for the program again and opens it
- Agents: the dock is the family's module 2.3.0, and when it opens with no tab it opens Claude Code when it is installed
- Agents on Windows: the Claude Code tab and `./formpromo claude` start when Claude Code is a `claude.cmd` that FormPromo cannot read. The instructions it gives Claude Code go in a private file instead of on the command line, file paths with spaces use their short names or a copy in the tab's folder, and a first message the command line would change is typed into the tab once it is ready
- Terminal on Windows: the Terminal tab starts your shell when `COMSPEC` is in quotes or names a file that is gone, falling back to `cmd.exe` and then PowerShell
- Themes: 26 themes. New are FORM-DARK, AMOLED Black (true black on every surface), Paper, Mist, Sage and Blossom; FormPromo's own themes stay. Ember, Violet Haze, Slate, Mono Ink, Deep Ocean, Rose Noir, Terminal Green and High Contrast are no longer listed, and anyone who chose one keeps it. New users start with FORM-DARK and FormPromo's pink accent; existing users keep their theme and accent and can switch at any time in Preferences, Interface
- Themes: text on accent-coloured buttons, the selected Preferences section and badges is black or white, whichever reads better on the accent you chose
- Interface size: Preferences, Interface sets the size of the whole window to 75, 90, 100, 110, 125 or 150%, or any size from 50 to 200%. The View menu and the command palette have Zoom In, Zoom Out and Actual Size, and Ctrl or Cmd with + and - change it, 0 goes back to 100%. The desktop app uses the window's own zoom, so text stays sharp, and the size is applied before the window first shows. Reset All Preferences also resets it
- Linux: the AppImage adds FormPromo to your applications menu, with its icon, the first time it starts, and says so once with a Remove button. Preferences, General has "Add to the applications menu (AppImage)" to turn it off or on at any time. The deb and rpm keep their own entry
- Home: the side panel header shows the name and "by nodemode.ai" each on one line beside the FormPromo mark
- Security: the window now claims its session once with a one-time code and sends a window key with every request; pictures, files and streams load through short-lived signed addresses, and the address no longer carries anything secret. Outside agents reach `/mcp` only with the agent key FormPromo writes at each start, and every changing tool asks per call with all its arguments shown, secrets masked. Jobs and terminals belong to the MCP session that started them, and path arguments are checked exactly
- Fixed: Linux AppImage no longer crashes at start on Wayland desktops; it uses the system's Wayland libraries when present; FORMPROMO_BUNDLED_WAYLAND=1 keeps the AppImage's own copies; deb, rpm and Flatpak are not affected
- Fixed: the Windows installer ends a running FormPromo engine before it replaces or removes its files, so an engine left running no longer makes the install stop with an error
- Checked: 1100 engine tests, 1883 interface tests, 21 window smoke and capture tests, the type check, the production build, `cargo check --locked` of the desktop shell, and the text, counts, packages, paths, notices, compile and agents checks pass on Linux; Home and Preferences were looked at in headless Chromium at 75%, 100% and 150% and in FORM-DARK, AMOLED Black and a saved older theme. Not run: Windows, macOS, a real Wayland desktop, real installs of the five agent programs, and signed builds

## v2.11.0 · 2026-11-30

- Menus: a menu from the menu bar always opens just under its button and never covers the bar. It is at most three quarters of the window tall, and the rest scrolls. Before, in a very short window a long menu could open over the bar
- Menus: a menu that is cut off shows a soft fade and a small down arrow at its bottom while more rows are below. Both fade away at the last row and come back when you scroll up. A menu that fits shows neither
- Menus: the kit switch and the menus opened from buttons on the pages keep opening at their button, and now also stay under the menu bar, take the same three-quarter cap and show the same hint
- Menus: Home and End move to the first and last row
- Checked: 1875 interface tests, the type check, the production build and the text check pass on Linux; the four menu bar menus were measured in headless Chrome at 1280x800 and 1000x480 with the CPU slowed 4 times. Not run: the engine tests, the desktop build, the window smoke, the kit switch and page button menus in a browser, and a Windows machine

## v2.10.5 · 2026-11-29

- Agents on Windows: an agent installed as a `.cmd` or `.bat` program is started as the program its launcher names, so a path with a space in it works. When the launcher cannot be read, arguments holding characters the Windows command line would treat specially are refused with a message that says to pass such text through standard input or a file instead. The Claude tab starts the same way
- Kits: two edits to the same kit made at the same time no longer overwrite each other, and two saves at once no longer collide on one temporary file. On Windows, adding a file in place from a different drive than the kit records it by its full path instead of failing
- Renders: a film that is cancelled or fails no longer replaces the film already there; the new film takes its place only when the render finishes. Stopping the engine stops every render it started, including ones an agent started, and on macOS and Linux a render left behind by an engine that has gone away stops itself
- Checked: 907 engine tests, 1871 interface tests, the type check, the production build, the text, counts, agents, packages and paths checks pass on macOS. Not run: the desktop build, the window smoke and a Windows machine

## v2.10.4 · 2026-11-28

- Style: a font file you add to a kit and choose in Style is used in the film and the preview, with no flash of another font and nothing fetched from the network. `kit check` notes a Style font that is neither in the kit nor one FormPromo bundles. Text fitting in the templates still assumes Inter's widths, so a much wider or narrower font may fit differently
- Opening a `.fptemplate` file: the window can load only the file the system opened FormPromo with. Any other path is refused
- Agents: `kit_check`, `music_beds`, `lint`, `beat_grid` and `build_status` can copy the sample kit into your workspace, so they are no longer marked as read only and ask first under the Ask policy. A tool that always asks says so when it is blocked
- Intro skill pack: the icon animation frames and the two icon sequences are removed. They were the owner's proprietary work, never under this repository's licence, and were marked as such before removal. The pack describes the technique in its own words and names five finished builds
- Icon skill pack: rebuilding the icon data keeps only the 139 credited brand icons, and that set is named "Brand marks (from LobeHub and Lucide)"
- Checked: 860 engine tests, 1871 interface tests, the type check, the production build, the text, counts, packages and paths checks pass on Linux; all 76 templates and both example kits validate; a kit font was staged and seen in the film page in a headless browser. Not run: the desktop build and the window in a browser

## v2.10.3 · 2026-11-28

- Kits: audio you add with the role `music`, or with no role when the kit has no music yet, becomes the kit's music track, with its tempo and markers measured. The Kits page offers `music` as a role and shows which audio is the bed. A build still needs a bed cut for each template cut ("Cut a bed"); without one it stops and says which cut has none
- Opening a `.fptemplate` file from the file manager opens FormPromo's Import template dialog for that file, and the imported template is selected on the Templates page. Before, nothing happened. Opening one from the macOS Finder while FormPromo is already running is not in this version
- Agents: `export_film`, `export_formcut`, `export_formvfx` and `encode` take `wait: false`, which starts a job in the render queue and returns its id at once. `job_status` reports state, progress and the output file, and `job_cancel` stops a job the agent started. The server answers other calls while a render runs. The server has 37 tools
- Agents: `terminal_send` asks you every time and shows the text. `kit_add_assets` refuses files that are not media, dot-files, FormPromo's own settings and system folders. `kit_get` asks once per session, because it copies the sample kit in
- Film: the film page reads the Display, Body and Mono fonts chosen in Style and waits for fonts before it draws text. Kit font files do not reach the film yet, so a font that is not one FormPromo bundles still draws in Inter
- Icon skill pack: Remix Icon is removed. The bundled copy held 41 icons first released under Remix's newer licence, which forbids use in another icon library. 289 of the 428 "Customized" icons are removed because no licence could be traced; the 139 kept are credited to LobeHub and Lucide. The pack has 36,769 icons in 11 sets
- Intro skill pack: the 102 reference samples with no recorded source or licence are removed, with the script that rebuilt their pages. The technique catalogue describes each technique in the pack's own words
- Every package carries the LGPL 2.1 text as `licenses/LGPL-2.1.txt`, for the WebKitGTK, GTK, libsoup and GStreamer libraries the AppImage includes
- Checked: engine tests, interface tests, the type check, the production build, the text, counts, packages and paths checks pass on Linux; all 76 templates and both example kits validate; the job tools were run over the live server. Not run: the desktop build and the window in a browser

## v2.10.2 · 2026-11-28

- FormPromo is released. The README has a released badge, the current description, and ends with a note that it is still being developed and tested
- Claims: a claim with no source stops `kit check` and every build, and the message names the claim. Before, a blank source passed
- Claims: a claim still under check shows a "Not yet verified" tag on every scene that uses it, in the preview and in the film. Before, it showed with no mark
- Agents: an agent can write output files only inside the project folder, the workspace and its output folders, Downloads or Documents. Any other path, a path with `..`, or a link that leads out is refused, and the message names the allowed folders
- Agents: `terminal_send` and `terminal_open` are marked as tools that act outside the app, and the tools that change a kit or write a film or an export are marked as tools that can replace your work
- Agents: in a copy of the repository with nothing installed, `formpromo mcp` says at once to run `./formpromo install`. Before, it waited about a minute and gave the wrong advice
- Editor: the "Pick a template to edit" screen fully covers the playhead and the timeline lines
- From source, film export uses the engine's own Python. When Playwright is missing it names `./formpromo install-desktop`
- The template list in `templates/README.md` links to each template again
- Credits: the icon sets and the Lottie player in the two bundled skill packs are credited in the packs, NOTICE.md and LICENSES.md, with Solar under CC BY 4.0; brand logos are stated to be trademarks of their owners
- The updater address names the `nodemode-dev` organisation
- Checked: 860 engine tests, 1871 interface tests, the type check, the production build, the text, counts, packages and paths checks pass on Linux; all 76 templates and both example kits validate. Not run: the desktop build, a full film export after these changes, and the editor in a browser

## v2.10.1 · 2026-11-25

- The dock's agent menu no longer overflows the dock when an agent program is missing: a missing program shows the dock's own short note, and the menu scrolls inside the dock
- A 3-digit accent colour no longer gives an invalid dim accent before first paint
- `paths-check` passes again: example paths inside the test folders are not findings, and the family's shared program lookup is allowed by name
- The dock and Home were run in Chrome against the live engine, also with the CPU and network throttled: no layout shift on opening the dock or on first terminal output

## v2.10.0 · 2026-11-25

- The terminal dock is the Form family dock (2.2.1): terminals, Claude Code, Codex, Cursor and Antigravity tabs, with space reserved before first paint. Tabs an agent opens are read-only, as the family contract defines them
- Antigravity is supported everywhere the other agents are: `./formpromo agents`, the Agents panel, the docs
- Home follows the family layout: brand, the open kit, an Agents group, Local only, a side panel you can resize and hide, placeholder cards while lists load
- A test suite: 1,864 interface tests (vitest) and 852 engine, pipeline and script tests (pytest), run by `./formpromo test` and in CI
- Community files: a code of conduct, a contributing guide and a security policy
- Fixed, in the engine: Claude Code's token is no longer on its command line; shell tabs no longer receive the in-app token; closing a tab twice is not an error; a missing agent program answers 409
- Fixed, in the pipeline and scripts: capture reports for takes of 2 to 8 steps; the size gate compares bytes; a malformed package manifest is reported, not a traceback
- Fixed, in the interface: the agents window count at start; encoder presets leaking between panels; a stale job error; a saved claim shown twice; scene duplicate, move and delete in the template editor; the clock at 59.96 seconds; Escape in a menu with every entry disabled; an empty slider value; 3-digit accent colours
- Removed: the Terminal height preference, which the family dock replaces
- The README has its Code size table again

## v2.9.4 · 2026-11-03

- The README is rewritten to the Form family layout, with screenshots of the app

## v2.9.3 · 2026-11-03

- The app icon is the unified family icon on the desktop, in the browser tab and in the README
- The compiled app, its windows and its page titles are named FormPromo
- The repository lists its code owners

## v2.9.2 · 2026-10-31

- The Windows desktop app no longer opens to a blank window on PCs where an installer set the `.js` file type to `text/plain` in the registry
- Film and Loop export no longer need ffmpeg or Chromium installed: the desktop app downloads its own LGPL ffmpeg on first run and Chromium the first time Film needs it, and checks what it downloads
- On Linux the packages pull in GStreamer's plugins, so the film preview plays on a fresh install

## v2.9.1 · 2026-10-30

- On Windows a failed install step (the engine's venv, pip, `npm ci`) now fails `formpromo install` and `formpromo install-desktop` instead of being reported as success
- On macOS every binary in the engine folder inside the app is signed with the Developer ID, hardened runtime and a secure timestamp, so the app can be notarized
- Line endings are fixed in the repository: LF for everything, CRLF for Windows scripts on checkout

## v2.9.0 · 2026-10-29

- The sample kit is replaced when this build ships a newer revision of it: a copy made by an earlier build (which still said Apache-2.0) is moved aside to `formpromo-sample.old-<stamp>`, never deleted, and the posters drawn from it are retired; everything in the sample now reads GPL-3.0-only
- The sample's timing beds are generated inside the engine the first time the kit is used, so the sample kit has its music in the desktop app too
- The template editor has real controls: pick a scene type to add, and in the Scene tab set how it looks and moves (the card wall rises together, one by one, as a ripple from a corner or the centre, as a wave, or at random), with sliders, switches and colour pickers, per aspect if you want, and a preview that follows; slots pick kit assets from a menu, and the inspector can be resized
- Scene settings are one catalogue, `contracts/scene-params.json`, served at `GET /api/scene-params` and as the MCP tool `scene_params`; values outside it fail the check
- Every page fits the window without a page scroll: Templates tiles fill the width, Import and New blank sit at the right, Kits and Preview use tabs, and Info, Style, Agents and Outputs are laid out in columns that adapt to the window
- Home lists every page of the app, your kits and templates, with no half-shown row at the bottom
- Style needs no scroll, and its preview is editable in place: the name, tagline and address, colours and fonts
- Preferences use a gear icon, no longer the same sun as the light theme

## v2.8.0 · 2026-10-29

- A command palette (Ctrl or Cmd Shift P, and Cmd K on macOS) that finds and runs any command, also first in the View menu
- Add from disk works in the browser too, through a file browser in the window; in the desktop app Show in folder now opens the file manager at the file
- The template viewer and the agent consent prompt use the same dialog as everything else; a menu never stays open over a dialog, and a new consent request always starts on Decline
- A window that fails to start shows why instead of staying blank
- Fixes: thumbnails that kept an old picture, kit fonts that made the style card jump, a missing poster asked for again and again, the editor's preview squeezed in a small window, a timeline drag that could stick, a minute's wait on a preview page with no film, a menu that would not close from its own button, and icon sizes
- Checks cancel a pull request's older runs and stop any job after 20 minutes

## v2.7.0 · 2026-10-29

- On macOS the engine ships as one folder inside the app and starts by path, so the app no longer unpacks it to a temporary folder at every launch
- The icon sources moved to `assets/`, and the Windows Store tiles were added to the icon set
- The window's styles use the Form family's token names throughout; nothing on screen changes
- A language scaffold like the other Form apps, English only for now
- The README follows the family's order, with a Desktop section

## v2.6.0 · 2026-10-29

- The desktop app can update itself from the formpromo-updates feed, offering a new version in a dialog once release signing is set up
- `./formpromo help` lists every command, and new ones match the other Form apps: `boot`, `backend`, `frontend`, `build-window`, `freeze`, `lint-text`, `counts` and `clean`
- Checks also run the text rules, every shell script, the Python compile, the agent skills against the engine, and the README's new Code size table
- A wiki (Getting Started, Architecture, Desktop, Agents, Releasing), the branching rules, and the FormVFX panel's contract in `docs/PLUGINS.md`

## v2.5.0 · 2026-10-29

- Preferences like the other Form apps (Ctrl or Cmd comma, the gear, or Edit > Preferences): a side rail of sections, each a card you can fold, following the section in view
- General: startup choices (Home at launch, the Templates page, reopening the last kit and template), the licence and role new files take, where your workspace, kits, templates, engine data and agent folder are, and Reset All Preferences
- Interface: the 28 themes as chips, the accent with a custom colour, its strength, Reduce motion, and on macOS Menus in the window
- Workspace: the terminal's open state and height, and forgetting the remembered kit and template
- Plugins: the outside-agent policy and remembered agents, and whether FormCut, FormVFX and FormEncoder are running or installed
- Preferences are kept in one checked store, carried over from the old one on first start

## v2.4.0 · 2026-10-29

- Menus like the other Form apps: File, Edit, View and Help in the title bar, and on macOS the same menus in the menu bar with About, Settings (Cmd+,), Hide and Quit, plus a Window menu
- View lists the eight pages with their Alt+1 to 8 keys and ticks the one on screen, the terminal, and Light Theme
- On macOS the Edit menu's Undo, Redo, Cut, Copy, Paste and Select All work in every text field
- Menus in Window keeps the menus in the title bar on macOS from the next start (View menu and Settings)
- Every shortcut runs through one list of commands; F1 opens Help

## v2.3.0 · 2026-10-29

- A Home screen like the other Form apps: Start with a greeting, "Make a promo film" with New kit and Open a kit, your recent kits with their pictures, templates with their posters, and six film-format tiles that open the matching templates; plus Kits, Templates and Outputs pages with filter, sort and grid or list view
- Home shows at launch when no kit is open (a switch in Settings turns that off), and comes back from the logo at the top of the rail or Ctrl or Cmd Shift H; Escape, any page or opening a kit leaves it
- Ctrl or Cmd N starts a new kit, Ctrl or Cmd O opens the list of kits, and Help lists the keys
- Drop files anywhere on the window: a .fptemplate is imported, media goes into the open kit
- The engine lists each kit's cover picture and when it last changed

## v2.2.0 · 2026-10-29

- A title bar across the top, as in the other Form apps: the open template (or kit) at the left with a dot while it has unsaved changes, "formpromo" in the middle, and the light or dark switch, Terminal and Settings at the right; on macOS it lines up with the window buttons
- The window title reads "name - formpromo" and reaches the desktop window
- A 28 px status bar across the bottom: the engine's version and connection, the machine's memory (amber above 85 percent), the running job's message, and a Working indicator that opens the list of running jobs with Stop; quick jobs never flash it
- The engine reports the machine's memory in its health reply
- The top bar's job pill and the rail's Settings, Terminal and connection dot moved into the title and status bars

## v2.1.0 · 2026-10-29

- The window uses the Form family's colours and type: Studio Dark surfaces by default, the family's status colours and system font stacks, with FormPromo's pink accent kept
- 28 themes, light ones included, chosen in Settings with the accent and its strength; the chosen theme is on screen from the first frame, with no flash
- The open terminals follow the theme
- Menus have the family's glass surface
- The kit list starts right under its header; the New kit form opens over the list instead of leaving a gap above it

## v2.0.9 · 2026-10-29

- No scrollbar is drawn anywhere in the window, as in the other Form apps; everything still scrolls
- The template editor's scene rows no longer shift their text when the pointer moves over them
- The preview's shot and claim lists update in place after a build instead of being rebuilt
- Picking another asset in the kit drawer fades the old picture out and shows the new one once it is ready, instead of leaving the old one up
- The drop zone's title no longer runs under its buttons in a narrow window
- Tab stays inside dialogs and the agent consent prompt, and app shortcuts stay off while the prompt is open
- The template viewer has the same head and foot as every other dialog, and a dialog opened over it keeps Escape
- The splash uses the Form family's colours, the window shows itself without waiting on a script chunk, and fonts get the family's 2.5 s
- On macOS the top bar is 38 px like the title row and clears the window buttons

## v2.0.8 · 2026-10-28

- 76 built-in templates: 37 new ones in wave 5, each shaped by a recipe from the form-motiongraphic, intro-ai-skillset or ui-ux-icons-skills skills, in 16:9, 9:16 and 1:1 (and 4:5 where it suits), with FormCut and FormVFX output
  - Explainers: Problem and solution, Annotated explainer, Fast explainer, Questions answered, Three ways to use it
  - Launch: Keynote reveal, Countdown to launch, Feature tour in chapters, Command-line demo, Shortcuts
  - Data: Benchmark race, Growth over time, Numbers at a glance, Milestone, How it compares
  - Social: Reel with a hook, Talking head with captions, Tips list, This or that, Cover loop
  - Brand: Logo morph, Boot splash, Exit sting, 3D title sequence, Brand style reel, Icon set, Themes, Micro-interactions
  - Community: What people say, Roadmap, Newsletter, Webinar or live session, Thank you contributors, Works with
  - Pieces: B-roll drift, Chapter transitions, Screenshot showcase
- 45 new scene types in the film renderer; SVG logos, icons and stills reach the film (unsafe SVG is refused with a note); the full palette, type and never list reach every scene
- FormCut and FormVFX draw list text, both pictures of a choice, bar races, growth lines, KPI tiles and comparison tables
- Every new template was judged by three rounds of independent critics on contact sheets and fixed after each round; the last round's findings were fixed and checked frame by frame, not judged again by a critic
- Lint reads list slots as lists, checks quotes one at a time and skips the holds rule for films that are mostly continuous; the cover loop joins the loop checks
- A long title on the event card no longer prints over its date
- The sample kit is captured again from the v2.0.8 window with all 76 templates, and every gallery poster is drawn again from it; its copy and claims cover the new templates, with Example text where FormPromo has no such content (testimonials, webinars, newsletters) and Illustrative data on sample numbers
- The gallery's wave filter has wave 5

## v2.0.7 · 2026-10-28

- The Kits page sets the kit's motion profile and safe zone, each claim's evidence kind and chart points, and a transcript's caption offset and cuts
- Editing a claim on the Info page keeps its evidence and chart data
- FormCut and FormVFX projects draw the chart scene (title, "Illustrative data" or target label, values and labels; bars in FormVFX) and the caption pages; a scene a host cannot draw becomes a titled placeholder with a note instead of nothing
- The form-motiongraphic skill ships with FormPromo: 27 motion recipes tailored for FormPromo and the Form family, routed through FormPromo's own tools first, with MIT material from lottiefiles, howseen-ai, Barty-Bart, charlie947 and haidrrrry attributed in its NOTICE and in LICENSES.md, and its royalty-free sound bank, fonts and demo clips

## v2.0.6 · 2026-10-28

- Motion profiles (calm, crisp, lively) set the eases, holds and overshoot of every scene from one kit field
- Text effects: a highlight sweep behind a word and a cycling word in a fixed line
- A chart scene that draws numeric claims, each marked measured, target or sample; sample data carries an "Illustrative data" label
- Safe-zone presets for feed, stories, YouTube and App Store frames; text scenes stay inside the zone, `lint` checks it and `--safe-overlay` shades it on stills
- Word-synced captions from an SRT or VTT transcript, drawn in the film with the spoken word lit, and written as `.srt` and `.vtt` beside the export
- Placeholder copy in a kit is labelled "Example text" on screen until it is replaced
- The launch film's music stays up under the end card: `formpromo music ending` lands the track's own close on the cut's last hit
- The 15 second What's new cut builds again on fixed feature bars
- The repository's history no longer carries attribution trailers on four early commits; tags v1.0.0 and v1.1.0 moved with them

## v2.0.5 · 2026-10-28

- `formpromo lint` and `check-film` (also MCP `lint` and `check_film`) catch pops, jumps, frozen or blank stretches, a bad loop seam or ending, a weak mix or mono fold, a loud muted layer, and export settings a channel rejects
- Contact sheets by beat, strip, overview, phone or named frames; a beat grid for any track; loop exports as GIF and WebM
- Brand intake: a never list, reference frames, palette origin, licence classes, channels, and credits written beside every export; a brief and a scored review ladder in the harness
- Two of the owner's skills ship with the app: intro-ai-skillset for stings and intros, ui-ux-icons-skills for the window's theme and icons
- The window has a smoke test (F7) in CI
- The sample kit is copied into your kits folder on first use and shows a configured product; motion blur takes as many sub-frames as each move needs; holds keep moving; tall frames are filled

## v2.0.4 · 2026-10-27

- Click a template in the gallery to watch it in every size it makes, side by side, each cut selectable, from your kit or the sample kit
- The window opens on the Templates page; Settings (the gear on the rail) has the switch to turn that off
- The films' clicks, typing ticks and whooshes are muted: they stay in the MP4 as a second audio track that plays only when chosen
- Films and captures draw the stylized FormPromo cursor, white with a drop shadow, gliding to each click

## v2.0.3 · 2026-10-27

- The sample kit is captured again at 1920 by 1080 so the app's screens read in the films; its intro shows a playing preview, not an empty player
- The film's end card no longer draws a dark slab behind the icon; headlines and typed lines fit inside the frame at every aspect; the logo sting reveals and keeps moving; films end at full brightness with a short fade; the mix holds -1.0 dBTP true peak; hard cuts into a typed line get a hit
- All 39 gallery posters drawn from the new kit and film, with better frame choices for eleven templates

## v2.0.2 · 2026-10-27

- Music beds cut for any length keep the music at full level until the end card and end on the track's own close; short cuts no longer fall silent; the film's mix stays under full scale
- The film draws every scene of the launch film (export fan, platform windows, agent pills, typed terminal, consent), keeps every hold moving, fades masked words in instead of slicing them, fits landscape screens into portrait frames without cutting words, and slows click zooms so motion blur smears
- A fresh install builds previews (numpy is installed with the engine), and relative kit paths work with FormCut

## v2.0.1 · 2026-10-27

- Using a template on a kit whose music has no bed for that cut now builds on the silent bed instead of failing; logos show thumbnails
- Scenes carry per-aspect layouts as template data (`layouts` keyed by aspect), with square treatments for bento, card wall, split screen, before and after, plan card and feature split; eight templates state their 9:16 and 1:1 layouts
- The desktop app no longer claims a `.fpkit` file type; the legacy pipeline's comments moved to its HASHOUT log; licences recorded for the audio analysis tools

## v2.0.0 · 2026-10-27

- FormPromo is released through formcompiler: `checks.yml` runs the tests, the FormVFX panel package and the window's build on main and on `compile_v*` branches, and a release is a version bump plus a `compile_vX.Y.Z` branch (see README, Releases)
- The desktop app (macOS, Linux, Windows) is built by formcompiler from `./formpromo install`, `install-desktop` and `desktop build`, and ships the engine, the 39 built-in templates, the sample kit and the agent skills
- The FormVFX panel ships beside it as `formpromo-formvfx-panel.formpkg`, listed in formcompiler's signed extension index
- This changelog starts here; each later release adds its section, which formcompiler uses as the release notes

## v1.12.0 · 2026-10-27

- The FormVFX panel builds a template into the open FormVFX project as one undo step, after consent; `./formpromo packages` builds its package reproducibly
- A sample kit made only of FormPromo's own brand folder and window captures builds all 39 templates, and draws the gallery's posters
- `./formpromo install-desktop` and `./formpromo desktop build|dev`; the Outputs page lists the running FormEncoder's presets

## v1.11.0 · 2026-10-27

- The FormPromo window: kits, style, info and claims, templates gallery, template editor, preview, outputs, terminal and agents, with consent for outside agents; the desktop shell with the engine as a sidecar

## v1.8.0 to v1.10.0 · 2026-10-27

- 39 built-in templates in four waves, with seam transitions, grain, motion blur, sound design and music beds cut to any length

## v1.2.0 to v1.7.5 · 2026-10-27

- The engine (kits, templates, the resolver, promo documents), the contracts, the service and agent stack (MCP, skills, consent, terminals, the Claude Code bridge), and the outputs: preview, film, FormCut, FormVFX, FormEncoder and contact sheets

## v1.0.0 to v1.1.0

- The pipeline that made the formvis promo films
