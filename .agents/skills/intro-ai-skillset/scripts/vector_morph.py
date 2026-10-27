#!/usr/bin/env python3
"""Turn a numbered set of SVG frames into one continuous vector morph.

Standard library only, apart from svg_frames.py beside it.

The stages, and the defect each prevents, are documented in
sub-skills/frame-morph-engine/references/morph-pipeline.md. In short:

  parse      -> gradients resolved through the whole reference chain
  track      -> optimal one-to-one assignment, not greedy
  strands    -> every element in every frame owned exactly once
  resample   -> arc length with corner snapping, targets re-sorted after snapping
  correspond -> chosen by residual after rigid registration, with a rotation penalty
  decompose  -> rotation and scale interpolated as themselves, not as point paths
  retime     -> time allocated by geometric change, with dwell on structural events
  emit       -> linear keyframes at a fixed substep, visibility as hold keys

Usage:

    python3 scripts/vector_morph.py ./frames --out icon.json
    python3 scripts/vector_morph.py ./frames --out icon.json --fps 60 --duration 2.4 \\
        --hold 0.4 --drop-overshoot --classes-by stroke-width
"""
import argparse
import glob
import itertools
import json
import math
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import svg_frames  # noqa: E402


# ----------------------------------------------------------------- loading

def numeric_sort(paths):
    def key(p):
        nums = re.findall(r"\d+", os.path.basename(p))
        return (int(nums[-1]) if nums else 0, p)
    return sorted(paths, key=key)


def load_frames(folder, class_mode="stroke-width"):
    files = numeric_sort(glob.glob(os.path.join(folder, "*.svg")))
    # Keep only files that carry a frame number. A stray variant dropped into the
    # same folder is not a key, and treating it as one corrupts every chain.
    numbered = [f for f in files if re.search(r"\d", os.path.basename(f))]
    skipped = [f for f in files if f not in numbered]
    if skipped:
        print("NOTE ignoring {0} file(s) with no frame number: {1}".format(
            len(skipped), ", ".join(os.path.basename(f) for f in skipped)))
    files = numbered
    if len(files) < 2:
        raise SystemExit("need at least two numbered SVG frames in {0}".format(folder))
    boxes = set()
    for path in files:
        head = open(path, "r", encoding="utf-8", errors="replace").read(4000)
        m = re.search(r'viewBox\s*=\s*["\']([-\d.eE\s,]+)["\']', head)
        if m:
            boxes.add(" ".join(m.group(1).split()))
    if len(boxes) > 1:
        print("WARNING frames do not share a canvas: {0}".format(sorted(boxes)))
        print("        A differing canvas means a different crop, so coordinates need")
        print("        mapping before anything downstream is true.")

    frames = []
    for path in files:
        els = svg_frames.parse_frame(path)
        for i, e in enumerate(els):
            e["z"] = i
            if class_mode == "stroke-width":
                e["cls"] = "w{0:g}".format(round(e["sw"], 2))
            else:
                e["cls"] = "all"
        frames.append(els)
    return files, frames


def detect_duplicate_tail(frames):
    """Return indices of frames identical to an earlier frame, by element signature."""
    def sig(f):
        return tuple(sorted((round(e["area"], 1), round(e["centroid"][0], 1),
                             round(e["centroid"][1], 1)) for e in f))
    seen = {}
    dupes = []
    for i, f in enumerate(frames):
        s = sig(f)
        if s in seen:
            dupes.append((i, seen[s]))
        else:
            seen[s] = i
    return dupes


# ----------------------------------------------------------------- tracking

def cost(a, b):
    dx = a["centroid"][0] - b["centroid"][0]
    dy = a["centroid"][1] - b["centroid"][1]
    d = math.hypot(dx, dy)
    ar = abs(math.log((abs(a["area"]) + 1) / (abs(b["area"]) + 1)))
    return d + 25.0 * ar


