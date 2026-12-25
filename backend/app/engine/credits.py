from pathlib import Path

from . import jsonfile, kits

SECTIONS = (
    ("Music and sound", ("audio",)),
    ("Pictures, footage and logos", ("image", "video", "logo", "take", "still-set", "session-log")),
    ("Transcripts and captions", ("transcript",)),
    ("Fonts", ("font",)),
)
CLASS_WORDS = {
    "own": "the owner's own",
    "public-domain": "public domain",
    "attribution": "credit required",
    "limited": "free with usage limits",
    "restricted": "restricted",
}


def _line(asset: dict, kit_asset: dict, cls: str | None) -> str:
    parts = [f"{asset['id']}"]
    credit = asset.get("credit") or kit_asset.get("credit")
    if credit:
        parts.append(credit)
    elif cls == "attribution" or (cls is None and kits.CREDIT_FAMILY.search(asset.get("licence", ""))):
        parts.append("CREDIT MISSING: the licence asks for one")
    parts.append(f"licence: {asset.get('licence') or 'not recorded'}")
    if cls == "unknown":
        parts.append("LICENCE NOT CONFIRMED, do not publish")
    elif cls is None:
        parts.append("licence class not recorded")
    else:
        parts.append(CLASS_WORDS[cls])
    if kit_asset.get("source_url"):
        parts.append(kit_asset["source_url"])
    return "- " + " | ".join(parts)


def text(doc: dict, kit: dict) -> str:
    by_id = {a["id"]: a for a in kit.get("assets", [])}
    used = [a for a in doc.get("assets", []) if a["id"] not in kits.ideas_only(kit)]
    head = f"Credits for {doc['kit']['name']}, cut {doc['cut']}, {doc['aspect']}"
    out = [head, "=" * len(head), ""]
    placed = set()
    for title, kinds in SECTIONS:
        rows = [a for a in used if (a.get("kind") or by_id.get(a["id"], {}).get("kind")) in kinds]
        if not rows:
            continue
        out.append(title)
        for a in sorted(rows, key=lambda r: r["id"]):
            kit_asset = by_id.get(a["id"], {})
            out.append(_line(a, kit_asset, kits.licence_class(kit, kit_asset) if kit_asset else None))
            placed.add(a["id"])
        out.append("")
    rest = [a for a in used if a["id"] not in placed]
    if rest:
        out.append("Other files")
        for a in sorted(rest, key=lambda r: r["id"]):
            kit_asset = by_id.get(a["id"], {})
            out.append(_line(a, kit_asset, kits.licence_class(kit, kit_asset) if kit_asset else None))
        out.append("")
    fonts = [f for f in dict.fromkeys((doc.get("style", {}).get("type") or {}).values()) if f]
    if fonts:
        out.append("Typefaces named by the style")
        out += [f"- {f}: licence not recorded in the kit; add the font file as an asset to record it" for f in fonts if not any(a.get("kind") == "font" for a in used)]
        if any(a.get("kind") == "font" for a in used):
            out.append("- " + ", ".join(fonts) + " (see Fonts above)")
        out.append("")
    notes = [n for n in kits.licence_notes(kit)[1] if any(a["id"] in n for a in used)]
    if notes:
        out.append("Open licence notes")
        out += [f"- {n}" for n in notes]
        out.append("")
    if doc.get("placeholders"):
        out.append("This film contains example material: " + ", ".join(f"{p['shot']}/{p['slot']}" for p in doc["placeholders"]))
        out.append("")
    return "\n".join(out).rstrip() + "\n"


def write_beside(file: str | Path, doc: dict, kit: dict) -> Path:
    path = Path(file)
    target = path.with_name(path.stem + ".credits.txt")
    jsonfile.write_text(target, text(doc, kit))
    return target
