import json
import os
from pathlib import Path

from .. import __version__
from ..engine import EngineError, beatgrid, ingest, jobs, kits, lint, music, outputs, qa, resolve, schema, sheets, stage, templates
from ..engine.paths import REPO, ROOTS, WORKSPACE
from . import agent_config as cfg
from . import consent, terminal

INSTRUCTIONS = (
    "FormPromo builds music-synced promo films from a kit (the person's media, style and sourced claims) and a template (scenes, "
    "slots and timing). Start with `status`. Find kits with `kit_list` and templates with `template_list`; `template_describe` shows "
    "a template's scenes, slots and cuts. Fill a kit with `kit_add_assets` (every file needs its licence), `kit_set_info` (product, "
    "claims with sources, copy, features) and `kit_set_style`; run `kit_check` until it has no errors. `build` resolves a kit and a "
    "template into a promo document and reports its shots. Never invent a claim: every on-screen fact is a claim in the kit with a "
    "source, and a claim under check builds with a warning the person must clear. Get the `workflow` prompt for the full loop."
)

WORKFLOW = """How to make a promo with FormPromo's tools.

1. Orient: status (version, roots, kits, templates). kit_list and template_list.
2. Kit: kit_create {id, name, product}. kit_add_assets {kit, paths, licence, role?, credit?} for pictures, takes, music and logos; roles are what templates ask for (intro-image, backdrop, logo, agent-session...).
3. Words: kit_set_info {kit, info: {product, claims, copy, features, platforms}}. Each claim is {id, text, source: {kind, ref}, status: verified|check|cut}. A feature is a recorded take with per-cut bars.
4. Check: kit_check {kit} until errors is empty; notes say what is missing on disk or still under check.
5. Template: template_describe {template} to see its needs (markers, roles, lists) and cuts. template_duplicate to make your own, template_update to change it.
6. Build: build {kit, template, cut, track?, stage?}. Read the shots it returns; a missing need or a cut claim comes back as an error that says which.
7. Never claim a visual result you did not look at; previews arrive with the outputs (preview frames and host projects) in a later release.
"""

PROMPTS = [{"name": "workflow", "title": "How to make a promo in FormPromo", "description": "Kits, claims, templates and builds, step by step.", "arguments": []}]

_STR = {"type": "string"}
_WAIT = {"type": "boolean", "description": "false starts it as a job in the render queue and returns the job id at once; follow it with job_status"}


def _tool(name: str, description: str, props: dict, required: list[str] | None = None, read_only: bool = False, destructive: bool = False, open_world: bool = False) -> dict:
    return {
        "name": name,
        "description": description,
        "inputSchema": {"type": "object", "properties": props, "required": required or [], "additionalProperties": False},
        "annotations": {"readOnlyHint": read_only, "destructiveHint": destructive, "idempotentHint": read_only, "openWorldHint": open_world},
    }