def assign(src, dst):
    """Minimum-cost one-to-one assignment. Exhaustive, which is exact at logo scale.

    Greedy assignment over globally sorted costs is the tempting shortcut and it
    produces globally wrong pairings, visible as one element flying across the
    frame while its true partner does not move.
    """
    ns, nd = len(src), len(dst)
    if ns == 0 or nd == 0:
        return []
    C = [[cost(a, b) for b in dst] for a in src]
    best = None
    if ns <= nd:
        for perm in itertools.permutations(range(nd), ns):
            tot = sum(C[i][perm[i]] for i in range(ns))
            if best is None or tot < best[0]:
                best = (tot, [(i, perm[i]) for i in range(ns)])
    else:
        for perm in itertools.permutations(range(ns), nd):
            tot = sum(C[perm[j]][j] for j in range(nd))
            if best is None or tot < best[0]:
                best = (tot, [(perm[j], j) for j in range(nd)])
    return best[1]


def match_frames(frames):
    nf = len(frames)
    for f in frames:
        for e in f:
            e["succ"] = e["pred"] = e["split_from"] = e["merge_into"] = None
    classes = sorted({e["cls"] for f in frames for e in f})
    for t in range(nf - 1):
        for cls in classes:
            src = [e for e in frames[t] if e["cls"] == cls]
            dst = [e for e in frames[t + 1] if e["cls"] == cls]
            pairs = assign(src, dst)
            used_s = {i for i, _ in pairs}
            used_d = {j for _, j in pairs}
            for ia, ib in pairs:
                src[ia]["succ"] = dst[ib]
                dst[ib]["pred"] = src[ia]
            for ib, b in enumerate(dst):
                if ib not in used_d and src:
                    parent = min(src, key=lambda a: cost(a, b))
                    b["pred"] = parent
                    b["split_from"] = parent
            for ia, a in enumerate(src):
                if ia not in used_s and dst:
                    heir = min(dst, key=lambda bb: cost(a, bb))
                    a["succ"] = heir
                    a["merge_into"] = heir
    return frames


def build_strands(frames):
    nf = len(frames)
    strands = []
    for e in frames[-1]:
        chain = [None] * nf
        chain[nf - 1] = e
        cur = e
        for t in range(nf - 2, -1, -1):
            cur = cur["pred"]
            chain[t] = cur
        strands.append({"chain": chain, "cls": e["cls"], "die_at": None})
    for t in range(nf - 1):
        for e in frames[t]:
            if e["merge_into"] is not None:
                chain = [None] * nf
                chain[t] = e
                cur = e
                for tt in range(t - 1, -1, -1):
                    cur = cur["pred"]
                    chain[tt] = cur
                cur = e
                for tt in range(t + 1, nf):
                    cur = cur["succ"] if cur["succ"] is not None else cur
                    chain[tt] = cur
                strands.append({"chain": chain, "cls": e["cls"], "die_at": t + 1})
    strands = [s for s in strands if all(e is not None for e in s["chain"])]
    if not strands:
        raise SystemExit(
            "no strand survived tracking. Every strand had a gap, which means the "
            "frames do not describe one continuous piece of artwork. Check that the "
            "folder holds one frame set with a shared canvas, and that the ordering "
            "is numeric rather than lexical.")
    for i, s in enumerate(strands):
        s["idx"] = i
    for f in frames:
        for e in f:
            e["owner"] = None
    for s in strands:
        span_end = nf - 1 if s["die_at"] is None else s["die_at"] - 1
        s["birth"] = 0
        s["parent"] = None
        for t in range(span_end, -1, -1):
            e = s["chain"][t]
            if e is None:
                s["birth"] = t + 1
                break
            if e["owner"] is None:
                e["owner"] = s["idx"]
            else:
                s["birth"] = t
                s["parent"] = e["owner"]
                break
    for s in strands:
        s["vis_from"] = s["birth"]
        s["vis_to"] = nf - 1 if s["die_at"] is None else s["die_at"]
        s["heir"] = None
        if s["die_at"] is not None:
            e = s["chain"][min(s["die_at"], nf - 1)]
            if e is not None and e["owner"] is not None and e["owner"] != s["idx"]:
                s["heir"] = e["owner"]
    unowned = sum(1 for f in frames for e in f if e["owner"] is None)
    if unowned:
        print("WARNING {0} elements owned by no strand. These will pop.".format(unowned))
    return strands


# --------------------------------------------------- resample and correspond

