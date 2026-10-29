import re

from . import beatgrid, captions, motion

SEVERITIES = ("critical", "high", "medium")
READ_CPS = 17.0
READ_LEAD = 0.35
WORD_STEP = {"title": 0.07, "lead": 0.06, "name": 0.05}
DEFAULT_STEP = 0.04
LIST_STEP = 0.1
STAGGER_BUDGET = 0.5
STAGGER_SHARE = 0.4
SKIP_READ = {"credits", "changelog", "story-frame", "audiogram", "terminal-type", "agent-session", "map", "milestones"}
SKIP_SLOTS = {"url", "licence", "terminal", "log", "tag", "backs", "coords"}
LOOPS = {"hero-loop", "ambient-loop", "cover-loop"}
SEQUENTIAL = {"quote-reel": "quotes"}
FLASH = {"montage", "bumper", "countdown", "launch-burst", "logo-sting", "yt-intro"}
HOLD_LIMIT = {"end-card": 8.0, "end-screen": 25.0, "plate-camera": 8.0, "logo-sting": 6.0, "bumper": 6.0, "quote": 8.0}
SETTLED = {"headline", "quote", "headline-pills", "end-card", "end-screen", "logo-sting", "bumper", "plate-camera"}
LIST_SLOTS = {"lines", "names", "labels", "pills", "items", "apps", "stills", "platforms"}
CONTINUOUS = {"hero-loop", "ambient-loop", "montage", "launch-burst", "zoom-tour", "agent-session", "agent-chat", "story-frame", "app-capture", "credits",
              "changelog", "audiogram", "terminal-type", "talking-head", "list-reveal", "cli-session", "keycaps", "countdown-beat"}
DEFAULT_HOLD = 4.0
SHORT_SECONDS = 0.5
VERY_SHORT_SECONDS = 0.25
EMOJI = re.compile("[\U0001F300-\U0001FAFF\\u2600-\\u27BF\U0001F000-\U0001F2FF\\u2B50\\u2B55\\uFE0F]")
VERTICAL = {"9:16", "886:1920"}
STEP_BAND = (0.03, 0.12)
FADE_SECONDS = 0.3


def _listed(text) -> list[str] | None:
    if isinstance(text, list):
        return text
    if isinstance(text, str) and "\n" in text.strip():
        return [x for x in text.split("\n") if x.strip()]
    return None


def _texts(shot: dict) -> list[tuple[str, str]]:
    out = []
    for name, value in (shot.get("slots") or {}).items():
        if isinstance(value, dict) and "text" in value:
            parts = value["text"] if isinstance(value["text"], list) else [value["text"]]
            out += [(name, p) for p in parts if isinstance(p, str) and p.strip()]
    return out


def _has_content(shot: dict) -> bool:
    return any(isinstance(v, dict) and (v.get("asset") or (isinstance(v.get("text"), str) and v["text"].strip()) or (isinstance(v.get("text"), list) and v["text"])
                                        or v.get("colour")) for v in (shot.get("slots") or {}).values())


def _profile(doc: dict, shot: dict | None = None) -> dict:
    return motion.resolve_profile((doc.get("style") or {}).get("motion"), ((shot or {}).get("params") or {}).get("profile"))


def _stagger(shot: dict, prof: dict) -> list[tuple[str, float]]:
    out = []
    for name, value in (shot.get("slots") or {}).items():
        if name in SKIP_SLOTS or not isinstance(value, dict) or "text" not in value:
            continue
        if _listed(value["text"]) is not None:
            out.append((name, max(0, len(_listed(value["text"])) - 1) * LIST_STEP, True))
        elif isinstance(value["text"], str):
            words = len(value["text"].split())
            total = max(0, words - 1) * WORD_STEP.get(name, DEFAULT_STEP) * prof["step"]
            out.append((name, min(total, prof["budget"]) if prof["budget"] else total, False))
    return out