TOOLS = [
    _tool("status", "FormPromo's version, its roots, the kits and the templates on this computer.", {}, read_only=True),
    _tool("kit_list", "Every kit in the kits root, with its product and how many assets and claims it has.", {}, read_only=True),
    _tool("kit_get", "A kit's whole document (info, claims, style, assets, music, targets). The shipped sample kit is copied into the kits root first, or refreshed there when a newer one ships.", {"kit": _STR}, ["kit"]),
    _tool("kit_create", "Create an empty kit in the kits root.", {"id": _STR, "name": _STR, "product": _STR}, ["id"]),
    _tool("kit_add_assets", "Ingest files or take folders into a kit: copied in, hashed, probed and thumbnailed. A file already in the kit is reported, not added twice. Only media is read: dot-files and dot-folders, FormPromo's own settings folder, system folders, files that are not pictures, video, sound, fonts, logos or transcripts, and folders holding any other kind of file are refused.",
          {"kit": _STR, "paths": {"type": "array", "items": _STR, "minItems": 1}, "licence": _STR, "role": _STR, "credit": _STR,
           "licence_class": {"enum": list(kits.LICENCE_CLASSES), "description": "own, public-domain, attribution, limited, restricted or unknown; leave out when it is not known"},
           "not_for": {"type": "array", "items": {"enum": list(kits.CHANNELS)}, "description": "Channels the licence terms exclude"},
           "in_place": {"type": "boolean", "description": "Record the files where they are instead of copying them in"}}, ["kit", "paths", "licence"]),
    _tool("kit_set_info", "Merge fields into a kit's info (product, claims, copy, features, platforms, cta). A list you send replaces that list. A new claim marked drafted: true (written from a site, a folder or a conversation) always enters with status check.",
          {"kit": _STR, "info": {"type": "object"}}, ["kit", "info"], destructive=True),
    _tool("kit_set_style", "Merge fields into a kit's style (palette, type, motion, safe_area, and the optional never list and ideas-only references). Send a colour read from a picture or a page with palette_origin {name: \"sampled\"}: a colour the person typed is never replaced by a sampled one (the reply lists kept_typed).", {"kit": _STR, "style": {"type": "object"}}, ["kit", "style"], destructive=True),
    _tool("kit_check", "Validate a kit: errors stop a build, notes are warnings (files not in place, claims under check or drafted, unconfirmed music licences, a credit a licence asks for, and licences that clash with a target's channels).",
          {"kit": _STR, "deep": {"type": "boolean"}}, ["kit"], read_only=True),
    _tool("music_beds", "A kit's music beds per cut, with their bars and markers in seconds.", {"kit": _STR}, ["kit"], read_only=True),
    _tool("template_list", "Built-in and user templates, with their cuts, aspects and outputs.", {}, read_only=True),
    _tool("template_describe", "A template's whole document: needs, scenes with their slot bindings, and each cut's sequence.", {"template": _STR}, ["template"], read_only=True),
    _tool("template_check", "Validate a template.", {"template": _STR}, ["template"], read_only=True),
    _tool("scene_params", "The controls each scene type takes in a template scene's params and per-aspect layouts (the card wall's rise, ripple, grid and camera, every scene's look and motion): key, label, kind (choice, number, toggle, colour, text), default, range or options, and when it applies. Values outside it fail template_check and build. type narrows it to one scene type.",
          {"type": _STR}, read_only=True),
    _tool("template_create", "Create a blank user template.", {"id": _STR, "name": _STR}, ["id"]),
    _tool("template_duplicate", "Copy a template (built in or user) to a new user template.", {"source": _STR, "id": _STR, "name": _STR}, ["source", "id"]),
    _tool("template_update", "Replace a user template's document. Built-in templates cannot be changed. Asks the person every time.",
          {"template": _STR, "document": {"type": "object"}}, ["template", "document"], destructive=True),
    _tool("template_export", "Write a template as a .fptemplate file.", {"template": _STR, "out": _STR}, ["template"], destructive=True),
    _tool("template_import", "Add a .fptemplate file as a user template. With replace, an existing user template of the same id is replaced (asks every time).",
          {"file": _STR, "replace": {"type": "boolean"}}, ["file"], destructive=True),
    _tool("build", "Resolve a kit and a template into a promo document for one cut (and track): shots with frames and filled slots. Saved beside the kit; stage also adds it to the preview's documents.",
          {"kit": _STR, "template": _STR, "cut": _STR, "track": _STR, "aspect": _STR, "stage": {"type": "boolean"}}, ["kit", "template", "cut"]),
    _tool("approval_status", "Whether outside agents are asked, allowed or blocked, and which are approved for this session.", {}, read_only=True),
    _tool("outputs", "The outputs FormPromo can realise a build as (preview, formcut), and whether each one's app is running or can be started here.", {}, read_only=True),
    _tool("export_film", "Build, then render the finished MP4 with FormPromo's own film renderer: the takes with the camera punching in on each click, word-by-word type, the formvis ending, motion blur, synthesised sound design under the bed (hits, booms and swells in the mix; clicks, typing ticks and whooshes muted, kept as a second, non-default audio track). About 8 minutes per 30 s at 1080p (blur 1 makes it about 2). out names the .mp4 or a folder (default: the kit's builds folder); frames renders those frames as PNG stills to look at instead; sfx false leaves the bed alone. A kit with a transcript asset (role transcript, .srt or .vtt) gets word-synced captions burned in inside the safe zone, and the file comes with .srt and .vtt beside it.",
          {"kit": _STR, "template": _STR, "cut": _STR, "track": _STR, "aspect": _STR, "out": _STR,
           "blur": {"type": "integer", "minimum": 1, "maximum": 8}, "sfx": {"type": "boolean"}, "check": {"type": "boolean", "description": "run check_film on the result"},
           "safe_overlay": {"type": "boolean", "description": "with frames: draw the style's safe zone over the stills so text and logos can be checked against it"},
           "frames": {"type": "array", "items": {"type": "integer", "minimum": 0}}, "wait": _WAIT}, ["kit", "template", "cut"], destructive=True),
    _tool("export_formcut", "Build a kit and a template for one cut, then have FormCut write it as a real .fc project: media imported, one track per layer, the music bed under it. FormCut is started headless when it is closed. out names the file or folder (default: the kit's builds folder).",
          {"kit": _STR, "template": _STR, "cut": _STR, "track": _STR, "aspect": _STR, "out": _STR, "wait": _WAIT}, ["kit", "template", "cut"], destructive=True),
    _tool("preview_frame", "Build, stage the document for FormPromo's own timeline, and render the listed frames (default frame 0) as PNG files when the film root has its render stage. Returns the file paths to look at. With names (start, end, mid, shot:ID, cut:ID, before:ID, marker:NAME, 12.4s or a frame number) or a mode (beats: one frame per shot at its settled moment; markers; strip: consecutive frames around at; overview), the film renderer draws those frames instead and each comes back labelled.",
          {"kit": _STR, "template": _STR, "cut": _STR, "track": _STR, "aspect": _STR, "frames": {"type": "array", "items": {"type": "integer", "minimum": 0}},
           "names": {"type": "array", "items": _STR}, "mode": {"type": "string", "enum": ["beats", "markers", "strip", "overview", "named"]},
           "at": {"type": "string", "description": "strip: a time in seconds, or seam:ID, cut:ID, marker:NAME"}, "count": {"type": "integer", "minimum": 2, "maximum": 24},
           "step": {"type": "integer", "minimum": 1, "maximum": 30}}, ["kit", "template", "cut"]),
    _tool("export_formvfx", "Build, then have FormVFX write it as a real .fvxproj: one composition with the media, the texts and the bed, its text slots as Template Controls so the person can retune the words in FormVFX. FormVFX is started headless when closed; it refuses when FormVFX has unsaved work open.",
          {"kit": _STR, "template": _STR, "cut": _STR, "track": _STR, "aspect": _STR, "out": _STR, "wait": _WAIT}, ["kit", "template", "cut"], destructive=True),
    _tool("contact_sheet", "Export to formcut or formvfx, then have that app render frames of the project (six, evenly spaced, unless times in seconds are given) into one PNG sheet. Look at it before saying a promo is right. With a mode the film renderer draws the sheet instead, no host app needed: even (six), beats (one frame per shot at its settled moment), markers (each marker and 6 frames after), strip (count consecutive frames around at, to judge a fast move or a seam), overview (two frames a second, small), phone (six frames at phone width, to judge legibility), named (names: start, end, mid, shot:ID, cut:ID, before:ID, marker:NAME, 12.4s, a frame number).",
          {"kit": _STR, "template": _STR, "cut": _STR, "track": _STR, "aspect": _STR, "output": {"type": "string", "enum": ["formcut", "formvfx"]},
           "times": {"type": "array", "items": {"type": "number", "minimum": 0}}, "width": {"type": "integer", "minimum": 160, "maximum": 1920},
           "mode": {"type": "string", "enum": ["even", "beats", "markers", "strip", "overview", "phone", "named"]}, "names": {"type": "array", "items": _STR},
           "at": {"type": "string", "description": "strip: a time in seconds, or seam:ID, cut:ID, marker:NAME"}, "count": {"type": "integer", "minimum": 2, "maximum": 24},
           "step": {"type": "integer", "minimum": 1, "maximum": 30}}, ["kit", "template", "cut"]),
    _tool("lint", "Motion lint over a built promo document, read-only: critical, high and medium findings (read time, holds with nothing new, shot lengths, stagger budget, cuts off the beat grid, loop fades, safe area, emoji), each with the shot, the frame and a fix. Never asks. Fix every critical finding before rendering.",
          {"kit": _STR, "template": _STR, "cut": _STR, "track": _STR, "aspect": _STR, "waive": {"type": "array", "items": _STR}}, ["kit", "template", "cut"], read_only=True),
    _tool("beat_grid", "Where each cut and marker of a built document sits against the bed's beat grid, in frames and milliseconds, flagged beyond one frame; also measures the bed's kick drums against the grid. Read-only.",
          {"kit": _STR, "template": _STR, "cut": _STR, "track": _STR, "aspect": _STR, "kicks": {"type": "boolean"}}, ["kit", "template", "cut"], read_only=True),
    _tool("check_film", "Post-render checks on a finished MP4, read-only: a pop and flash scan of frame differences (the film's own cuts and seams set aside when its stage folder is found), frozen stretches, the loop seam for loop films, integrated loudness, true peak, LRA and mono fold, and export compliance (H.264, yuv420p, BT.709 tags, faststart, an audio track, the muted layer non-default). Returns JSON and a summary.",
          {"file": _STR, "stage": {"type": "string", "description": "the film stage folder (default: builds/film/NAME beside the file)"}, "target": {"type": "string", "enum": ["social", "web", "store"]},
           "loop": {"type": "boolean"}, "scan": {"type": "boolean", "description": "false skips the frame scan"}}, ["file"], read_only=True),
    _tool("export_loop", "Build, then make a looping GIF and/or a silent WebM web loop from the film renderer (or from a rendered MP4 given as source), with a palette built once and no dithering, a size budget that lowers width and frame rate until it fits, a poster frame, and a measured loop seam. For loop templates (hero-loop, website-hero-loop, ambient loops) and any cut on request.",
          {"kit": _STR, "template": _STR, "cut": _STR, "track": _STR, "aspect": _STR, "format": {"type": "string", "enum": ["gif", "webm", "both"]}, "out": _STR,
           "width": {"type": "integer", "minimum": 128, "maximum": 1920}, "fps": {"type": "integer", "minimum": 4, "maximum": 30}, "budget_kb": {"type": "integer", "minimum": 100},
           "source": _STR, "poster_at": {"type": "number", "minimum": 0}}, ["kit", "template", "cut"], destructive=True),
    _tool("encode", "Deliver files: for each aspect (default: the kit's targets for this cut), FormCut writes the project, FormEncoder renders and encodes it with a preset for that aspect (16:9 YouTube 1080p, 9:16 Instagram Reels, 1:1 Instagram feed, or presets {aspect: preset id}), waits and verifies every file. Can take minutes.",
          {"kit": _STR, "template": _STR, "cut": _STR, "track": _STR, "aspects": {"type": "array", "items": _STR}, "presets": {"type": "object"}, "out": _STR,
           "timeout": {"type": "number", "minimum": 30, "maximum": 86400}, "wait": _WAIT}, ["kit", "template", "cut"], destructive=True),
    _tool("build_status", "What a kit's builds folder holds: promo documents, FormCut and FormVFX projects, contact sheets and delivered files.", {"kit": _STR}, ["kit"], read_only=True),
    _tool("terminal_open", "Open a shell in FormPromo's agent folder that this agent owns, for the command line and the pipeline scripts. Asks the person every time.",
          {"title": _STR, "cols": {"type": "integer"}, "rows": {"type": "integer"}}, destructive=True, open_world=True),
    _tool("terminal_send", "Type text into a terminal this agent opened; enter adds a carriage return after it.",
          {"id": _STR, "text": _STR, "enter": {"type": "boolean"}}, ["id", "text"], destructive=True, open_world=True),
    _tool("job_status", "Where a job in the render queue stands (one that wait: false started, or one the person started in the window): state (queued, running, done, error, cancelled), progress from 0 to 1 when the engine knows it, a message, file (the output path) and result when done, error when it failed.",
          {"id": _STR}, ["id"], read_only=True),
    _tool("job_cancel", "Cancel a job this agent started. A film render stops at once; a FormCut, FormVFX or encode job that has started runs to its end and its result is dropped.",
          {"id": _STR}, ["id"]),
    _tool("terminal_read", "The recent output of a terminal this agent opened (up to limit characters, default 4000), whether it is still running, and its exit code.",
          {"id": _STR, "limit": {"type": "integer"}}, ["id"], read_only=True),
]
NAMES = {t["name"] for t in TOOLS}
READ_ONLY = {t["name"] for t in TOOLS if t["annotations"]["readOnlyHint"]}