def resample(pts_closed, n, corner_deg=30.0):
    """Even arc-length resample with sharp corners snapped onto samples."""
    pts = list(pts_closed)
    if pts[0] == pts[-1]:
        pts = pts[:-1]
    m = len(pts)
    seg = [math.dist(pts[i], pts[(i + 1) % m]) for i in range(m)]
    cum = [0.0]
    for d in seg:
        cum.append(cum[-1] + d)
    total = cum[-1]
    if total <= 0:
        return [pts[0]] * n, [False] * n

    targets = [total * i / n for i in range(n)]
    sharp_at = {}
    thresh = math.radians(corner_deg)
    for i in range(m):
        a, b, c = pts[(i - 1) % m], pts[i], pts[(i + 1) % m]
        v1 = (b[0] - a[0], b[1] - a[1])
        v2 = (c[0] - b[0], c[1] - b[1])
        if math.hypot(*v1) < 1e-9 or math.hypot(*v2) < 1e-9:
            continue
        ang = abs(math.atan2(v1[0] * v2[1] - v1[1] * v2[0], v1[0] * v2[0] + v1[1] * v2[1]))
        if ang > thresh:
            s = cum[i]
            j = min(range(n), key=lambda k: abs(targets[k] - s))
            if j not in sharp_at or abs(targets[j] - s) < abs(targets[j] - sharp_at[j]):
                sharp_at[j] = s
    for j, s in sharp_at.items():
        targets[j] = s
    # Re-sort after snapping. A snap can move a target behind its predecessor and
    # a forward-only walk then emits a vertex far from where it belongs: a spike.
    order = sorted(range(n), key=lambda k: targets[k])
    targets = [targets[k] for k in order]
    sharp = [order[k] in sharp_at for k in range(n)]

    out = []
    idx = 0
    for s in targets:
        while idx < m - 1 and cum[idx + 1] < s:
            idx += 1
        d = seg[idx]
        u = 0.0 if d <= 0 else (s - cum[idx]) / d
        a, b = pts[idx], pts[(idx + 1) % m]
        out.append((a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u))
    return out, sharp


def signed_area(pts):
    s = 0.0
    for i in range(len(pts)):
        x0, y0 = pts[i]
        x1, y1 = pts[(i + 1) % len(pts)]
        s += x0 * y1 - x1 * y0
    return s / 2.0


def register(P0, P1):
    """Optimal rotation and scale mapping centred P1 onto centred P0."""
    a = b = d = 0.0
    for (x0, y0), (x1, y1) in zip(P0, P1):
        a += x0 * x1 + y0 * y1
        b += x0 * y1 - y0 * x1
        d += x0 * x0 + y0 * y0
    return a, b, d


def align(prev, pts, sharp, rot_penalty=0.08):
    """Cyclic offset and winding chosen by residual after rigid registration.

    Choosing by raw squared distance is the classic mistake: for a rotating shape
    the cheapest raw match is the one that does not rotate, so every point travels
    through the centre and the shape collapses and re-expands.
    """
    n = len(pts)
    pcx = sum(p[0] for p in prev) / n
    pcy = sum(p[1] for p in prev) / n
    P0 = [(p[0] - pcx, p[1] - pcy) for p in prev]
    D0 = sum(x * x + y * y for x, y in P0)
    cands = []
    for rev in (False, True):
        pp = pts[::-1] if rev else pts
        ccx = sum(p[0] for p in pp) / n
        ccy = sum(p[1] for p in pp) / n
        P1 = [(p[0] - ccx, p[1] - ccy) for p in pp]
        D1 = sum(x * x + y * y for x, y in P1)
        for off in range(n):
            a = b = 0.0
            for i in range(n):
                x0, y0 = P0[i]
                x1, y1 = P1[(i + off) % n]
                a += x0 * x1 + y0 * y1
                b += x0 * y1 - y0 * x1
            resid = D1 - (a * a + b * b) / D0 if D0 > 1e-9 else 0.0
            dth = math.atan2(b, a)
            cands.append((resid + rot_penalty * D1 * (1 - math.cos(dth)), abs(dth), off, rev))
    _, _, off, rev = min(cands, key=lambda c: (c[0], c[1]))
    pp = pts[::-1] if rev else pts
    ss = sharp[::-1] if rev else sharp
    return ([pp[(i + off) % n] for i in range(n)],
            [ss[(i + off) % n] for i in range(n)])


