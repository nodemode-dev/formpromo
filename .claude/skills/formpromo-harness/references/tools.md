# FormPromo MCP tools

Generated from the FormPromo engine by `./formpromo agents sync`; do not edit by hand.

37 tools on the `formpromo` server. Read-only tools never ask the person; every other tool asks once per agent per session in the FormPromo window while the policy is ask, and the ones marked always asks ask every time.

## Contents

`status` `kit_list` `kit_get` `kit_create` `kit_add_assets` `kit_set_info` `kit_set_style` `kit_check` `music_beds` `template_list` `template_describe` `template_check` `scene_params` `template_create` `template_duplicate` `template_update` `template_export` `template_import` `build` `approval_status` `outputs` `export_film` `export_formcut` `preview_frame` `export_formvfx` `contact_sheet` `lint` `beat_grid` `check_film` `export_loop` `encode` `build_status` `terminal_open` `terminal_send` `job_status` `job_cancel` `terminal_read` · Prompts

## status

FormPromo's version, its roots, the kits and the templates on this computer.

Kind: read-only.

## kit_list

Every kit in the kits root, with its product and how many assets and claims it has.

Kind: read-only.

## kit_get

A kit's whole document (info, claims, style, assets, music, targets). The shipped sample kit is copied into the kits root first, or refreshed there when a newer one ships.

Kind: changes things.

Arguments: `kit` (string).

## kit_create

Create an empty kit in the kits root.

Kind: changes things.

Arguments: `id` (string); `name?` (string); `product?` (string).

## kit_add_assets

Ingest files or take folders into a kit: copied in, hashed, probed and thumbnailed. A file already in the kit is reported, not added twice. Only media is read: dot-files and dot-folders, FormPromo's own settings folder, system folders, files that are not pictures, video, sound, fonts, logos or transcripts, and folders holding any other kind of file are refused.

Kind: changes things.

Arguments: `kit` (string); `paths` (array of string); `licence` (string); `role?` (string); `credit?` (string); `licence_class?` (any): own, public-domain, attribution, limited, restricted or unknown; leave out when it is not known; `not_for?` (array of any): Channels the licence terms exclude; `in_place?` (boolean): Record the files where they are instead of copying them in.

## kit_set_info

Merge fields into a kit's info (product, claims, copy, features, platforms, cta). A list you send replaces that list. A new claim marked drafted: true (written from a site, a folder or a conversation) always enters with status check.

Kind: changes things.

Arguments: `kit` (string); `info` (object).

## kit_set_style

Merge fields into a kit's style (palette, type, motion, safe_area, and the optional never list and ideas-only references). Send a colour read from a picture or a page with palette_origin {name: "sampled"}: a colour the person typed is never replaced by a sampled one (the reply lists kept_typed).

Kind: changes things.

Arguments: `kit` (string); `style` (object).

## kit_check

Validate a kit: errors stop a build, notes are warnings (files not in place, claims under check or drafted, unconfirmed music licences, a credit a licence asks for, and licences that clash with a target's channels).

Kind: changes things.

Arguments: `kit` (string); `deep?` (boolean).

## music_beds

A kit's music beds per cut, with their bars and markers in seconds.

Kind: changes things.

Arguments: `kit` (string).

## template_list

Built-in and user templates, with their cuts, aspects and outputs.

Kind: read-only.

## template_describe

A template's whole document: needs, scenes with their slot bindings, and each cut's sequence.

Kind: read-only.

Arguments: `template` (string).

## template_check

Validate a template.

Kind: read-only.

Arguments: `template` (string).

## scene_params

The controls each scene type takes in a template scene's params and per-aspect layouts (the card wall's rise, ripple, grid and camera, every scene's look and motion): key, label, kind (choice, number, toggle, colour, text), default, range or options, and when it applies. Values outside it fail template_check and build. type narrows it to one scene type.

Kind: read-only.

Arguments: `type?` (string).

## template_create

Create a blank user template.

Kind: changes things.

Arguments: `id` (string); `name?` (string).

## template_duplicate

Copy a template (built in or user) to a new user template.

Kind: changes things.

Arguments: `source` (string); `id` (string); `name?` (string).

## template_update

Replace a user template's document. Built-in templates cannot be changed. Asks the person every time.

Kind: changes things, always asks.

Arguments: `template` (string); `document` (object).

## template_export

Write a template as a .fptemplate file. With no out it goes into the agent folder under a name that is not taken yet; an existing file is replaced only with overwrite true.

Kind: changes things.

Arguments: `template` (string); `out?` (string); `overwrite?` (boolean): true replaces a file already there (asked every time); without it a named file that exists is refused and a default name moves to a free _2 name.

## template_import

Add a .fptemplate file as a user template. With replace, an existing user template of the same id is replaced (asks every time).

Kind: changes things, always asks.

Arguments: `file` (string); `replace?` (boolean).

## build

Resolve a kit and a template into a promo document for one cut (and track): shots with frames and filled slots. Saved beside the kit; stage also adds it to the preview's documents.

Kind: changes things.

Arguments: `kit` (string); `template` (string); `cut` (string); `track?` (string); `aspect?` (string); `stage?` (boolean).

## approval_status

Whether outside agents are asked, allowed or blocked, and which tools the person allowed always until FormPromo restarts.

Kind: read-only.

## outputs

The outputs FormPromo can realise a build as (preview, formcut), and whether each one's app is running or can be started here.

Kind: read-only.

## export_film

Build, then render the finished MP4 with FormPromo's own film renderer: the takes with the camera punching in on each click, word-by-word type, the formvis ending, motion blur, synthesised sound design under the bed (hits, booms and swells in the mix; clicks, typing ticks and whooshes muted, kept as a second, non-default audio track). About 8 minutes per 30 s at 1080p (blur 1 makes it about 2). out names the .mp4 or a folder (default: the kit's builds folder); frames renders those frames as PNG stills to look at instead; sfx false leaves the bed alone. A kit with a transcript asset (role transcript, .srt or .vtt) gets word-synced captions burned in inside the safe zone, and the file comes with .srt and .vtt beside it.