def ok(data, text: str | None = None) -> dict:
    return {"content": [{"type": "text", "text": text if text is not None else json.dumps(data, indent=2, ensure_ascii=False)}],
            "structuredContent": data if isinstance(data, dict) else {"result": data}, "isError": False}


def fail(message: str) -> dict:
    return {"content": [{"type": "text", "text": message}], "isError": True}


def _status() -> dict:
    return {"app": cfg.APP_ID, "version": __version__, "roots": {"workspace": str(WORKSPACE), **{k: ROOTS[k] for k in ("kits", "templates_user", "film")}},
            "kits": [k["id"] for k in kits.listing()], "templates": [t["id"] for t in templates.listing()]}


def _resolved(args: dict) -> tuple[dict, Path]:
    kit, folder = kits.load(args["kit"])
    missing = kits.unsourced(kit)
    if missing:
        raise EngineError("; ".join(missing[:5]))
    errs = schema.errors("kit", kit)
    if errs:
        raise EngineError("the kit is not valid: " + "; ".join(errs[:5]))
    tpl = args["document"] if isinstance(args.get("document"), dict) else templates.load(args["template"])[0]
    errs = templates.check(tpl)
    if errs:
        raise EngineError("the template is not valid: " + "; ".join(errs[:5]))
    return resolve.resolve(kit, tpl, args["cut"], args.get("track"), args.get("aspect"), folder=folder), folder


