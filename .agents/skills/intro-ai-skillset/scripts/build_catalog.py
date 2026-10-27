#!/usr/bin/env python3
"""Build the embedded reference catalogs.

Every image is inlined as a data URI, so the catalogs are HTML files rather than
media files. That matters for a real budget reason: media inside a skill counts
against a sixty-seven file ceiling and consumes the conversation's upload slots,
while HTML counts only against the two hundred file limit. Embedding takes the
media count to zero and leaves every slot free for the user's own material.

The cost is that an embedded image cannot be opened directly. Run
scripts/extract_reference.py to pull any asset back out to a real file when it
needs looking at closely.

    python3 scripts/build_catalog.py --strips DIR --motion DIR --posters DIR \\
        --catalog catalog.csv --out reference/catalog
"""
import argparse
import base64
import csv
import collections
import html
import math
import os
import sys

GROUPS = [
    ("reveal", "Reveal", "The mark arrives by being drawn, painted, or transformed from another mark.",
     ["STROKE_DRAW", "BRUSH_INK", "LOGO_MORPH"]),
    ("assembly", "Assembly", "The mark arrives by parts converging and locking into place.",
     ["PARTICLE_ASSEMBLY", "GEOMETRIC_ASSEMBLY", "ISOMETRIC_3D"]),
    ("material", "Material and energy", "The mark arrives through the behaviour of a substance or a force.",
     ["LIQUID_MORPH", "ENERGY_BURST", "GLITCH_DATAMOSH", "SHARD_TRANSITION"]),
    ("type-character", "Type and character", "Letters and figures as the subject rather than the mark.",
     ["KINETIC_TYPO", "CHARACTER_CEL"]),
    ("not-intros", "Not intros", "The two largest groups in the corpus, and neither is a logo intro. "
     "Kept because their timing vocabulary is the cleanest available, and because "
     "mistaking one for an intro is a real and common error.",
     ["LOADER_LOOP", "UI_SCREEN_FLOW"]),
]

LOOK = {
    "STROKE_DRAW": "Draw order, and how much of the runtime the draw itself takes. Drawing in the order a hand would beats document order, and the difference is large.",
    "PARTICLE_ASSEMBLY": "The convergence deceleration, and the flash at the moment of resolution. Convergence without the impact flash reads as cheap.",
    "GEOMETRIC_ASSEMBLY": "Entry stagger and the overshoot on the lock. Rotation of eight to fifteen degrees resolving to zero adds life; past twenty it reads as chaotic.",
    "LIQUID_MORPH": "How far a silhouette can dissolve and still return. This archetype loops naturally and often has no resolution beat, which makes it a strong loader and a weak intro alone.",
    "KINETIC_TYPO": "Per-character stagger and where the word settles. Transform and opacity only; animating letter spacing triggers layout and stutters.",
    "GLITCH_DATAMOSH": "Burst length, burst count, and the clean resolve. Ending unstable reads as a rendering bug rather than a style choice.",
    "BRUSH_INK": "The mask edge, which is the entire technique. A clean edge reads as a wipe, not a brush.",
    "ISOMETRIC_3D": "How little time a rotation needs to read. The shortest median in the corpus, because a turn is instant.",
    "SHARD_TRANSITION": "Speed, and why this is connective tissue rather than a whole piece. It has no resolution beat.",
    "LOGO_MORPH": "The common primitive both marks decompose into. Dot decomposition is the most reusable single technique in the corpus because it works between any two marks.",
    "ENERGY_BURST": "Decay shape, and why this is a layer rather than a piece. Punctuation used as a sentence is noise.",
    "LOADER_LOOP": "Seamless cycles and the cleanest easing vocabulary in the corpus. A loop that runs forever cannot hide sloppy timing.",
    "UI_SCREEN_FLOW": "Transition timing and stagger, not intro structure. This is product marketing, and building one when an intro was asked for is a category error.",
    "CHARACTER_CEL": "Blink timing and secondary motion, the two details that carry perceived life. The least procedurally generable archetype in the set.",
}

