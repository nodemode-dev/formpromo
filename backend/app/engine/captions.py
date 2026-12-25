import codecs
import re
from pathlib import Path

from . import EngineError, jsonfile

MIN_PAGE = 0.7
READ_CPS = 17.0
MAX_WORDS = 4
MIN_WORDS = 2
GAP_FRAMES = 3
STAMP = re.compile(r"(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})")
ARROW = re.compile(r"\s*-->\s*")
TAGS = re.compile(r"<[^>]*>")
INLINE = re.compile(r"<((?:\d+:)?\d{1,2}:\d{2}\.\d{1,3})>")


def seconds(text: str) -> float:
    m = STAMP.fullmatch(text.strip())
    if not m:
        raise EngineError(f"not a caption time: {text!r}")
    h, mi, s, ms = int(m.group(1) or 0), int(m.group(2)), int(m.group(3)), m.group(4).ljust(3, "0")
    return h * 3600 + mi * 60 + s + int(ms) / 1000


def read(path: Path) -> tuple[str, str]:
    raw = Path(path).read_bytes()
    first = "utf-16" if raw.startswith((codecs.BOM_UTF16_LE, codecs.BOM_UTF16_BE)) else "utf-8"
    for encoding in (first, "cp1252"):
        if encoding == "cp1252" and b"\0" in raw:
            break
        try:
            return raw.decode(encoding), encoding
        except UnicodeDecodeError:
            continue
    raise EngineError(f"{Path(path).name} is not text FormPromo can read (it tried UTF-8 and Windows-1252); save the transcript as UTF-8 and add it again")


def _words_of(raw: str, start: float, end: float) -> tuple[list[dict], bool]:
    stamps = list(INLINE.finditer(raw))
    if stamps:
        marks, last = [], 0
        pieces = []
        for m in stamps:
            pieces.append((raw[last:m.start()], marks[-1] if marks else start))
            marks.append(seconds(m.group(1)))
            last = m.end()
        pieces.append((raw[last:], marks[-1]))
        words = []
        for k, (chunk, t0) in enumerate(pieces):
            t1 = marks[k] if k < len(marks) else end
            parts = TAGS.sub("", chunk).split()
            for j, w in enumerate(parts):
                a = t0 + (t1 - t0) * j / len(parts)
                b = t0 + (t1 - t0) * (j + 1) / len(parts)
                words.append({"w": w, "t0": a, "t1": b})
        if words:
            return words, False
    parts = TAGS.sub("", raw).split()
    if not parts:
        return [], False
    weights = [len(w) + 1 for w in parts]
    total, t, words = sum(weights), start, []
    for w, wt in zip(parts, weights):
        d = (end - start) * wt / total
        words.append({"w": w, "t0": t, "t1": t + d})
        t += d
    return words, True


def parse(text: str) -> list[dict]:
    text = text.lstrip("﻿").replace("\r\n", "\n").replace("\r", "\n")
    cues = []
    for block in re.split(r"\n\s*\n", text.strip()):
        lines = [l for l in block.split("\n") if l.strip()]
        at = next((i for i, l in enumerate(lines) if "-->" in l), None)
        if at is None:
            continue
        left, right = ARROW.split(lines[at], 1)
        start, end = seconds(left), seconds((right.split() or [""])[0])
        raw = " ".join(lines[at + 1:])
        if not TAGS.sub("", raw).strip():
            continue
        words, estimated = _words_of(raw, start, end)
        if end <= start:
            raise EngineError(f"a caption cue ends at {end:.3f} s before it starts at {start:.3f} s")
        cues.append({"start": start, "end": end, "text": " ".join(w["w"] for w in words), "words": words, "estimated": estimated})
    if not cues:
        raise EngineError("the transcript holds no caption cues")
    cues.sort(key=lambda c: c["start"])
    return cues


def _split(words: list[dict], pages: int) -> list[list[dict]]:
    n = len(words)
    base, extra = divmod(n, pages)
    sizes = [base + (1 if i < extra else 0) for i in range(pages)]
    out, i = [], 0
    for size in sizes:
        out.append(words[i:i + size])
        i += size
    return out