# ------------------------------------------------------- rigid decomposition

def rigid_decompose(s, nf):
    n = s["N"]
    cs, ths, scs, res, gres = [], [], [], [], []
    gang, glen = [], []
    th_acc, sc_acc, prev = 0.0, 1.0, None
    for k in range(nf):
        pts = s["keys"][k]
        cx = sum(p[0] for p in pts) / n
        cy = sum(p[1] for p in pts) / n
        P = [(p[0] - cx, p[1] - cy) for p in pts]
        if prev is not None:
            a, b, d = register(prev, P)
            th_acc += math.atan2(b, a)
            if d > 1e-9:
                sc_acc *= math.hypot(a, b) / d
        cs.append((cx, cy))
        ths.append(th_acc)
        scs.append(sc_acc)
        ct, st = math.cos(-th_acc), math.sin(-th_acc)
        inv = 1.0 / sc_acc if sc_acc else 1.0
        res.append([((x * ct - y * st) * inv, (x * st + y * ct) * inv) for x, y in P])
        # Paint is decomposed like shape. Interpolating the two gradient endpoints
        # independently lets them cross when one moves much further than the other,
        # which reverses the colour ramp in a single frame. Midpoint, angle and
        # length cannot degenerate: the angle unwraps and the length stays positive.
        (sx, sy), (ex, ey) = s["gs"][k], s["ge"][k]
        mx, my = (sx + ex) / 2.0, (sy + ey) / 2.0
        gm = (((mx - cx) * ct - (my - cy) * st) * inv, ((mx - cx) * st + (my - cy) * ct) * inv)
        ang = math.atan2(ey - sy, ex - sx) - th_acc
        if gang:
            while ang - gang[-1] > math.pi:
                ang -= 2 * math.pi
            while ang - gang[-1] < -math.pi:
                ang += 2 * math.pi
        gang.append(ang)
        glen.append(math.hypot(ex - sx, ey - sy) * inv)
        gres.append(gm)
        prev = P
    s["rig"] = {"c": cs, "th": ths, "sc": scs, "res": res,
                "gmid": gres, "gang": gang, "glen": glen}


def spline(vals, u):
    """Uniform Catmull-Rom through vals at parameter u."""
    n = len(vals)
    if n == 1:
        return vals[0]
    u = max(0.0, min(n - 1 - 1e-9, u))
    i = int(u)
    t = u - i
    p0 = vals[max(0, i - 1)]
    p1 = vals[i]
    p2 = vals[min(n - 1, i + 1)]
    p3 = vals[min(n - 1, i + 2)]
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                  + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t)


def rigid_eval(s, u, nf):
    r = s["rig"]
    n = s["N"]
    cx = spline([c[0] for c in r["c"]], u)
    cy = spline([c[1] for c in r["c"]], u)
    th = spline(r["th"], u)
    sc = spline(r["sc"], u)
    ct, st = math.cos(th), math.sin(th)
    pts = []
    for i in range(n):
        rx = spline([r["res"][k][i][0] for k in range(nf)], u)
        ry = spline([r["res"][k][i][1] for k in range(nf)], u)
        pts.append(((rx * ct - ry * st) * sc + cx, (rx * st + ry * ct) * sc + cy))
    mx = spline([r["gmid"][k][0] for k in range(nf)], u)
    my = spline([r["gmid"][k][1] for k in range(nf)], u)
    gx = (mx * ct - my * st) * sc + cx
    gy = (mx * st + my * ct) * sc + cy
    ga = spline(r["gang"], u) + th
    gl = max(1e-3, spline(r["glen"], u)) * sc
    dx, dy = math.cos(ga) * gl / 2.0, math.sin(ga) * gl / 2.0
    return pts, [(gx - dx, gy - dy), (gx + dx, gy + dy)]


# ----------------------------------------------------------------- retiming

def smootherstep(x):
    return x * x * x * (x * (x * 6 - 15) + 10)