CSS = """
:root{--bg:#0e0e10;--panel:#161619;--line:#26262b;--ink:#e8e6e3;--dim:#8b8b93;--accent:#f5a524}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);
  font:14px/1.6 ui-monospace,"SF Mono","JetBrains Mono",Menlo,Consolas,monospace}
a{color:var(--accent);text-decoration:none}
a:hover{text-decoration:underline}
header{padding:28px 32px 20px;border-bottom:1px solid var(--line);position:sticky;top:0;
  background:rgba(14,14,16,.94);backdrop-filter:blur(8px);z-index:10}
h1{margin:0 0 6px;font-size:17px;letter-spacing:.14em;text-transform:uppercase}
h2{margin:0 0 4px;font-size:15px;letter-spacing:.1em}
.sub{color:var(--dim);font-size:12px;max-width:78ch}
nav{margin-top:14px;display:flex;flex-wrap:wrap;gap:8px}
nav a{border:1px solid var(--line);border-radius:999px;padding:4px 12px;font-size:11px;
  letter-spacing:.08em;color:var(--dim)}
nav a:hover,nav a.on{color:var(--accent);border-color:var(--accent);text-decoration:none}
main{padding:26px 32px 80px;max-width:1500px}
section{margin:0 0 46px;border:1px solid var(--line);border-radius:10px;background:var(--panel);overflow:hidden}
.head{padding:18px 20px;border-bottom:1px solid var(--line);display:flex;
  justify-content:space-between;align-items:flex-start;gap:20px;flex-wrap:wrap}
.tag{font-size:10px;letter-spacing:.16em;color:var(--dim);border:1px solid var(--line);
  border-radius:4px;padding:2px 8px;white-space:nowrap}
.look{color:var(--dim);font-size:12px;max-width:70ch;margin-top:6px}
.toolbar{display:flex;gap:6px;padding:12px 20px 0}
.toolbar button{background:transparent;color:var(--dim);border:1px solid var(--line);
  border-radius:6px;padding:5px 14px;font:inherit;font-size:11px;letter-spacing:.1em;cursor:pointer}
.toolbar button.on{color:var(--accent);border-color:var(--accent)}
.view{padding:16px 20px 20px}
.view img{width:100%;height:auto;display:block;border-radius:6px;background:#101012}
.hide{display:none}
table{width:100%;border-collapse:collapse;font-size:12px;margin-top:4px}
th{text-align:left;color:var(--dim);font-weight:500;font-size:10px;letter-spacing:.14em;
  text-transform:uppercase;padding:8px 10px;border-bottom:1px solid var(--line)}
td{padding:7px 10px;border-bottom:1px solid #1d1d21;color:#cbc9c6}
tr:last-child td{border-bottom:none}
td.n{color:var(--accent)}
.energy{display:inline-block;height:4px;background:var(--accent);border-radius:2px;vertical-align:middle;opacity:.75}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:18px;padding:18px 20px 22px}
.card{border:1px solid var(--line);border-radius:8px;overflow:hidden;background:#111114}
.card img{width:100%;display:block}
.card .meta{padding:12px 14px}
.card h3{margin:0 0 4px;font-size:13px;letter-spacing:.06em}
.card p{margin:0;color:var(--dim);font-size:11.5px}
footer{color:var(--dim);font-size:11px;padding:0 32px 60px;max-width:80ch}
"""


def data_uri(path):
    with open(path, "rb") as fh:
        return "data:image/webp;base64," + base64.b64encode(fh.read()).decode("ascii")


def balanced(items, maxn=9):
    n = math.ceil(len(items) / maxn)
    if n <= 1:
        return [items]
    size = math.ceil(len(items) / n)
    return [items[i:i + size] for i in range(0, len(items), size)]