def _export(name: str, args: dict, extra: dict | None = None) -> dict:
    doc, folder = _resolved(args)
    stage.save_build(doc, folder)
    options = {k: args[k] for k in ("out", "frames", "blur", "safe_overlay") if args.get(k)}
    if args.get("sfx") is False:
        options["sfx"] = False
    options.update(extra or {})
    result = outputs.realise(name, doc, folder, options)
    if name == "film" and args.get("check") and result.get("file"):
        result["check"] = qa.check_film(Path(result["file"]), Path(result["stage"]))
    return result


def _encode(args: dict, extra: dict | None = None) -> dict:
    kit, _ = kits.load(args["kit"])
    aspects = args.get("aspects") or sorted({t["aspect"] for t in kit.get("targets", []) if t.get("cut") == args["cut"]}) or ["16:9"]
    docs, folder = [], None
    for aspect in aspects:
        doc, folder = _resolved({**args, "aspect": aspect})
        stage.save_build(doc, folder)
        docs.append(doc)
    options = {k: args[k] for k in ("out", "presets", "timeout") if args.get(k)}
    options.update(extra or {})
    return outputs.encode(docs, folder, options)


def _build(args: dict) -> dict:
    doc, folder = _resolved(args)
    dry = bool(args.get("dry") or args.get("document"))
    path = None if dry else stage.save_build(doc, folder)
    out = {"key": stage.key(doc), "document": str(path) if path else None, "frames": doc["frames"], "fps": doc["fps"],
           "width": doc["width"], "height": doc["height"], "markers": doc["markers"], "bed": doc.get("bed"), "track": doc.get("track"),
           "shots": [{"id": s["id"], "type": s["type"], "start": s["start"], "frames": s["frames"]} for s in doc["shots"]],
           "claims_under_check": [c["id"] for c in doc["claims"] if c["status"] == "check"]}
    if doc.get("placeholders"):
        out["placeholders"] = doc["placeholders"]
        out["warnings"] = resolve.placeholder_notes(doc)
    if args.get("stage") and not dry:
        out["staged"] = str(stage.stage_document(doc))
    return out


