import argparse
import json
import subprocess
import sys
from pathlib import Path

from . import __version__
from .engine import EngineError, kits, music, posters, resolve, schema, stage, templates
from .engine.paths import REPO, helper_env, root


def _out(args, data, text: str) -> None:
    print(json.dumps(data, indent=2, ensure_ascii=False) if getattr(args, "json", False) else text)


def _report(errors: list[str], warnings: list[str], what: str) -> int:
    for w in warnings:
        print(f"note: {w}")
    for e in errors:
        print(f"error: {e}")
    print(f"{what}: {'not valid' if errors else 'valid'}" + (f" ({len(warnings)} note{'s' if len(warnings) != 1 else ''})" if warnings else ""))
    return 1 if errors else 0


def kit_new(args) -> int:
    path = kits.new(args.id, args.name or args.id, args.product, Path(args.dir) if args.dir else None)
    print(f"kit {args.id} created: {path}")
    return 0


def kit_add(args) -> int:
    for row in kits.add(args.kit, args.files, args.licence, args.role, args.credit, args.in_place, args.licence_class, [c.strip() for c in args.not_for.split(",") if c.strip()] if args.not_for else None):
        print(f"{row['id']}: already in the kit" if row.get("duplicate") else f"{row['id']}: {row['kind']}, {row['path']}")
    return 0


def kit_check(args) -> int:
    errors, warnings = kits.check(args.kit, args.deep)
    if args.json:
        print(json.dumps({"valid": not errors, "errors": errors, "notes": warnings}, indent=2))
        return 1 if errors else 0
    return _report(errors, warnings, "kit")


def template_list(args) -> int:
    rows = templates.listing()
    lines = [f"{r['id']:24s} {r['origin']:8s} {r['version']:8s} {', '.join(r['cuts']):24s} {', '.join(r['aspects'])}  {r['name']}" for r in rows]
    _out(args, rows, "\n".join(lines) if lines else "no templates")
    return 0


def template_new(args) -> int:
    print(f"template {args.id} created: {templates.new(args.id, args.name or args.id)}")
    return 0


def template_duplicate(args) -> int:
    print(f"template {args.id} created from {args.source}: {templates.duplicate(args.source, args.id, args.name)}")
    return 0


def template_check(args) -> int:
    tpl, _ = templates.load(args.template)
    return _report(templates.check(tpl), [], f"template {tpl.get('id', args.template)}")


def template_export(args) -> int:
    print(f"exported: {templates.export(args.template, Path(args.out) if args.out else None)}")
    return 0


def template_import(args) -> int:
    print(f"imported: {templates.import_(Path(args.file), args.replace)}")
    return 0


def template_posters(args) -> int:
    ids = args.ids or [t["id"] for t in templates.listing() if args.force or not t["poster"]]
    failed = 0
    for tid in ids:
        try:
            print(f"{tid}: {posters.render(tid, args.kit, args.cut, args.aspect)}")
        except EngineError as e:
            failed += 1
            print(f"{tid}: {e}")
    return 1 if failed else 0


def _build(args) -> tuple[dict, Path]:
    kit, folder = kits.load(args.kit)
    missing = kits.unsourced(kit)
    if missing:
        raise EngineError("; ".join(missing))
    errors = schema.errors("kit", kit)
    if errors:
        raise EngineError("the kit is not valid; `formpromo kit check` lists why")
    tpl, _ = templates.load(args.template)
    errors = templates.check(tpl)
    if errors:
        raise EngineError("the template is not valid; `formpromo template check` lists why")
    doc = resolve.resolve(kit, tpl, args.cut, args.track, args.aspect, folder=folder)
    errors = schema.errors("document", doc)
    if errors:
        raise EngineError("the built document is not valid, which is a FormPromo fault:\n  " + "\n  ".join(errors))
    return doc, folder


def build(args) -> int:
    doc, folder = _build(args)
    path = Path(args.out) if args.out else stage.save_build(doc, folder)
    if args.out:
        from .engine import jsonfile
        jsonfile.write(path, doc)
    checks = [c["id"] for c in doc["claims"] if c["status"] == "check"]
    print(f"{stage.key(doc)}: {len(doc['shots'])} shots, {doc['frames']} frames at {doc['fps']} fps -> {path}")
    if checks:
        print("note: claims under check: " + ", ".join(checks))
    for note in resolve.placeholder_notes(doc):
        print(f"warning: {note}")
    if args.stage:
        print(f"staged for the preview: {stage.stage_document(doc, Path(args.film) if args.film else None)}")
    return 0