def sheet_names(arche, rows_for):
    chunks = balanced(rows_for)
    base = arche.lower().replace("_", "-")
    return [(base if len(chunks) == 1 else "{0}-{1}".format(base, i + 1), c)
            for i, c in enumerate(chunks)]


def page(title, subtitle, nav_items, current, body, footer_note):
    nav = "".join('<a href="{0}"{1}>{2}</a>'.format(
        h, ' class="on"' if h == current else "", html.escape(t)) for h, t in nav_items)
    return """<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title><style>{css}</style></head><body>
<header><h1>{title}</h1><div class="sub">{sub}</div><nav>{nav}</nav></header>
<main>{body}</main>
<footer>{foot}</footer>
<script>
document.addEventListener('click', function (e) {{
  var b = e.target.closest('.toolbar button'); if (!b) return;
  var sec = b.closest('section');
  sec.querySelectorAll('.toolbar button').forEach(function (x) {{ x.classList.remove('on'); }});
  b.classList.add('on');
  sec.querySelectorAll('.view').forEach(function (v) {{
    v.classList.toggle('hide', v.dataset.view !== b.dataset.view);
  }});
}});
</script></body></html>""".format(title=html.escape(title), css=CSS, sub=subtitle,
                                  nav=nav, body=body, foot=footer_note)