def build_profile(strands, nf, dwell=0.35):
    """Time allocated by geometric change, with dwell on intervals holding events.

    Even allocation across supplied keys is the single largest cause of jerky
    output, because supplied keys are never evenly spaced in geometry.
    """
    D = [0.0] * (nf - 1)
    events = set()
    for s in strands:
        if s["vis_from"] > 0:
            events.add(s["vis_from"])
        if s["die_at"] is not None:
            events.add(min(s["vis_to"], nf - 1))
    for s in strands:
        w = s["N"]
        for k in range(nf - 1):
            if k < s["vis_from"] or k + 1 > s["vis_to"]:
                continue
            d = sum(math.dist(s["keys"][k + 1][i], s["keys"][k][i]) for i in range(s["N"])) / s["N"]
            D[k] += w * d
    mean = sum(D) / max(1, len(D))
    for k in range(nf - 1):
        if k in events or (k + 1) in events:
            D[k] += dwell * mean
        D[k] = max(D[k], 0.05 * mean)
    cum = [0.0]
    for d in D:
        cum.append(cum[-1] + d)
    return cum


def u_of_frame(fr, total, cum, nf):
    x = min(1.0, max(0.0, fr / total))
    s = smootherstep(x) * cum[-1]
    k = 0
    while k < nf - 2 and s > cum[k + 1]:
        k += 1
    span = cum[k + 1] - cum[k]
    return k + (s - cum[k]) / (span if span else 1.0)


# ----------------------------------------------------------------- emission

def rnd(v):
    return round(v, 2)


def grad_stops(stops):
    flat = []
    for off, col, _op in stops:
        col = (col or "#000000").lstrip("#")
        if len(col) == 3:
            col = "".join(c * 2 for c in col)
        flat += [round(off, 4), round(int(col[0:2], 16) / 255.0, 3),
                 round(int(col[2:4], 16) / 255.0, 3), round(int(col[4:6], 16) / 255.0, 3)]
    return {"p": len(stops), "k": {"a": 0, "k": flat}}


def path_keyframe(P, sharp):
    n = len(P)
    v, ii, oo = [], [], []
    for i in range(n):
        p = P[i]
        prev = P[(i - 1) % n]
        nxt = P[(i + 1) % n]
        if sharp[i]:
            ii.append([0.0, 0.0])
            oo.append([0.0, 0.0])
        else:
            tx = (nxt[0] - prev[0]) / 6.0
            ty = (nxt[1] - prev[1]) / 6.0
            ii.append([rnd(-tx), rnd(-ty)])
            oo.append([rnd(tx), rnd(ty)])
        v.append([rnd(p[0]), rnd(p[1])])
    return {"i": ii, "o": oo, "v": v, "c": True}


LIN = {"i": {"x": [0.5], "y": [0.5]}, "o": {"x": [0.5], "y": [0.5]}}


def hull_dist(A, B):
    """Cheap shape distance: centroid separation plus radius difference."""
    ax = sum(p[0] for p in A) / len(A)
    ay = sum(p[1] for p in A) / len(A)
    bx = sum(p[0] for p in B) / len(B)
    by = sum(p[1] for p in B) / len(B)
    ra = sum(math.dist(p, (ax, ay)) for p in A) / len(A)
    rb = sum(math.dist(p, (bx, by)) for p in B) / len(B)
    return math.hypot(ax - bx, ay - by) + abs(ra - rb)


def snap_switch(s, fr, turning_on, strands, motion, cum, nf, total, window=10):
    """Move a visibility switch to the nearby frame where this strand best coincides
    with the element it peels from or fuses into.

    Switching where the shapes match is invisible. Switching where they do not is a
    pop, and a cross-fade is not the fix, because fading implies two objects while
    switching implies one.
    """
    partner_idx = s["parent"] if turning_on else s["heir"]
    if partner_idx is None:
        return fr
    partner = next((o for o in strands if o["idx"] == partner_idx), None)
    if partner is None:
        return fr
    best_fr, best_d = fr, None
    for cand in range(max(0, fr - window), min(total, fr + window) + 1):
        u = u_of_frame(cand, motion, cum, nf)
        P, _ = rigid_eval(s, max(s["vis_from"], min(s["vis_to"], u)), nf)
        Q, _ = rigid_eval(partner, max(partner["vis_from"], min(partner["vis_to"], u)), nf)
        dd = hull_dist(P, Q)
        if best_d is None or dd < best_d:
            best_d, best_fr = dd, cand
    return best_fr


