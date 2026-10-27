"""Conform the shot list of each cut to each music bed: every shot boundary lands on a bar line of that bed,
act changes land on the bed's structural moments (drop, break, launch, close). Writes edl/<cut>__<track>.json
and a CSV of all 12, and prints a summary."""
import json, glob, csv, os
import fpconfig
FPS = 30
BEDS = f"{fpconfig.AUDIO}/beds"
OUT = f"{fpconfig.AUDIO}/edl"
os.makedirs(OUT, exist_ok=True)

# Act II feature cards, in film order: (id, title, ideal bars, min bars, drop priority: lower drops first; None = never drop)
CARDS = [("C1", "Layers", 2, 2, None), ("C2", "Remove background", 3, 2, None), ("C3", "Adjustment layers", 2, 2, 5),
         ("C4", "Type", 2, 2, 3), ("C5", "Remove anything", 2, 2, 6), ("C6", "Generative Fill", 4, 3, None),
         ("C7", "Layer effects", 2, 2, 7), ("C8", "Film looks", 2, 2, None), ("C9", "Liquify", 2, 2, 2),
         ("C10", "Neural filters", 2, 2, 4), ("C11", "Keyframes", 2, 2, None), ("C12", "PSD in. PSD out.", 1, 1, 1),
         ("C13", "600 megapixels", 1, 1, 0), ("C14", "And everything else", 3, 2, None)]
GROW = ["C6", "C2", "C14", "C8", "C7", "C11", "C3", "C10"]   # who gets an extra bar when Act II is long

def fit_cards(n_bars):
    cards = [[c[0], c[1], c[2]] for c in CARDS]
    total = lambda: sum(c[2] for c in cards)
    # shrink: drop by priority, then trim to minimums
    order = sorted([c for c in CARDS if c[4] is not None], key=lambda c: c[4])
    while total() > n_bars:
        shrinkable = [c for c in cards if c[2] > dict((x[0], x[3]) for x in CARDS)[c[0]]]
        if shrinkable and total() - n_bars <= len(shrinkable) and any(c[0] in ("C6", "C2", "C14") for c in shrinkable):
            for c in shrinkable:
                if c[0] in ("C6", "C2", "C14") and total() > n_bars: c[2] -= 1
            continue
        victim = order.pop(0)[0]
        cards = [c for c in cards if c[0] != victim]
    i = 0
    while total() < n_bars:
        cid = GROW[i % len(GROW)]
        for c in cards:
            if c[0] == cid: c[2] += 1
        i += 1
    return cards

def shots_master(bed):
    m, bar, T = bed["markers"], bed["bar_seconds"], bed["seconds"]
    tr = bed["track"]
    drop1, launch = m["drop1"], m["launch"]
    turn = {"graphite-run": lambda: m["lift"], "open-horizon": lambda: m["soft"], "precision-velocity": lambda: m["b"],
            "the-snap-point": lambda: round(m["drop1"] + 35 * bar, 3)}[tr]()
    close = {"graphite-run": lambda: m["outro"], "open-horizon": lambda: m["loud_end"] - 2 * bar,
             "precision-velocity": lambda: round(launch + 21 * bar, 3), "the-snap-point": lambda: m["outro"]}[tr]()
    S = []
    # Act I
    pre = int(round((drop1 - bar) / bar))           # whole bars before the pull-back bar
    s01 = max(1, round(pre * 0.6))
    S += [("S01", "Neon: PHOTON STUDIO IS DEAD", 0, s01 * bar), ("S02", "Pan to the FORM VIS mural", s01 * bar, drop1 - bar),
          ("S03", "Pull back; Meet formvis. lands on the drop", drop1 - bar, drop1 + 2 * bar)]
    # Act II
    t = drop1 + 2 * bar
    n = int(round((turn - t) / bar))
    for cid, title, bars in fit_cards(n):
        S.append((cid, title, t, t + bars * bar)); t += bars * bar
    t = turn
    # Act III before the launch: A1 2 bars, A2 the rest but 4, A3 the last 4 bars (the click lands in the break)
    pre_bars = round((launch - turn) / bar, 2)
    a3 = launch - 4 * bar if pre_bars >= 8 else launch - 3 * bar
    S += [("A1", "formvis works with your AI agents", turn, turn + 2 * bar), ("A2", "Connect: one line, 50 tools", turn + 2 * bar, a3),
          ("A3", "You stay in control: Allow, in the break", a3, launch), ("A4", "Launch: light trails on the drop", launch, launch + bar)]
    post = int(round((close - launch) / bar))
    tail = 3 if tr == "precision-velocity" else 2
    a5_end = launch + (post - 2 - tail) * bar
    S += [("A5", "The agent at work (real Claude Code session)", launch + bar, a5_end), ("A6", "Every edit is a step you can undo", a5_end, a5_end + 2 * bar),
          ("A7", "Exports fan out: 1:1, 16:9, 9:16", a5_end + 2 * bar, close)]
    # Act IV
    if tr == "open-horizon":
        S += [("E1", "Runs where you work", close, close + bar), ("E2", "Free. Open source.", close + bar, m["loud_end"]), ("E3", "End card", m["loud_end"], T)]
    elif tr == "precision-velocity":
        S += [("E1", "Runs where you work", close, m["outro"]), ("E2", "Free. Open source.", m["outro"], m["outro"] + 2 * bar), ("E3", "End card", m["outro"] + 2 * bar, T)]
    else:
        S += [("E1", "Runs where you work", close, close + 2 * bar), ("E2", "Free. Open source.", close + 2 * bar, close + 3 * bar), ("E3", "End card", close + 3 * bar, T)]
    return S