def export(args) -> int:
    from .engine import outputs
    doc, folder = _build(args)
    stage.save_build(doc, folder)
    options = {k: v for k, v in (("out", args.out), ("film", args.film)) if v}
    if args.frames:
        options["frames"] = [int(f) for f in args.frames.split(",") if f.strip()]
    for name in ("format", "width", "fps", "source", "poster_at"):
        if getattr(args, name, None) is not None:
            options[name] = getattr(args, name)
    if getattr(args, "budget_kb", None):
        options["budget_kb"] = args.budget_kb
    if getattr(args, "safe_overlay", False):
        options["safe_overlay"] = True
    result = outputs.realise(args.output, doc, folder, options)
    for note in result.get("notes", []):
        print(f"note: {note}")
    if args.output == "loop":
        lines = [f"{kind}: {row['file']} ({row['kb']:.0f} KB, {row['width']} px" + (f", {row['fps']} fps" if "fps" in row else "") + (", over budget" if not row["within_budget"] else "") + ")"
                 for kind, row in result["files"].items()]
        lines.append(f"poster: {result['poster']['file']} (at {result['poster']['at']} s)")
        lines += [f"{kind} loop check: {c['status']}, seam {c['seam']} against {c['motion_in']} in and {c['motion_out']} out, excursion {c['excursion']}" for kind, c in result["loop_check"].items()]
        _out(args, result, "\n".join(lines))
        return 0
    _out(args, result, f"{stage.key(doc)} -> {args.output}: {result.get('file') or result.get('staged')}")
    return 1 if result.get("code") else 0


def encode(args) -> int:
    from .agent import tools
    params = {k: v for k, v in vars(args).items() if k in ("kit", "template", "cut", "track", "out") and v}
    if args.aspects:
        params["aspects"] = [a.strip() for a in args.aspects.split(",") if a.strip()]
    result = tools._encode(params)
    for row in result["targets"]:
        for f in row["files"]:
            print(f"{row['key']}: {f['status']} {f.get('path') or f.get('error') or ''}")
    _out(args, result, f"verified: {'yes' if result['verified'] else 'no'}")
    return 0 if result["verified"] else 1


def outputs_list(args) -> int:
    from .engine import outputs
    rows = outputs.listing()
    _out(args, rows, "\n".join(f"{o['name']:<10} {'ready' if o['available'] else 'missing':<8} {o['makes']}" for o in rows))
    return 0


def film_setup(args) -> int:
    film = Path(args.film) if args.film else root("film")
    copied = stage.setup_film(film)
    print(f"{film}: {len(copied)} files ({', '.join(copied)})")
    print("next: prep.py and intro.py in that folder make the takes and stills the timeline shows")
    return 0


SCRIPTS = {("timeline", "render"): "timeline/render.py", ("timeline", "deliver"): "timeline/deliver.py",
           ("capture", "take"): "capture/stepped.py", ("capture", "smooth"): "capture/smooth.py", ("capture", "redact"): "capture/redact.py"}


def pipeline_script(args) -> int:
    from .engine.outputs.film import python

    script = REPO / "pipeline" / SCRIPTS[(args.group, args.cmd)]
    return subprocess.run([*python(), str(script), *args.rest]).returncode


def render(args) -> int:
    doc, folder = _build(args)
    film = Path(args.film) if args.film else root("film")
    for need in ("render.py", "timeline.html"):
        if not (film / need).is_file():
            raise EngineError(f"{film} has no {need}; run `formpromo film setup`, then prep.py there")
    stage.save_build(doc, folder)
    stage.stage_document(doc, film)
    key = stage.key(doc)
    out = Path(args.out) if args.out else film / "out" / key / "frames"
    cmd = [sys.executable, "render.py", key, "--out", str(out)]
    if args.frames:
        cmd += ["--frames", args.frames]
    if args.step:
        cmd += ["--step", str(args.step)]
    env = helper_env()
    return subprocess.run(cmd, cwd=film, env=env).returncode