def build(folder, fps, duration, hold, substep, drop_overshoot, class_mode, corner):
    files, frames = load_frames(folder, class_mode)
    nf = len(frames)

    dupes = detect_duplicate_tail(frames)
    if dupes:
        print("NOTE duplicate frames: " + ", ".join("{0} equals {1}".format(a, b) for a, b in dupes))
        print("     Identical first and last frames usually mean the set is a loop.")
    if drop_overshoot and nf >= 3:
        for a, b in dupes:
            if a == nf - 1 and b == nf - 3:
                print("NOTE dropping frame {0}: a designed overshoot between two identical poses.".format(nf - 2))
                print("     Reintroduce it as a damped spring on the settle, see motion-physics.")
                frames = frames[:nf - 2]
                nf = len(frames)
                break

    match_frames(frames)
    strands = build_strands(frames)

    for s in strands:
        peri = 0.0
        for t in range(nf):
            pts = s["chain"][t]["pts"]
            peri = max(peri, sum(math.dist(pts[i], pts[(i + 1) % len(pts)]) for i in range(len(pts))))
        n = max(32, min(88, int(peri / 8)))
        n += n % 2
        s["N"] = n
        keys, sharps, prev = [], [], None
        for t in range(nf):
            pts, sharp = resample(s["chain"][t]["pts"], n, corner)
            if signed_area(pts) < 0:
                pts = pts[::-1]
                sharp = sharp[::-1]
            if prev is not None:
                pts, sharp = align(prev, pts, sharp)
            keys.append(pts)
            sharps.append(sharp)
            prev = pts
        s["keys"] = keys
        s["sharps"] = sharps
        s["gs"] = [s["chain"][t]["grad"]["s"] for t in range(nf)]
        s["ge"] = [s["chain"][t]["grad"]["e"] for t in range(nf)]
        rigid_decompose(s, nf)

    cum = build_profile(strands, nf)
    motion = int(round(duration * fps))
    total = motion + int(round(hold * fps))

    box = None
    text = open(files[0], "r", encoding="utf-8", errors="replace").read()
    m = re.search(r'viewBox\s*=\s*["\']([-\d.eE\s,]+)["\']', text)
    if m:
        nums = [float(x) for x in re.split(r"[\s,]+", m.group(1).strip()) if x]
        if len(nums) == 4:
            box = nums
    box = box or [0, 0, 512, 512]
    side = int(math.ceil(max(box[2], box[3])))

    groups = []
    for s in sorted(strands, key=lambda s: -s["chain"][nf - 1]["z"]):
        vf, vt = s["vis_from"], s["vis_to"]
        bake = sorted({f for f in range(0, motion + 1, substep)} | {motion})
        pk, gsk, gek = [], [], []
        sharp = s["sharps"][nf - 1]
        for fr in bake:
            u = max(vf, min(vt, u_of_frame(fr, motion, cum, nf)))
            P, g = rigid_eval(s, u, nf)
            k = {"t": fr, "s": [path_keyframe(P, sharp)]}
            k.update(LIN)
            pk.append(k)
            a = {"t": fr, "s": [rnd(g[0][0]), rnd(g[0][1])]}
            a.update(LIN)
            b = {"t": fr, "s": [rnd(g[1][0]), rnd(g[1][1])]}
            b.update(LIN)
            gsk.append(a)
            gek.append(b)
        for arr in (pk, gsk, gek):
            arr[-1] = {"t": arr[-1]["t"], "s": arr[-1]["s"]}

        vis = [vf - 1e-7 <= u_of_frame(fr, motion, cum, nf) <= vt + 1e-7 for fr in range(total + 1)]
        switches = [fr for fr in range(1, total + 1) if vis[fr] != vis[fr - 1]]
        # A visibility switch is only invisible where the strand coincides with the
        # element it is peeling from or fusing into. Snap each switch to the nearest
        # frame of best coincidence, or the seam pops. See failure-modes.md.
        snapped = []
        for fr in switches:
            snapped.append((snap_switch(s, fr, vis[fr], strands, motion, cum, nf, total), vis[fr]))
        ok = [{"t": 0, "s": [100 if vis[0] else 0], "h": 1}]
        for fr, on in sorted(set(snapped)):
            ok.append({"t": fr, "s": [100 if on else 0], "h": 1})
        opacity = {"a": 1, "k": ok} if len(ok) > 1 else {"a": 0, "k": 100 if vis[0] else 0}

        last = s["chain"][nf - 1]
        groups.append({"ty": "gr", "nm": "strand_{0}_{1}".format(s["idx"], s["cls"]), "it": [
            {"ty": "sh", "ks": {"a": 1, "k": pk}},
            {"ty": "gs", "o": {"a": 0, "k": 100}, "w": {"a": 0, "k": last["sw"]},
             "g": grad_stops(last["grad"]["stops"]),
             "s": {"a": 1, "k": gsk}, "e": {"a": 1, "k": gek},
             "t": 1, "lc": 2, "lj": 1, "ml": 10},
            {"ty": "tr", "p": {"a": 0, "k": [0, 0]}, "a": {"a": 0, "k": [0, 0]},
             "s": {"a": 0, "k": [100, 100]}, "r": {"a": 0, "k": 0},
             "o": opacity, "sk": {"a": 0, "k": 0}, "sa": {"a": 0, "k": 0}},
        ]})

    layer = {"ddd": 0, "ind": 1, "ty": 4, "nm": "icon", "sr": 1,
             "ks": {"o": {"a": 0, "k": 100}, "r": {"a": 0, "k": 0},
                    "p": {"a": 0, "k": [side / 2.0, side / 2.0, 0]},
                    "a": {"a": 0, "k": [box[0] + box[2] / 2.0, box[1] + box[3] / 2.0, 0]},
                    "s": {"a": 0, "k": [100, 100, 100]}},
             "ao": 0, "shapes": groups, "ip": 0, "op": total + 1, "st": 0, "bm": 0}

    doc = {"v": "5.9.6", "fr": fps, "ip": 0, "op": total, "w": side, "h": side,
           "nm": os.path.basename(folder.rstrip("/")) or "morph",
           "ddd": 0, "assets": [], "layers": [layer]}
    return doc, strands, nf, motion, total