def _out_roots() -> list[Path]:
    home = Path.home()
    found = [REPO, WORKSPACE, *(Path(ROOTS[k]) for k in ("kits", "film", "deliver") if ROOTS.get(k)), home / "Downloads", home / "Documents"]
    roots = list(dict.fromkeys(p.expanduser().resolve() for p in found))
    return [r for r in roots if not any(o != r and r.is_relative_to(o) for o in roots)]


def _confined(out) -> str:
    raw = Path(str(out)).expanduser()
    roots = _out_roots()
    allowed = ", ".join(str(r) for r in roots)
    if ".." in raw.parts:
        raise EngineError(f"out {str(out)!r} climbs out of its folder with '..'; give a path under one of: {allowed}")
    target = raw.resolve()
    if not any(target == r or target.is_relative_to(r) for r in roots):
        raise EngineError(f"out {str(out)!r} is outside the folders {cfg.APP_NAME} writes to (links are followed); give a path under one of: {allowed}")
    return str(target)


_SYSTEM = ("/etc", "/proc", "/sys", "/dev", "/boot", "/bin", "/sbin", "/usr", "/lib", "/lib64", "/root", "/System", "/private/etc",
           *(os.environ.get(k) for k in ("SystemRoot", "ProgramFiles", "ProgramFiles(x86)", "ProgramData")))