def _page_cut(words: list[dict]) -> list[list[dict]]:
    n = len(words)
    if n <= MAX_WORDS:
        return [words]
    pages = -(-n // MAX_WORDS)
    best = _split(words, pages)
    ends = [i for i, w in enumerate(words) if re.search(r"[,.;:!?]$", w["w"])]
    if ends:
        want = [sum(len(p) for p in best[:k + 1]) for k in range(len(best) - 1)]
        cuts = []
        for target in want:
            near = min(ends, key=lambda e: abs(e + 1 - target))
            cuts.append(near + 1 if abs(near + 1 - target) <= 1 else target)
        out, prev = [], 0
        for c in cuts + [n]:
            out.append(words[prev:c])
            prev = c
        if all(MIN_WORDS <= len(p) <= MAX_WORDS for p in out) and len(out) == len(best):
            return out
    return best


def pages(cues: list[dict], fps: int, offset: float = 0.0, limit: float | None = None) -> list[dict]:
    out = []
    for cue in cues:
        words = [{**w, "t0": w["t0"] + offset, "t1": w["t1"] + offset} for w in cue["words"]]
        if limit is not None:
            words = [w for w in words if w["t0"] < limit and w["t1"] > 0]
        words = [w for w in words if w["t1"] > 0]
        if not words:
            continue
        cut = _page_cut(words)
        while len(cut) > 1 and min(p[-1]["t1"] - p[0]["t0"] for p in cut) < MIN_PAGE:
            cut = _split(words, len(cut) - 1)
        for p in cut:
            out.append({"t0": max(0.0, p[0]["t0"]), "t1": p[-1]["t1"], "words": [{"w": w["w"], "t0": max(0.0, w["t0"]), "t1": w["t1"]} for w in p]})
    out.sort(key=lambda p: p["t0"])
    for i, p in enumerate(out):
        nxt = out[i + 1]["t0"] if i + 1 < len(out) else None
        if nxt is not None and p["t1"] > nxt:
            p["t1"] = nxt
        room = (nxt - GAP_FRAMES / fps - 1e-6) if nxt is not None else p["t1"] + MIN_PAGE
        if p["t1"] - p["t0"] < MIN_PAGE:
            p["t1"] = max(p["t1"], min(p["t0"] + MIN_PAGE, room))
        if nxt is not None and 0 < nxt - p["t1"] <= GAP_FRAMES / fps + 1e-6:
            p["t1"] = nxt
    if limit is not None:
        out = [p for p in out if p["t0"] < limit]
        for p in out:
            p["t1"] = min(p["t1"], limit)
    for p in out:
        p["t0"], p["t1"] = round(p["t0"], 3), round(p["t1"], 3)
        for w in p["words"]:
            w["t0"], w["t1"] = round(w["t0"], 3), round(w["t1"], 3)
    return out


def build(path: Path, fps: int, total_frames: int, offset: float = 0.0) -> dict:
    cues = parse(read(path)[0])
    limit = total_frames / fps
    made = pages(cues, fps, offset, limit)
    return {"estimated": any(c["estimated"] for c in cues), "pages": made}


def findings(doc: dict) -> list[tuple[str, str, str, str, float | None]]:
    caps = doc.get("captions")
    if not caps:
        return []
    fps = doc["fps"]
    out = []
    ps = caps["pages"]
    for i, p in enumerate(ps):
        text = " ".join(w["w"] for w in p["words"])
        dur = p["t1"] - p["t0"]
        if dur < MIN_PAGE - 1e-3:
            out.append(("caption-length", "high", f"the caption page {text!r} stays {dur:.2f} s, under the {MIN_PAGE:g} s a page needs", "lengthen the cue in the transcript or merge it with its neighbour", p["t0"]))
        if dur > 0 and len(text) / dur > READ_CPS * 1.0 + 1e-6:
            out.append(("caption-rate", "high", f"the caption page {text!r} asks for {len(text) / dur:.0f} characters a second (the limit is {READ_CPS:g})", "shorten the words or give the cue more time", p["t0"]))
        if any(w["t0"] < p["t0"] - 1e-3 for w in p["words"]):
            out.append(("caption-sync", "critical", f"a word of {text!r} lights before its page begins", "regenerate the captions from the transcript", p["t0"]))
        if i + 1 < len(ps):
            gap = round((ps[i + 1]["t0"] - p["t1"]) * fps)
            if 1 <= gap <= GAP_FRAMES:
                out.append(("caption-gap", "medium", f"a gap of {gap} frames between {text!r} and the next caption page flickers", "close the gap or leave a real pause", p["t1"]))
    return out


def srt_time(t: float) -> str:
    ms = round(t * 1000)
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"


def vtt_time(t: float) -> str:
    return srt_time(t).replace(",", ".")


def sidecar_cues(cues: list[dict], offset: float, limit: float) -> list[dict]:
    out = []
    for c in cues:
        a, b = c["start"] + offset, c["end"] + offset
        if b <= 0 or a >= limit:
            continue
        out.append({"start": max(0.0, a), "end": min(limit, b), "text": c["text"]})
    return out


def srt(cues: list[dict]) -> str:
    return "\n".join(f"{i}\n{srt_time(c['start'])} --> {srt_time(c['end'])}\n{c['text']}\n" for i, c in enumerate(cues, 1))


def vtt(cues: list[dict]) -> str:
    return "WEBVTT\n\n" + "\n".join(f"{vtt_time(c['start'])} --> {vtt_time(c['end'])}\n{c['text']}\n" for c in cues)


def write_beside(file: str | Path, doc: dict, source: Path, offset: float = 0.0) -> list[Path]:
    path = Path(file)
    cues = sidecar_cues(parse(read(source)[0]), offset, doc["frames"] / doc["fps"])
    made = []
    for ext, render in (("srt", srt), ("vtt", vtt)):
        target = path.with_name(path.stem + "." + ext)
        jsonfile.write_text(target, render(cues))
        made.append(target)
    return made