def main():
    ap = argparse.ArgumentParser(description="Build a continuous vector morph from SVG frames.")
    ap.add_argument("folder", help="folder of numbered SVG frames")
    ap.add_argument("--out", default="morph.json")
    ap.add_argument("--fps", type=int, default=60)
    ap.add_argument("--duration", type=float, default=2.4, help="motion seconds")
    ap.add_argument("--hold", type=float, default=0.4, help="held final pose seconds")
    ap.add_argument("--substep", type=int, default=2, help="bake a key every n frames")
    ap.add_argument("--corner", type=float, default=30.0, help="corner threshold degrees")
    ap.add_argument("--classes-by", default="stroke-width", choices=["stroke-width", "none"])
    ap.add_argument("--drop-overshoot", action="store_true",
                    help="drop a designed overshoot cel between two identical poses")
    args = ap.parse_args()

    doc, strands, nf, motion, total = build(
        args.folder, args.fps, args.duration, args.hold,
        args.substep, args.drop_overshoot, args.classes_by, args.corner)

    text = json.dumps(doc, separators=(",", ":"))
    with open(args.out, "w") as fh:
        fh.write(text)

    print("wrote {0}  {1} KB".format(args.out, len(text) // 1024))
    print("  keys {0}, strands {1}, motion {2} frames, total {3} frames, {4:.3f} s at {5} fps".format(
        nf, len(strands), motion, total, total / float(args.fps), args.fps))
    events = sorted({s["vis_from"] for s in strands if s["vis_from"] > 0} |
                    {s["vis_to"] for s in strands if s["die_at"] is not None})
    if events:
        print("  structural events at keys: " + ", ".join(str(e) for e in events))
        print("  those are the moments motion-physics should place goo and dwell on.")
    print("\nNEXT: render and gate it. An unrendered morph is a draft.")
    print("  python3 scripts/render_frames.py {0} --out ./pv".format(args.out))
    print("  python3 scripts/qa_motion.py ./pv --expect-frames {0} --fps {1}".format(total, args.fps))
    return 0


if __name__ == "__main__":
    sys.exit(main())