def _media_source(name: str) -> None:
    src = Path(str(name)).expanduser().resolve()
    refused = f"{name!r} is not read: {cfg.APP_NAME} only reads media for a kit, and this is "
    if any(p.startswith(".") for p in src.parts):
        raise EngineError(refused + "a dot-file or inside a dot-folder (links are followed)")
    if src == cfg.data_dir().resolve() or src.is_relative_to(cfg.data_dir().resolve()):
        raise EngineError(refused + f"inside {cfg.APP_NAME}'s own settings folder")
    if any(src.is_relative_to(Path(s).resolve()) for s in _SYSTEM if s):
        raise EngineError(refused + "inside a system folder")
    if not src.is_dir():
        if src.exists() and ingest.kind_of(src) is None:
            raise EngineError(refused + f"not a kind of file a kit holds ({src.suffix or 'no extension'})")
        return
    take = (src / "shot.json").is_file()
    for f in src.rglob("*"):
        if any(p.startswith(".") for p in f.relative_to(src).parts):
            raise EngineError(refused + f"a folder holding a dot-file or dot-folder ({f.relative_to(src)})")
        if f.is_file() and ingest.kind_of(f) is None and not (take and f.suffix.lower() == ".json"):
            raise EngineError(refused + f"a folder holding a file that is not media ({f.relative_to(src)})")


JOB_KINDS = {"export_film": "film", "export_formcut": "formcut", "export_formvfx": "formvfx", "encode": "encode"}
_owned: dict[str, str] = {}


def _job(name: str, args: dict, owner: str) -> dict:
    job = jobs.submit(JOB_KINDS[name], {k: v for k, v in args.items() if k != "wait"})
    _owned[job.id] = owner
    return {"job": job.id, "kind": job.kind, "state": job.state, "next": f"job_status {{\"id\": \"{job.id}\"}} until state is done, error or cancelled"}


def _job_status(job_id: str) -> dict:
    job = jobs.get(str(job_id))
    return {**job.describe(), "file": jobs.file_of(job)}