Kind: changes things.

Arguments: `kit` (string); `template` (string); `cut` (string); `track?` (string); `aspect?` (string); `out?` (string); `overwrite?` (boolean): true replaces a file already there (asked every time); without it a named file that exists is refused and a default name moves to a free _2 name; `blur?` (integer); `sfx?` (boolean); `check?` (boolean): run check_film on the result; `safe_overlay?` (boolean): with frames: draw the style's safe zone over the stills so text and logos can be checked against it; `frames?` (array of integer); `wait?` (boolean): false starts it as a job in the render queue and returns the job id at once; follow it with job_status.

## export_formcut

Build a kit and a template for one cut, then have FormCut write it as a real .fc project: media imported, one track per layer, the music bed under it. FormCut is started headless when it is closed. out names the file or folder (default: the kit's builds folder).

Kind: changes things.

Arguments: `kit` (string); `template` (string); `cut` (string); `track?` (string); `aspect?` (string); `out?` (string); `overwrite?` (boolean): true replaces a file already there (asked every time); without it a named file that exists is refused and a default name moves to a free _2 name; `wait?` (boolean): false starts it as a job in the render queue and returns the job id at once; follow it with job_status.

## preview_frame

Build, stage the document for FormPromo's own timeline, and render the listed frames (default frame 0) as PNG files when the film root has its render stage. Returns the file paths to look at. With names (start, end, mid, shot:ID, cut:ID, before:ID, marker:NAME, 12.4s or a frame number) or a mode (beats: one frame per shot at its settled moment; markers; strip: consecutive frames around at; overview), the film renderer draws those frames instead and each comes back labelled.

Kind: changes things.

Arguments: `kit` (string); `template` (string); `cut` (string); `track?` (string); `aspect?` (string); `frames?` (array of integer); `names?` (array of string); `mode?` (string); `at?` (string): strip: a time in seconds, or seam:ID, cut:ID, marker:NAME; `count?` (integer); `step?` (integer).

## export_formvfx

Build, then have FormVFX write it as a real .fvxproj: one composition with the media, the texts and the bed, its text slots as Template Controls so the person can retune the words in FormVFX. FormVFX is started headless when closed; it refuses when FormVFX has unsaved work open.

Kind: changes things.

Arguments: `kit` (string); `template` (string); `cut` (string); `track?` (string); `aspect?` (string); `out?` (string); `overwrite?` (boolean): true replaces a file already there (asked every time); without it a named file that exists is refused and a default name moves to a free _2 name; `wait?` (boolean): false starts it as a job in the render queue and returns the job id at once; follow it with job_status.

## contact_sheet

Export to formcut or formvfx, then have that app render frames of the project (six, evenly spaced, unless times in seconds are given) into one PNG sheet. Look at it before saying a promo is right. With a mode the film renderer draws the sheet instead, no host app needed: even (six), beats (one frame per shot at its settled moment), markers (each marker and 6 frames after), strip (count consecutive frames around at, to judge a fast move or a seam), overview (two frames a second, small), phone (six frames at phone width, to judge legibility), named (names: start, end, mid, shot:ID, cut:ID, before:ID, marker:NAME, 12.4s, a frame number).

Kind: changes things.

Arguments: `kit` (string); `template` (string); `cut` (string); `track?` (string); `aspect?` (string); `output?` (string); `times?` (array of number); `width?` (integer); `mode?` (string); `names?` (array of string); `at?` (string): strip: a time in seconds, or seam:ID, cut:ID, marker:NAME; `count?` (integer); `step?` (integer).

## lint

Motion lint over a built promo document: critical, high and medium findings (read time, holds with nothing new, shot lengths, stagger budget, cuts off the beat grid, loop fades, safe area, emoji), each with the shot, the frame and a fix. Fix every critical finding before rendering.

Kind: changes things.

Arguments: `kit` (string); `template` (string); `cut` (string); `track?` (string); `aspect?` (string); `waive?` (array of string).

## beat_grid

Where each cut and marker of a built document sits against the bed's beat grid, in frames and milliseconds, flagged beyond one frame; also measures the bed's kick drums against the grid.

Kind: changes things.

Arguments: `kit` (string); `template` (string); `cut` (string); `track?` (string); `aspect?` (string); `kicks?` (boolean).

## check_film

Post-render checks on a finished MP4, read-only: a pop and flash scan of frame differences (the film's own cuts and seams set aside when its stage folder is found), frozen stretches, the loop seam for loop films, integrated loudness, true peak, LRA and mono fold, and export compliance (H.264, yuv420p, BT.709 tags, faststart, an audio track, the muted layer non-default). Returns JSON and a summary.

Kind: read-only.

Arguments: `file` (string); `stage?` (string): the film stage folder (default: builds/film/NAME beside the file); `target?` (string); `loop?` (boolean); `scan?` (boolean): false skips the frame scan.

## export_loop

Build, then make a looping GIF and/or a silent WebM web loop from the film renderer (or from a rendered MP4 given as source), with a palette built once and no dithering, a size budget that lowers width and frame rate until it fits, a poster frame, and a measured loop seam. For loop templates (hero-loop, website-hero-loop, ambient loops) and any cut on request.

Kind: changes things.

Arguments: `kit` (string); `template` (string); `cut` (string); `track?` (string); `aspect?` (string); `format?` (string); `out?` (string); `overwrite?` (boolean): true replaces a file already there (asked every time); without it a named file that exists is refused and a default name moves to a free _2 name; `width?` (integer); `fps?` (integer); `budget_kb?` (integer); `source?` (string); `poster_at?` (number).

## encode

Deliver files: for each aspect (default: the kit's targets for this cut), FormCut writes the project, FormEncoder renders and encodes it with a preset for that aspect (16:9 YouTube 1080p, 9:16 Instagram Reels, 1:1 Instagram feed, or presets {aspect: preset id}), waits and verifies every file. Can take minutes.

Kind: changes things.

Arguments: `kit` (string); `template` (string); `cut` (string); `track?` (string); `aspects?` (array of string); `presets?` (object); `out?` (string); `overwrite?` (boolean): true replaces a file already there (asked every time); without it a named file that exists is refused and a default name moves to a free _2 name; `timeout?` (number); `wait?` (boolean): false starts it as a job in the render queue and returns the job id at once; follow it with job_status.

## build_status

What a kit's builds folder holds: promo documents, FormCut and FormVFX projects, contact sheets and delivered files.

Kind: changes things.

Arguments: `kit` (string).

## terminal_open

Open a shell in FormPromo's agent folder that this agent owns, for the command line and the pipeline scripts. Asks the person every time.

Kind: changes things, always asks.

Arguments: `title?` (string); `cols?` (integer); `rows?` (integer).

## terminal_send

Type text into a terminal this agent opened; enter adds a carriage return after it.

Kind: changes things, always asks.

Arguments: `id` (string); `text` (string); `enter?` (boolean).

## job_status

Where a job in the render queue stands (one that wait: false started, or one the person started in the window): state (queued, running, done, error, cancelled), progress from 0 to 1 when the engine knows it, a message, file (the output path) and result when done, error when it failed.

Kind: read-only.

Arguments: `id` (string).

## job_cancel

Cancel a job this agent started. A film render stops at once; a FormCut, FormVFX or encode job that has started runs to its end and its result is dropped.

Kind: changes things.

Arguments: `id` (string).

## terminal_read

The recent output of a terminal this agent opened (up to limit characters, default 4000), whether it is still running, and its exit code.

Kind: read-only.

Arguments: `id` (string); `limit?` (integer).

## Prompts

- `workflow`: Kits, claims, templates and builds, step by step.