def _arrival(shot: dict, prof: dict) -> float | None:
    seconds = shot["frames"]
    t = shot["type"]
    if t == "end-card":
        return 0.8 * min(1.5, seconds / 120)
    if t == "logo-sting":
        return 1.2
    if t in ("headline", "quote", "statement"):
        words = max((len((v.get("text") or "").split()) for v in (shot.get("slots") or {}).values() if isinstance(v, dict) and isinstance(v.get("text"), str)), default=1)
        return 0.9 + max(0, words - 1) * WORD_STEP["title"] * prof["step"]
    return None


def lint(doc: dict, waive: list[str] | None = None) -> dict:
    fps, total = doc["fps"], doc["frames"]
    shots = doc["shots"]
    found, skipped = [], []

    def add(rule, severity, shot, message, fix, frame=None):
        found.append({"rule": rule, "severity": severity, "shot": shot, "frame": frame, "message": message, "fix": fix})

    end = 0
    for s in shots:
        if s["start"] != end:
            add("gap", "critical", s["id"], f"{s['id']} starts at frame {s['start']} but the previous shot ends at {end}", "close the gap or overlap in the cut's timing", s["start"])
        end = s["start"] + s["frames"]
    if end != total:
        add("gap", "critical", shots[-1]["id"], f"the shots end at frame {end} but the film has {total}", "make the last shot fill the cut", end)

    p = beatgrid.beat_frames(doc)
    for i, s in enumerate(shots):
        sid, t, seconds = s["id"], s["type"], s["frames"] / fps
        if not _has_content(s):
            add("no-hero", "critical", sid, f"{sid} ({t}) has no text, picture or colour filled in, so nothing leads the moment", "bind a slot in the template or give the kit the missing field")
        if t not in SKIP_READ:
            groups = [(n, x) for n, x in _texts(s) if n not in SKIP_SLOTS | LIST_SLOTS and _listed((s["slots"][n] or {}).get("text")) is None]
            chars = sum(len(x) for _, x in groups)
            if chars:
                need = READ_LEAD + chars / READ_CPS
                visible = seconds - (s.get("transition") or {}).get("out", 0) / fps
                if visible < need * 0.7:
                    add("read-time", "high", sid, f"{sid} shows {chars} characters for {visible:.2f} s; reading them takes about {need:.2f} s", "lengthen the shot, shorten the words, or split the text over two shots", s["start"])
                elif visible < need:
                    add("read-time", "medium", sid, f"{sid} shows {chars} characters for {visible:.2f} s, a little under the {need:.2f} s they take to read", "hold the shot a few frames longer", s["start"])
        if t in SEQUENTIAL:
            rows = _listed(((s["slots"].get(SEQUENTIAL[t]) or {}).get("text"))) or []
            rows = rows[:max(1, int((s.get("params") or {}).get("max") or len(rows) or 1))]
            if rows:
                each = (seconds - 0.4) / len(rows)
                worst = max(len(r.split("|")[0].strip()) for r in rows)
                need = READ_LEAD + worst / READ_CPS
                if each < need * 0.7:
                    add("read-time", "high", sid, f"{sid} gives each of its {len(rows)} items {each:.2f} s; the longest has {worst} characters and takes about {need:.2f} s to read", "lengthen the shot, show fewer items, or shorten the words", s["start"])
                elif each < need:
                    add("read-time", "medium", sid, f"{sid} gives each item {each:.2f} s, a little under the {need:.2f} s the longest takes to read", "hold the shot a few frames longer", s["start"])
        if t not in FLASH and t not in CONTINUOUS:
            if seconds < VERY_SHORT_SECONDS:
                add("shot-too-short", "high", sid, f"{sid} lasts {seconds:.2f} s, too short to register", "merge it with a neighbour or give it a beat", s["start"])
            elif seconds < SHORT_SECONDS and i < len(shots) - 1:
                add("shot-too-short", "medium", sid, f"{sid} lasts {seconds:.2f} s", "keep one-beat shots for flashes and counters", s["start"])
        if t not in CONTINUOUS and t not in LOOPS:
            limit = HOLD_LIMIT.get(t, DEFAULT_HOLD) if (t in SETTLED or t in HOLD_LIMIT) else None
            if limit and seconds > limit:
                add("hold-too-long", "high", sid, f"{sid} ({t}) holds {seconds:.1f} s with nothing new arriving; the limit for it is {limit:g} s", "cut it shorter, or add a line or a picture partway", s["start"])
        prof = _profile(doc, s)
        groups = [] if t in SKIP_READ else _stagger(s, prof)
        for name in ("title", "lead", "name"):
            step = WORD_STEP[name] * prof["step"]
            if t not in SKIP_READ and step > STEP_BAND[1] and isinstance((s["slots"].get(name) or {}).get("text"), str) and len(s["slots"][name]["text"].split()) > 1:
                add("stagger-step", "medium", sid, f"{sid}.{name} brings each word in {step * 1000:.0f} ms after the last, past the {STEP_BAND[1] * 1000:.0f} ms where a line stops reading as one move", "lower style.motion.signature.stagger or pick a tighter profile", s["start"])
        for name, total_step, is_list in groups:
            if is_list:
                if total_step > seconds * STAGGER_SHARE:
                    add("stagger-share", "medium", sid, f"{sid}.{name} spends {total_step:.2f} s of its {seconds:.2f} s bringing its items in", "give the shot more time or fewer items", s["start"])
            elif total_step > STAGGER_BUDGET:
                add("stagger-budget", "critical", sid, f"{sid}.{name} staggers its words or items over {total_step:.2f} s, past the {STAGGER_BUDGET:g} s budget", "shorten the line or split the list", s["start"])
            elif total_step > seconds * STAGGER_SHARE:
                add("stagger-share", "high", sid, f"{sid}.{name} spends {total_step:.2f} s of its {seconds:.2f} s arriving", "give the shot more time or fewer words", s["start"])
        tr = s.get("transition") or {}
        if tr.get("in") and tr.get("out") and tr["out"] > tr["in"] and i < len(shots) - 1:
            add("exit-longer-than-entrance", "high", sid, f"{sid} fades out over {tr['out']} frames and in over {tr['in']}", "exits run shorter than entrances", s["start"])
        if t in LOOPS and (tr.get("in") or tr.get("out")):
            add("loop-fade", "critical", sid, f"{sid} is a loop but fades ({tr.get('in', 0)} in, {tr.get('out', 0)} out), so the seam shows", "remove the transition on a loop scene", s["start"])
        if EMOJI.search(" ".join(x for _, x in _texts(s))):
            add("emoji", "high", sid, f"{sid} has an emoji glyph in its text", "words and drawn icons only", s["start"])
    if shots and shots[0].get("transition", {}).get("in", 0) > fps // 2:
        add("first-half-second", "high", shots[0]["id"], f"the film opens with a {shots[0]['transition']['in']}-frame fade from black, so nothing moves in the first half second", "start on motion; shorten the fade-in", 0)
    if total / fps > 20:
        holds = [s for s in shots if s["type"] not in CONTINUOUS and s["frames"] / fps >= 1.5]
        moving = sum(s["frames"] for s in shots if s["type"] in CONTINUOUS)
        if len(holds) < 3 and moving * 2 < total:
            add("too-few-holds", "high", None, f"a {total / fps:.0f} s film has {len(holds)} real holds; at least three stills of stillness make the motion read", "lengthen a few shots so they settle")
    if sum(1 for s in shots if s["type"] in LOOPS) and any(s["type"] not in LOOPS for s in shots):
        add("loop-mixed", "high", None, "a loop cut holds shots that are not loop scenes, so its last frame cannot meet its first", "use only loop scenes in a loop cut")
    run = 1
    for a, b in zip(shots, shots[1:]):
        run = run + 1 if a["frames"] == b["frames"] else 1
        if run == 6:
            add("metronome", "medium", b["id"], "six shots in a row have the same length", "vary the hold lengths so the rhythm breathes", b["start"])
    if p:
        origin, _ = beatgrid.anchor(doc)
        for s in shots[1:]:
            _, off = beatgrid._fold(s["start"], origin, p)
            if abs(off) > 3:
                add("cut-off-grid", "high", s["id"], f"{s['id']} starts {off / fps * 1000:+.0f} ms from the nearest beat", "move it to a beat or pin it to a marker", s["start"])
            elif abs(off) > beatgrid.TOLERANCE_FRAMES:
                add("cut-off-grid", "medium", s["id"], f"{s['id']} starts {off / fps * 1000:+.0f} ms from the nearest beat", "move it to a beat or pin it to a marker", s["start"])
    else:
        skipped.append("cut-off-grid: the document has no tempo")
    style = doc.get("style") or {}
    speed = (style.get("motion") or {}).get("max_speed")
    if speed and speed > 2:
        add("max-speed", "medium", None, f"takes may play up to {speed:g} times speed, which reads as jarring beyond about 1.4", "lower style.motion.max_speed")
    zone = motion.zone(style, doc["aspect"]) or {}
    if doc["aspect"] in VERTICAL:
        low = min(zone.get("top", 0), zone.get("bottom", 0))
        if low < 0.1:
            add("safe-area", "medium", None, f"a vertical film with a safe margin of {low:g} of its height leaves words under the platform's buttons and captions", "set style.safe_area.preset (stories, youtube or feed) or style.safe_area.y to 0.1 or more for 9:16")
        longest = max((len(w) for s in shots for _, x in _texts(s) for w in x.split()), default=0)
        width = doc["width"] * (1 - zone.get("left", 0.05) - zone.get("right", 0.05)) if zone else doc["width"] * 0.9
        if longest * 0.55 * 0.08 * doc["height"] > width:
            add("text-overflow-risk", "medium", None, f"the longest word has {longest} characters, which at title size may run wider than the {width:.0f} px safe width", "use a shorter word or a smaller title for this aspect")
    names = {_profile(doc, s)["name"] for s in shots}
    if len(names) > 1:
        add("profile-mixed", "high", None, f"the film mixes the motion profiles {', '.join(sorted(names))}, so the same thing does not always move the same way", "give every scene the kit's profile; drop params.profile overrides unless the change is the point")
    if shots:
        last = shots[-1]
        gone = _arrival(last, _profile(doc, last))
        if gone is not None and last["type"] not in LOOPS:
            hold = last["frames"] / fps - gone - FADE_SECONDS
            want = _profile(doc, last)["hold"]
            if hold < want:
                add("final-hold", "medium", last["id"], f"{last['id']} keeps the finished frame for about {max(hold, 0):.1f} s before the film ends; the {_profile(doc, last)['name']} profile wants {want:g} s so the mark registers", "lengthen the closing shot or shorten the wording that arrives in it", last["start"])
    for kind, severity, message, fix, at in captions.findings(doc):
        add(kind, severity, None, message, fix, round(at * fps))
    for s in shots:
        if s["type"] in LOOPS and s["frames"] / fps < 4:
            add("loop-short", "medium", s["id"], f"{s['id']} loops every {s['frames'] / fps:.1f} s, which repeats fast enough to tire", "lengthen the loop", s["start"])
    skip = set(waive or [])
    kept = [f for f in found if f["rule"] not in skip]
    order = {s: i for i, s in enumerate(SEVERITIES)}
    kept.sort(key=lambda f: (order[f["severity"]], f["frame"] if f["frame"] is not None else -1))
    counts = {s: sum(1 for f in kept if f["severity"] == s) for s in SEVERITIES}
    return {"cut": doc["cut"], "template": (doc.get("template") or {}).get("id"), "aspect": doc["aspect"], "shots": len(shots), "seconds": round(total / fps, 2),
            "counts": counts, "ok": counts["critical"] == 0, "waived": sorted(skip), "skipped": skipped, "findings": kept}


def text(rep: dict) -> str:
    lines = [f"lint {rep['template']} {rep['cut']} {rep['aspect']}: {rep['shots']} shots, {rep['seconds']} s"]
    for f in rep["findings"]:
        lines.append(f"{f['severity'].upper():<8s} {f['rule']:<26s} {f['shot'] or '-':<14s} {f['message']}  -> {f['fix']}")
    lines += [f"skipped {s}" for s in rep["skipped"]]
    c = rep["counts"]
    lines.append(f"{c['critical']} critical, {c['high']} high, {c['medium']} medium: " + ("no critical findings" if rep["ok"] else "fix the critical findings first"))
    return "\n".join(lines)