def main():
    ap = argparse.ArgumentParser(description="Build embedded reference catalogs.")
    ap.add_argument("--strips", required=True)
    ap.add_argument("--motion", required=True)
    ap.add_argument("--posters", required=True)
    ap.add_argument("--catalog", required=True)
    ap.add_argument("--out", required=True)
    args = ap.parse_args()

    rows = list(csv.DictReader(open(args.catalog)))
    by = collections.defaultdict(list)
    for r in rows:
        by[r["archetype"]].append(r)
    os.makedirs(args.out, exist_ok=True)

    nav = [("index.html", "Overview")] + [(g + ".html", t) for g, t, _, _ in GROUPS]
    nav += [("own-work.html", "Own work")]

    def energy_bar(v):
        try:
            w = min(100, max(3, float(v) / 30.0 * 100))
        except ValueError:
            w = 3
        return '<span class="energy" style="width:{0:.0f}px"></span>'.format(w)

    written = []

    # ---------------- group pages ----------------
    for slug, title, blurb, archetypes in GROUPS:
        body = []
        for arche in archetypes:
            items = by.get(arche, [])
            if not items:
                continue
            durs = sorted(float(r["dur_s"]) for r in items if r["dur_s"])
            med = durs[len(durs) // 2] if durs else 0
            body.append('<section id="{0}"><div class="head"><div>'.format(arche.lower()))
            body.append("<h2>{0}</h2>".format(arche.replace("_", " ")))
            body.append('<div class="look">{0}</div></div>'.format(html.escape(LOOK[arche])))
            body.append('<div><span class="tag">{0} FILES</span> '
                        '<span class="tag">MEDIAN {1:.2f}S</span></div></div>'.format(len(items), med))

            for name, chunk in sheet_names(arche, items):
                mp = os.path.join(args.motion, name + ".webp")
                sp = os.path.join(args.strips, name + ".webp")
                body.append('<div class="toolbar">'
                            '<button data-view="motion" class="on">MOTION</button>'
                            '<button data-view="frames">FRAMES</button></div>')
                if os.path.exists(mp):
                    body.append('<div class="view" data-view="motion">'
                                '<img alt="{0} motion grid" src="{1}"></div>'.format(name, data_uri(mp)))
                if os.path.exists(sp):
                    body.append('<div class="view hide" data-view="frames">'
                                '<img alt="{0} filmstrip" src="{1}"></div>'.format(name, data_uri(sp)))

            body.append("<table><tr><th>Sample</th><th>Duration</th><th>FPS</th>"
                        "<th>Size</th><th>Field</th><th>Cycle</th><th>Energy</th></tr>")
            for r in items:
                body.append(
                    "<tr><td class='n'>{0}</td><td>{1} s</td><td>{2}</td>"
                    "<td>{3} x {4}</td><td>{5}</td><td>{6}</td><td>{7} {8}</td></tr>".format(
                        html.escape(r["file"].replace("sample_", "").split(".")[0]),
                        r["dur_s"], r["fps"], r["w"], r["h"],
                        html.escape(r["bg"]), html.escape(r["loop"]),
                        energy_bar(r["motion"]), html.escape(r["motion"])))
            body.append("</table></section>")

        foot = ("Sample numbers match the labels on the sheets and the archetype entries in "
                "references/technique-catalog.md. Energy is mean frame-to-frame difference: "
                "corporate work sits at 0.1 to 5, consumer at 5 to 20, gaming and music at 20 to 65.")
        out = os.path.join(args.out, slug + ".html")
        open(out, "w").write(page("Reference: " + title, html.escape(blurb),
                                  nav, slug + ".html", "".join(body), foot))
        written.append(out)

    # ---------------- own work ----------------
    own = [
        ("icon-open_final.html", "Icon reveal, finished",
         "Continuous vector morph of eleven supplied cels. Themed through one inherited "
         "colour so a host controller recolours artwork, gradient stops and readout together. "
         "The progress bar is locked to the animation frame, not a timer, so it reaches full "
         "at the exact frame the artwork settles on every machine."),
        ("icon-close_final.html", "Icon collapse, finished",
         "The same shell serving the opposite moment. Compare the two word lists and the "
         "status line to see what changes between an entrance and an exit, and what does not."),
        ("boot_formnodal-wordmark-skip-button.html", "Liquid boot, with skip",
         "The most complete of the boot set. Dozens of blobs fly in on staggered arcs, merge "
         "under a goo filter, and fill the wordmark through a clip path of the letter outlines. "
         "The liquid never knows it is a wordmark, which is the whole idea."),
        ("boot_formhub-wordmark.html", "Liquid boot, formhub",
         "Same technique, different wordmark and palette. Read against the others to separate "
         "what carries the brand from what carries the technique."),
        ("boot_formdamn-wordmark.html", "Liquid boot, formdamn",
         "Same technique at a denser blob count, so the fill reads smoother and slower."),
        ("boot_formimdb-wordmark.html", "Liquid boot, formimdb",
         "Same technique on a wider lockup, where the fill has further to travel horizontally."),
        ("boot_sonny-wordmark.html", "Liquid boot, sonny",
         "Shortest wordmark in the set, so the fill completes fastest. The clearest view of "
         "the goo filter joining neighbouring blobs."),
    ]
    body = ['<section><div class="head"><div><h2>Finished builds</h2>'
            '<div class="look">Complete, approved work at full fidelity. These are the highest '
            'value files in the library because nothing about them is a sample: they shipped. '
            'Open any card to run the real animation.</div></div></div><div class="cards">']
    for fn, title, desc in own:
        poster = os.path.join(args.posters, fn.replace(".html", ".webp"))
        img = ('<img alt="{0}" src="{1}">'.format(html.escape(title), data_uri(poster))
               if os.path.exists(poster) else "")
        body.append('<a class="card" href="../own-work/{0}">{1}<div class="meta">'
                    "<h3>{2}</h3><p>{3}</p></div></a>".format(
                        fn, img, html.escape(title), html.escape(desc)))
    body.append("</div></section>")
    body.append('<section><div class="head"><div><h2>Source artwork</h2>'
                '<div class="look">The eleven numbered cels the icon morph was built from, in '
                'reference/own-work/icon-source-frames/, plus a flat white variant kept outside '
                'that folder. Real input for scripts/vector_morph.py. Frames one and eleven are '
                'identical, marking a loop, and frame ten sits past the final pose and returns to '
                'it, making it a designed overshoot rather than a key. Neither fact is visible by '
                'looking; both were found by measuring.</div></div></div></section>')
    out = os.path.join(args.out, "own-work.html")
    open(out, "w").write(page("Reference: Own work",
                              "Finished builds and the artwork behind them.",
                              nav, "own-work.html", "".join(body),
                              "Poster frames are captured mid-animation. Click a card to run the real file."))
    written.append(out)

    # ---------------- index ----------------
    durs = sorted(float(r["dur_s"]) for r in rows if r["dur_s"])
    body = ['<section><div class="head"><div><h2>The library</h2><div class="look">'
            'One hundred and two catalogued reference animations and seven finished builds. '
            'Every image is embedded, so the whole library costs zero media files and leaves '
            'every conversation upload slot free. Use scripts/extract_reference.py to pull any '
            'asset back out when it needs looking at closely.</div></div></div><div class="cards">']
    for slug, title, blurb, archetypes in GROUPS:
        n = sum(len(by.get(a, [])) for a in archetypes)
        body.append('<a class="card" href="{0}.html"><div class="meta"><h3>{1}</h3>'
                    "<p>{2}</p><p style='margin-top:8px;color:#f5a524'>{3} samples across {4} "
                    "archetypes</p></div></a>".format(slug, html.escape(title), html.escape(blurb),
                                                      n, len(archetypes)))
    body.append('<a class="card" href="own-work.html"><div class="meta"><h3>Own work</h3>'
                "<p>Finished builds and their source artwork.</p>"
                "<p style='margin-top:8px;color:#f5a524'>7 complete animations</p></div></a>")
    body.append("</div></section>")

    body.append('<section><div class="head"><div><h2>Corpus figures</h2><div class="look">'
                'The empirical defaults. Full tables, per-archetype durations and easing curves '
                'are in references/motion-defaults.md.</div></div></div>'
                "<table><tr><th>Parameter</th><th>Measured</th><th>Note</th></tr>")
    q1, med, q3 = durs[len(durs)//4], durs[len(durs)//2], durs[3*len(durs)//4]
    one = sorted(float(r["dur_s"]) for r in rows if r["loop"] == "oneshot" and r["dur_s"])
    dark = sum(1 for r in rows if r["bg"] == "dark")
    loop = sum(1 for r in rows if r["loop"] == "loop")
    land = sum(1 for r in rows if r["w"] and r["h"] and int(r["w"]) > int(r["h"]))
    for label, val, note in [
        ("Median duration, all", "{0:.2f} s".format(med), "quartiles {0:.2f} and {1:.2f}".format(q1, q3)),
        ("Median duration, one-shot", "{0:.2f} s".format(one[len(one)//2]), "this is the intro figure"),
        ("Dark background", "{0} of {1}".format(dark, len(rows)), "the default for a logo reveal"),
        ("Looping", "{0} of {1}".format(loop, len(rows)), "loaders loop, logo intros do not"),
        ("Landscape", "{0} of {1}".format(land, len(rows)), "square is social, portrait is stories"),
    ]:
        body.append("<tr><td>{0}</td><td class='n'>{1}</td><td>{2}</td></tr>".format(label, val, note))
    body.append("</table></section>")

    out = os.path.join(args.out, "index.html")
    open(out, "w").write(page("Intro Reference Library",
                              "A looking library. Open it during ideation, then build something "
                              "that is not any of it.",
                              nav, "index.html", "".join(body),
                              "A copied reference reads as a copied reference: it carries the timing "
                              "of a different mark and a different brief. What transfers is the "
                              "decision underneath, not the motion."))
    written.append(out)

    total = sum(os.path.getsize(p) for p in written)
    for p in sorted(written):
        print("  {0:44s} {1:5d} KB".format(os.path.basename(p), os.path.getsize(p) // 1024))
    print("total {0:.2f} MB across {1} files".format(total / 1e6, len(written)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