def shots_c67(bed):
    m, bar, T = bed["markers"], bed["bar_seconds"], bed["seconds"]
    sp1, sp2 = bed["splices_at"]
    drop1, launch = m["drop1"], m["launch"]
    S = [("S01", "Neon: PHOTON STUDIO IS DEAD", 0, bar), ("S03", "Pan, pull back; Meet formvis. on the drop", bar, drop1 + bar)]
    t = drop1 + bar
    n = int(round((sp1 - t) / bar))
    lineup = [("C2", "Remove background", 2), ("C6", "Generative Fill", 3), ("C3", "Adjustment layers", 1), ("C4", "Type", 1),
              ("C8", "Film looks", 1), ("C9", "Liquify", 1), ("C10", "Neural filters", 1), ("C11", "Keyframes", 1), ("C14", "And everything else", 2)]
    while sum(b for *_, b in lineup) > n:
        lineup = [x for x in lineup if x[0] != {13: "C4", 12: "C4"}.get(sum(b for *_, b in lineup), "C9")] if any(x[0] == "C4" for x in lineup) else [x for x in lineup if x[0] != "C9"]
    while sum(b for *_, b in lineup) < n:
        lineup = [(a, b, c + 1) if a == "C14" else (a, b, c) for a, b, c in lineup]
    for cid, title, bars in lineup:
        S.append((cid, title, t, t + bars * bar)); t += bars * bar
    S += [("A1", "your AI agents.", sp1, sp1 + bar), ("A3", "Allow, in the break", sp1 + bar, launch),
          ("A5", "The agent at work, on the drop", launch, sp2 - 2 * bar), ("A7", "Exports fan out", sp2 - 2 * bar, sp2),
          ("E2", "Free. Open source.", sp2, sp2 + 2 * bar), ("E3", "End card", sp2 + 2 * bar, T)]
    return S

def shots_c26(bed):
    m, bar, T = bed["markers"], bed["bar_seconds"], bed["seconds"]
    sp1, sp2 = bed["splices_at"]
    drop1, launch = m["drop1"], m["launch"]
    return [("S01", "Neon: PHOTON STUDIO IS DEAD", 0, drop1), ("S03", "Meet formvis. on the drop", drop1, drop1 + bar),
            ("C2", "Remove background", drop1 + bar, drop1 + 2 * bar), ("C6", "Generative Fill", drop1 + 2 * bar, drop1 + 3 * bar),
            ("C8", "Film looks", drop1 + 3 * bar, sp1), ("A3", "Your AI agent edits it: Allow, in the break", sp1, launch),
            ("A5", "The agent at work, on the drop", launch, sp2), ("E2", "Free. Open source.", sp2, sp2 + bar), ("E3", "End card", sp2 + bar, T)]

rows = []
for j in sorted(glob.glob(f"{BEDS}/*.json")):
    bed = json.load(open(j))
    S = {"master": shots_master, "c67": shots_c67, "c26": shots_c26}[bed["cut"]](bed)
    out = []
    for sid, title, a, b in S:
        fa, fb = int(round(a * FPS)), int(round(b * FPS))
        out.append(dict(shot=sid, title=title, start_frame=fa, frames=fb - fa, start=round(a, 3), end=round(b, 3)))
    assert out[0]["start_frame"] == 0 and out[-1]["start_frame"] + out[-1]["frames"] == bed["frames"], (bed["cut"], bed["track"], out[-1])
    for x, y in zip(out, out[1:]):
        assert x["start_frame"] + x["frames"] == y["start_frame"] and x["frames"] > 0, (bed["cut"], bed["track"], x, y)
    json.dump(dict(cut=bed["cut"], track=bed["track"], frames=bed["frames"], fps=FPS, bpm=bed["bpm"], shots=out),
              open(f"{OUT}/{bed['cut']}__{bed['track']}.json", "w"), indent=1)
    for x in out: rows.append(dict(cut=bed["cut"], track=bed["track"], **x))
    a5 = next(x for x in out if x["shot"] == "A5")
    dropped = [c[0] for c in CARDS if not any(x["shot"] == c[0] for x in out)] if bed["cut"] == "master" else []
    acts = {k: next((x["start"] for x in out if x["shot"] == k), None) for k in ("C1", "C2", "A1", "A3", "A4", "A5", "E1", "E2", "E3")}
    print(f'{bed["cut"]:6s} {bed["track"]:18s} {len(out):2d} shots  A5 {a5["frames"]/FPS:5.1f}s  acts {acts}  dropped {dropped}')
with open(f"{OUT}/all_versions.csv", "w", newline="") as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0].keys())); w.writeheader(); w.writerows(rows)