def music_beds(args) -> int:
    kit, _ = kits.load(args.kit)
    rows = music.beds(kit)
    lines = [f"{r['track']:20s} {r['cut']:7s} {r['bpm']:6.1f} bpm {r['seconds']:7.2f} s {r['bars']:6.2f} bars  " +
             " ".join(f"{k}={v}" for k, v in sorted(r["markers"].items(), key=lambda kv: kv[1])) for r in rows]
    _out(args, rows, "\n".join(lines) if lines else "the kit has no music beds")
    return 0


def music_fit(args) -> int:
    from .engine import bedfit
    rep = bedfit.fit(args.file, args.seconds, args.out, args.drop_at, args.drop, args.ending_bars, args.max_stretch, args.dry_run)
    m = rep["markers"]
    text = (f"{Path(rep['source']['file']).name}: {rep['source']['bpm']:g} bpm ({rep['source']['bpm_range'][0]:g} to {rep['source']['bpm_range'][1]:g}), "
            f"drop at {rep['drop_source_s']:.2f} s in the track\n"
            f"bed {rep['seconds']:g} s from {len(rep['pieces'])} piece(s) on bar lines, stretch {rep['stretch_pct']:+g} %"
            + (f", {len(rep['removed_silent_bars'])} near-silent stretch(es) taken out" if rep["removed_silent_bars"] else "")
            + "\nmarkers: " + ", ".join(f"{k} {v:g} s" for k, v in m.items())
            + (f"\nnote: {rep['note']}" if rep.get("note") else "") + (f"\n-> {rep['file']} (and .json)" if rep.get("file") else ""))
    _out(args, rep, text)
    return 0


def music_cut(args) -> int:
    if args.template:
        tpl, _ = templates.load(args.template)
        wanted = [(c["id"], c["seconds"]) for c in tpl["cuts"] if not args.cut or c["id"] == args.cut]
    elif args.cut and args.seconds:
        wanted = [(args.cut, args.seconds)]
    else:
        raise EngineError("name a template (every cut of it) or a cut and its --seconds")
    rows, short = [], []
    for cut, seconds in wanted:
        try:
            rows.append(music.cut_bed(args.kit, args.track, cut, seconds, args.replace))
        except music.TooShort as e:
            short.append(f"{cut}: {e}")
    if rows or not short:
        _out(args, rows, "\n".join(f"{r['track']} {r['cut']}: {r['seconds']:g} s, " + ("kept" if r.get("kept") else f"hit at {r['markers']['hit']} s") for r in rows))
    if short:
        raise EngineError("no bed was cut for " + "\n  ".join(short))
    return 0


def music_ending(args) -> int:
    rows = [music.end_on_hit(args.kit, args.track, cut) for cut in args.cut]
    _out(args, rows, "\n".join(f"{r['track']} {r['cut']}: the bed kept to {r['kept_until']:g} s, the track's close now lands on the hit at {r['close_at']:g} s" for r in rows))
    return 0


def music_analyze(args) -> int:
    music.analyze(args.files)
    return 0


def _document(args) -> tuple[dict, Path | None]:
    ref = getattr(args, "document", None) or (args.kit if args.kit and args.kit.endswith(".json") and Path(args.kit).is_file() else None)
    if ref:
        doc = json.loads(Path(ref).read_text(encoding="utf-8"))
        errors = schema.errors("document", doc)
        if errors:
            raise EngineError(f"{ref} is not a promo document: {errors[0]}")
        return doc, None
    if not (args.kit and args.template and args.cut):
        raise EngineError("name a kit with --template and --cut, or a document file")
    args.track = getattr(args, "track", None)
    args.aspect = getattr(args, "aspect", None)
    return _build(args)


def _bed(doc: dict, folder: Path | None) -> Path | None:
    for a in doc.get("assets", []):
        if a["id"] == doc.get("bed"):
            path = Path(a["path"])
            return path if path.is_absolute() else (folder / path if folder else None)
    return None


def lint_cmd(args) -> int:
    from .engine import lint
    doc, _ = _document(args)
    rep = lint.lint(doc, [w for w in (args.waive or "").split(",") if w])
    _out(args, rep, lint.text(rep))
    if not rep["ok"] or (args.strict and rep["counts"]["high"]):
        return 1
    return 0


def beats_cmd(args) -> int:
    from .engine import beatgrid
    doc, folder = _document(args)
    rep = beatgrid.report(doc, _bed(doc, folder) if not args.no_kicks else None)
    _out(args, rep, beatgrid.text(rep))
    return 1 if rep["off"] else 0