def _run(name: str, args: dict, consent_state, owner: str) -> object:
    if args.get("out"):
        args = {**args, "out": _confined(args["out"])}
    if name in JOB_KINDS and args.get("wait") is False:
        return _job(name, args, owner)
    if name == "job_status":
        return _job_status(args["id"])
    if name == "job_cancel":
        if _owned.get(str(args["id"])) != owner:
            raise EngineError(f"no job {args['id']} that this agent started; job_status shows any job, job_cancel stops only this agent's own")
        jobs.cancel(str(args["id"]))
        return _job_status(args["id"])
    if name == "status":
        return _status()
    if name == "kit_list":
        return {"kits": kits.listing()}
    if name == "kit_get":
        return kits.load(args["kit"])[0]
    if name == "kit_create":
        return {"created": str(kits.new(args["id"], args.get("name") or args["id"], args.get("product")))}
    if name == "kit_add_assets":
        for p in args["paths"]:
            _media_source(p)
        return {"added": kits.add(args["kit"], args["paths"], args["licence"], args.get("role"), args.get("credit"), bool(args.get("in_place")), args.get("licence_class"), args.get("not_for"))}
    if name == "kit_set_info":
        return {"info": kits.update(args["kit"], "info", args["info"])["info"]}
    if name == "kit_set_style":
        kit, kept = kits.set_style(args["kit"], args["style"])
        return {"style": kit["style"], **({"kept_typed": kept} if kept else {})}
    if name == "kit_check":
        errors, notes = kits.check(args["kit"], bool(args.get("deep")))
        return {"valid": not errors, "errors": errors, "notes": notes}
    if name == "music_beds":
        return {"beds": music.beds(kits.load(args["kit"])[0])}
    if name == "template_list":
        return {"templates": templates.listing()}
    if name == "template_describe":
        return templates.load(args["template"])[0]
    if name == "template_check":
        errors = templates.check(templates.load(args["template"])[0])
        return {"valid": not errors, "errors": errors}
    if name == "scene_params":
        catalogue = templates.scene_params()
        if not args.get("type"):
            return catalogue
        if args["type"] not in catalogue["types"]:
            raise EngineError(f"no scene type {args['type']!r}; scene_params with no type lists all {len(catalogue['types'])}")
        return {**catalogue, "types": {args["type"]: catalogue["types"][args["type"]]}}
    if name == "template_create":
        return {"created": str(templates.new(args["id"], args.get("name") or args["id"]))}
    if name == "template_duplicate":
        return {"created": str(templates.duplicate(args["source"], args["id"], args.get("name")))}
    if name == "template_update":
        return {"saved": str(templates.update(args["template"], args["document"]))}
    if name == "template_export":
        return {"file": str(templates.export(args["template"], Path(args["out"]) if args.get("out") else None))}
    if name == "template_import":
        return {"imported": str(templates.import_(Path(args["file"]), bool(args.get("replace"))))}
    if name == "build":
        return _build(args)
    if name == "approval_status":
        return consent_state()
    if name.startswith("terminal_"):
        return _terminal(name, args, owner)
    if name == "outputs":
        return {"outputs": outputs.listing()}
    if name == "export_film":
        return _export("film", args)
    if name == "export_formcut":
        return _export("formcut", args)
    if name == "preview_frame":
        if args.get("names") or args.get("mode"):
            doc, folder = _resolved(args)
            stage.save_build(doc, folder)
            return sheets.frames_only(doc, folder, args.get("mode") or "named", args.get("names"), args.get("at"), int(args.get("count") or 8), int(args.get("step") or 1))
        return _export("preview", {**args, "frames": args.get("frames") or [0]})
    if name == "lint":
        return lint.lint(_resolved(args)[0], args.get("waive"))
    if name == "beat_grid":
        doc, folder = _resolved(args)
        return beatgrid.report(doc, beatgrid.bed_file(doc, folder) if args.get("kicks", True) else None)
    if name == "check_film":
        return qa.check_film(Path(args["file"]), Path(args["stage"]) if args.get("stage") else None, args.get("target") or "social", args.get("loop"), args.get("scan", True) is not False)
    if name == "export_loop":
        return _export("loop", args, {k: args[k] for k in ("format", "width", "fps", "budget_kb", "source", "poster_at") if args.get(k) is not None})
    if name == "export_formvfx":
        return _export("formvfx", args)
    if name == "contact_sheet":
        doc, folder = _resolved(args)
        stage.save_build(doc, folder)
        if args.get("mode"):
            return sheets.make(doc, folder, args["mode"], args.get("names"), args.get("at"), int(args.get("count") or 8), int(args.get("step") or 1), args.get("width"))
        return outputs.contact_sheet(args.get("output") or "formcut", doc, folder, args.get("times"), int(args.get("width") or 480))
    if name == "encode":
        return _encode(args)
    if name == "build_status":
        return outputs.status(kits.load(args["kit"])[1])
    raise EngineError(f"no tool named {name}")


def _terminal(name: str, args: dict, owner: str) -> dict:
    if name == "terminal_open":
        return terminal.open_shell(owner, args.get("cols", 120), args.get("rows", 32), args.get("title")).describe()
    s = terminal.SESSIONS.get(str(args["id"]))
    if s is None or s.owner != owner:
        raise EngineError(f"no terminal {args['id']} that this agent opened; terminal_open makes one")
    if name == "terminal_send":
        text = args["text"] + ("\r" if args.get("enter") else "")
        if len(text.encode("utf-8")) > terminal.MAX_INPUT:
            raise EngineError(f"one send is at most {terminal.MAX_INPUT} bytes")
        terminal.write(s, text)
        return {"sent": True, "alive": s.alive}
    text, seq = s.snapshot()
    limit = max(1, min(int(args.get("limit") or 4000), terminal.SCROLLBACK))
    return {**s.describe(), "seq": seq, "text": text[-limit:]}


def call(name: str, args: dict, consent_state, client: str = "agent") -> dict:
    try:
        return ok(_run(name, args, consent_state, "agent:" + consent.client_key(client)))
    except (EngineError, terminal.TerminalError) as e:
        return fail(str(e))
    except (KeyError, TypeError) as e:
        return fail(f"{name}: missing or wrong argument ({e}); the tool's input schema lists what it takes")