def check_film_cmd(args) -> int:
    from .engine import qa
    rep = qa.check_film(Path(args.film_file), Path(args.stage) if args.stage else None, args.target, args.loop, not args.no_scan)
    if args.out:
        Path(args.out).write_text(json.dumps(rep, indent=2, ensure_ascii=False), encoding="utf-8")
    _out(args, rep, qa.text(rep))
    return 0 if rep["ok"] else 1


def sheet_cmd(args) -> int:
    from .engine import sheets
    doc, folder = _build(args)
    stage.save_build(doc, folder)
    rep = sheets.make(doc, folder, args.mode, names=[n for n in (args.names or "").split(",") if n], at=args.at, count=args.count, step=args.step, width=args.width)
    _out(args, rep, f"{rep['mode']} sheet: {rep['sheet']} ({len(rep['tiles'])} tiles)")
    return 0


def parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="formpromo", description="FormPromo: kits and templates in, promo documents and previews out.",
                                epilog="The dispatcher also takes: (no word) or dev to open the window, serve, mcp, agents, doctor, packages, paths-check, claude, "
                                       "install, install-desktop, desktop build|dev. Each answers --help. Before any of them, "
                                       "--workspace DIR and --config FILE choose the workspace and the paths config for that run.")
    p.add_argument("--version", action="version", version=f"formpromo {__version__}")
    sub = p.add_subparsers(dest="group", required=True)

    kit = sub.add_parser("kit", help="create, fill and check kits").add_subparsers(dest="cmd", required=True)
    s = kit.add_parser("new", help="a new, empty kit")
    s.add_argument("id"); s.add_argument("--name"); s.add_argument("--product"); s.add_argument("--dir")
    s.set_defaults(fn=kit_new)
    s = kit.add_parser("add", help="ingest files or take folders into a kit")
    s.add_argument("kit"); s.add_argument("files", nargs="+"); s.add_argument("--licence", required=True)
    s.add_argument("--role"); s.add_argument("--credit"); s.add_argument("--in-place", action="store_true", help="record the files where they are instead of copying them in")
    s.add_argument("--licence-class", choices=kits.LICENCE_CLASSES, help="own, public-domain, attribution, limited, restricted or unknown")
    s.add_argument("--not-for", help="channels the licence excludes, comma separated: " + ", ".join(kits.CHANNELS))
    s.set_defaults(fn=kit_add)
    s = kit.add_parser("check", help="validate a kit and its references")
    s.add_argument("kit"); s.add_argument("--deep", action="store_true", help="also re-hash every asset"); s.add_argument("--json", action="store_true")
    s.set_defaults(fn=kit_check)

    tpl = sub.add_parser("template", help="list, make and share templates").add_subparsers(dest="cmd", required=True)
    s = tpl.add_parser("list"); s.add_argument("--json", action="store_true"); s.set_defaults(fn=template_list)
    s = tpl.add_parser("new", help="a new user template"); s.add_argument("id"); s.add_argument("--name"); s.set_defaults(fn=template_new)
    s = tpl.add_parser("duplicate", help="a user template copied from another"); s.add_argument("source"); s.add_argument("id"); s.add_argument("--name")
    s.set_defaults(fn=template_duplicate)
    s = tpl.add_parser("check"); s.add_argument("template"); s.set_defaults(fn=template_check)
    s = tpl.add_parser("export", help="write a .fptemplate file"); s.add_argument("template"); s.add_argument("--out"); s.set_defaults(fn=template_export)
    s = tpl.add_parser("import", help="add a .fptemplate file as a user template"); s.add_argument("file"); s.add_argument("--replace", action="store_true")
    s.set_defaults(fn=template_import)
    s = tpl.add_parser("posters", help="draw gallery posters from a kit (the sample kit by default); with no ids, every template that has none")
    s.add_argument("ids", nargs="*"); s.add_argument("--kit", default=posters.SAMPLE); s.add_argument("--cut"); s.add_argument("--aspect"); s.add_argument("--force", action="store_true")
    s.set_defaults(fn=template_posters)

    for name, fn, text in (("build", build, "resolve a kit and a template into a promo document"), ("render", render, "build, then render the preview frames")):
        s = sub.add_parser(name, help=text)
        s.add_argument("--kit", required=True); s.add_argument("--template", required=True); s.add_argument("--cut", required=True)
        s.add_argument("--track"); s.add_argument("--aspect"); s.add_argument("--film", help="the render stage folder (default: the film root)")
        if name == "build":
            s.add_argument("--out"); s.add_argument("--stage", action="store_true", help="also add it to the film folder's data/documents.js")
        else:
            s.add_argument("--out"); s.add_argument("--frames", help="comma list of frames"); s.add_argument("--step", type=int)
        s.set_defaults(fn=fn)

    s = sub.add_parser("export", help="build, then realise it as a host project (formcut, formvfx) or a staged preview")
    s.add_argument("output", help="preview, formcut or formvfx (formpromo outputs lists them)")
    s.add_argument("--kit", required=True); s.add_argument("--template", required=True); s.add_argument("--cut", required=True)
    s.add_argument("--track"); s.add_argument("--aspect"); s.add_argument("--out", help="where the project file goes (default: the kit's builds folder)")
    s.add_argument("--film"); s.add_argument("--frames", help="preview: comma list of frames to render"); s.add_argument("--json", action="store_true")
    s.add_argument("--format", choices=["gif", "webm", "both"], help="loop: the file kind (default gif)"); s.add_argument("--width", type=int, help="loop: pixel width")
    s.add_argument("--fps", type=int, help="loop: GIF frame rate"); s.add_argument("--budget-kb", type=int, help="loop: size budget per file")
    s.add_argument("--source", help="loop: a rendered MP4 to build from instead of rendering the film"); s.add_argument("--poster-at", type=float, help="loop: poster frame time in seconds")
    s.add_argument("--safe-overlay", action="store_true", help="film: draw the style's safe zone over the frames (review stills only)")
    s.set_defaults(fn=export)
    s = sub.add_parser("encode", help="FormCut projects encoded by FormEncoder, one per aspect, waited for and verified")
    s.add_argument("--kit", required=True); s.add_argument("--template", required=True); s.add_argument("--cut", required=True)
    s.add_argument("--track"); s.add_argument("--aspects", help="comma list (default: the kit's targets for the cut)"); s.add_argument("--out"); s.add_argument("--json", action="store_true")
    s.set_defaults(fn=encode)
    s = sub.add_parser("outputs", help="the outputs and whether their apps are here"); s.add_argument("--json", action="store_true"); s.set_defaults(fn=outputs_list)

    film = sub.add_parser("film", help="the render stage folder").add_subparsers(dest="cmd", required=True)
    s = film.add_parser("setup", help="copy the render scripts, timeline and data into the film folder"); s.add_argument("--film"); s.set_defaults(fn=film_setup)

    tl = sub.add_parser("timeline", help="any seekToFrame timeline page: frames out, then one gated MP4").add_subparsers(dest="cmd", required=True)
    for name, text in (("render", "frame-step a timeline page into numbered frames (resumable, shardable); --help for its options"),
                       ("deliver", "mux the frames with the bed and gate the MP4 (frames, audio length, size, music offset); --help for its options")):
        tl.add_parser(name, help=text, add_help=False)
    cap = sub.add_parser("capture", help="stepped capture of any web app, smoothness check, redaction").add_subparsers(dest="cmd", required=True)
    for name, text in (("take", "record the takes a JSON file declares, one step and one paint per frame; --help for its options"),
                       ("smooth", "frame-to-frame differences of a take: repeated frames and jumps"),
                       ("redact", "paint a redaction spec's rectangles over frames already recorded, into a copy")):
        cap.add_parser(name, help=text, add_help=False)

    s = sub.add_parser("lint", help="motion lint over a built promo document: critical, high and medium findings with a fix each")
    s.add_argument("kit", nargs="?", help="a kit, or a promo document file"); s.add_argument("--template"); s.add_argument("--cut"); s.add_argument("--track")
    s.add_argument("--aspect"); s.add_argument("--document", help="a promo document file instead of a kit"); s.add_argument("--waive", help="comma list of rule ids to leave out")
    s.add_argument("--strict", action="store_true", help="exit 1 on high findings too"); s.add_argument("--json", action="store_true"); s.set_defaults(fn=lint_cmd)
    s = sub.add_parser("beats", help="each cut's distance from the bed's beat grid and markers, flagged beyond a frame")
    s.add_argument("kit", nargs="?"); s.add_argument("--template"); s.add_argument("--cut"); s.add_argument("--track"); s.add_argument("--aspect")
    s.add_argument("--document"); s.add_argument("--no-kicks", action="store_true", help="skip measuring the bed's kick drums"); s.add_argument("--json", action="store_true")
    s.set_defaults(fn=beats_cmd)
    s = sub.add_parser("check-film", help="post-render checks on an MP4: pops and flashes, frozen stretches, loop seam, mix, export compliance")
    s.add_argument("film_file"); s.add_argument("--stage", help="the film stage folder (default: found beside the file); lists the film's own cuts and seams")
    s.add_argument("--target", default="social", choices=["social", "web", "store"]); s.add_argument("--loop", action="store_true", default=None, help="treat it as a loop")
    s.add_argument("--no-scan", action="store_true", help="skip the frame scan"); s.add_argument("--out", help="also write the JSON report here"); s.add_argument("--json", action="store_true")
    s.set_defaults(fn=check_film_cmd)
    s = sub.add_parser("sheet", help="a review sheet: even, beats, markers, strip, overview, phone or named frames")
    s.add_argument("--kit", required=True); s.add_argument("--template", required=True); s.add_argument("--cut", required=True)
    s.add_argument("--track"); s.add_argument("--aspect"); s.add_argument("--mode", default="even", choices=["even", "beats", "markers", "strip", "overview", "phone", "named"])
    s.add_argument("--names", help="named mode: comma list (start, end, mid, shot:ID, cut:ID, marker:NAME, 12.4s, a frame number)")
    s.add_argument("--at", help="strip mode: a time in seconds, or seam:ID / cut:ID / marker:NAME")
    s.add_argument("--count", type=int, default=8); s.add_argument("--step", type=int, default=1); s.add_argument("--width", type=int); s.add_argument("--json", action="store_true")
    s.set_defaults(fn=sheet_cmd)

    mus = sub.add_parser("music", help="beds and track analysis").add_subparsers(dest="cmd", required=True)
    s = mus.add_parser("beds"); s.add_argument("kit"); s.add_argument("--json", action="store_true"); s.set_defaults(fn=music_beds)
    s = mus.add_parser("fit", help="fit any track to a length: beats and bars found from the audio (tempo may drift), near-silent breaks taken out, "
                                   "cut on bar lines, the drop placed where asked, the rest within a small stretch")
    s.add_argument("file"); s.add_argument("--seconds", type=float, required=True); s.add_argument("--out", help="default: <track>__<seconds>s.wav beside it")
    s.add_argument("--drop-at", type=float, help="where the drop lands in the bed, seconds"); s.add_argument("--drop", type=float, help="where the drop is in the track, seconds (default: found)")
    s.add_argument("--ending-bars", type=int, default=2); s.add_argument("--max-stretch", type=float, default=0.03, help="largest tempo change allowed, a fraction")
    s.add_argument("--dry-run", action="store_true", help="plan only, write nothing"); s.add_argument("--json", action="store_true"); s.set_defaults(fn=music_fit)
    s = mus.add_parser("cut", help="cut a track's bed for a template's cuts (or one cut of any length): drop1 a bar in, the hit near the end")
    s.add_argument("kit"); s.add_argument("--track", required=True); s.add_argument("--template"); s.add_argument("--cut"); s.add_argument("--seconds", type=float)
    s.add_argument("--replace", action="store_true"); s.add_argument("--json", action="store_true"); s.set_defaults(fn=music_cut)
    s = mus.add_parser("ending", help="rebuild a cut's bed so the music stays up after its close and the track's own close lands on the cut's hit")
    s.add_argument("kit"); s.add_argument("--track", required=True); s.add_argument("--cut", required=True, action="append")
    s.add_argument("--json", action="store_true"); s.set_defaults(fn=music_ending)
    s = mus.add_parser("analyze", help="beat grid, sections and energy of tracks (the pipeline's analyze.py and grid.py)"); s.add_argument("files", nargs="+")
    s.set_defaults(fn=music_analyze)
    return p


def main(argv: list[str] | None = None) -> int:
    argv = sys.argv[1:] if argv is None else argv
    if len(argv) > 1 and (argv[0], argv[1]) in SCRIPTS:
        args = argparse.Namespace(fn=pipeline_script, group=argv[0], cmd=argv[1], rest=argv[2:])
    else:
        args = parser().parse_args(argv)
    try:
        return args.fn(args)
    except EngineError as e:
        print(f"formpromo: {e}", file=sys.stderr)
        return 1
    except KeyboardInterrupt:
        return 130


if __name__ == "__main__":
    sys.exit(main())
