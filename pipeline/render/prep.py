#!/usr/bin/env python3
"""Footage prep for the formvis films.

For every recorded take: a display-size copy of each frame (the floating window), and a zoom-panel crop of each
frame taken from the 4K original, centred on a smoothed cursor path that settles on the take's result at the end.
Also the static plates: blurred light trails, the agent's exports, the wall stills, the E1 still, fonts, logo.

Writes assets/ and data/takes.js. Scale 1 = 1080p film, scale 2 = 4K film.
"""
import json, math, os, shutil, sys
from multiprocessing import Pool
from PIL import Image, ImageFilter, ImageEnhance

REC = '/home/claude/rec'
SRC = '/home/claude/src/assets/promo-assets_'
ROOT = os.path.dirname(os.path.abspath(__file__))
SCALE = int(sys.argv[1]) if len(sys.argv) > 1 else 1
A = os.path.join(ROOT, 'assets' if SCALE == 1 else 'assets4k')

# panel crop in CSS px of the 1920x1080 capture, and its display size in the film (at scale 1)
CROP_W, CROP_H = 300, 375
PANEL_W, PANEL_H = 470, 588

# where each take's zoom panel settles once the action is done (CSS px), and when (take seconds; None = after last event)
TAKES = {
    'S01-S03_opener': dict(win=1920, panel=False),
    'C1':  dict(result=(1775, 640), settle=None),
    'C2':  dict(result=(720, 560)),
    'C3':  dict(result=(900, 560)),
    'C4':  dict(result=(560, 740)),
    'C5':  dict(result=(810, 480)),
    'C6':  dict(result=(640, 520), settle=9.95),
    'C7':  dict(result=(560, 560)),
    'C8':  dict(result=(700, 520)),
    'C9':  dict(panel=False),
    'C10': dict(panel=False),
    'C11': dict(result=(930, 680)),
    'C12': dict(result=(1775, 600)),
    'C13': dict(panel=False),
    'A3-A6_agent': dict(result=(1780, 980), extra={'d': ((740, 425, 440, 230), (880, 460), range(0, 47))}),
}
WIN_W = 1440  # window frames are shown at most ~1400 px wide


def smooth_path(frames, result, settle):
    """Zero-phase exponential smoothing of the cursor path over source time; ends on the result centre."""
    ts = [f['t'] for f in frames]
    last_x, last_y = 960, 540
    tgt = []
    for f in frames:
        if f.get('x') is not None:
            last_x, last_y = f['x'], f['y']
        tgt.append([last_x, last_y])
    if result:
        for i, t in enumerate(ts):
            if t >= settle:
                tgt[i] = list(result)
    tau = 0.35
    def run(seq, order):
        out = [None] * len(seq)
        prev = None; pt = None
        for i in order:
            if prev is None:
                prev = list(seq[i]); pt = ts[i]
            else:
                dt = abs(ts[i] - pt) or 1 / 30
                k = 1 - math.exp(-dt / tau)
                prev = [prev[0] + k * (seq[i][0] - prev[0]), prev[1] + k * (seq[i][1] - prev[1])]
                pt = ts[i]
            out[i] = prev
        return out
    fw = run(tgt, range(len(tgt)))
    bw = run(fw, range(len(tgt) - 1, -1, -1))
    res = []
    for x, y in bw:
        x = min(max(x, CROP_W / 2), 1920 - CROP_W / 2)
        y = min(max(y, CROP_H / 2), 1080 - CROP_H / 2)
        res.append((round(x, 1), round(y, 1)))
    return res


MENU_Y = 40          # clicks above this are the menu bar


def edit_plan(d):
    """What the edit may do with a take: skip menu navigation (replaced by a dissolve), play typing faster,
    keep app-clock runs at real speed."""
    ev = d['events']
    skips, fast, keep = [], [], []
    clicks = [e for e in ev if e['kind'] == 'click']
    for k, e in enumerate(clicks):
        if e.get('y') is not None and e['y'] < MENU_Y and k + 1 < len(clicks):
            item = clicks[k + 1]
            skips.append([round(max(0, e['t'] - 0.5), 3), round(item['t'] + 0.12, 3)])
    for k, e in enumerate(ev):
        if e['kind'] == 'type':
            nxt = [x['t'] for x in ev[k + 1:] if x['t'] > e['t']]
            fast.append([round(e['t'], 3), round(nxt[0] if nxt else e['t'] + 2, 3)])
        if e['kind'] == 'app_clock':
            keep.append([round(e['t'], 3), round(e['t'] + e['sec'], 3)])
    return dict(skip=skips, fast=fast, keep=keep)


def in_ranges(t, rr):
    return any(a <= t < b for a, b in rr)


def camera_path(frames, events, plan, result, settle):
    """A calm virtual camera for the zoom panel: it rests on each action (click, drag, field being typed in)
    and moves to the next one in an eased half second, then settles on the result."""
    targets = []
    last = None
    for e in events:
        if in_ranges(e['t'], plan['skip']):
            continue
        if e['kind'] == 'click' and e.get('x') is not None:
            if e['y'] < MENU_Y:
                continue
            last = (e['x'], e['y']); targets.append((e['t'], last))
        elif e['kind'] == 'drag':
            f0 = e['frame']; f1 = min(len(frames) - 1, f0 + e.get('frames', 10))
            xs = [frames[i]['x'] for i in range(f0, f1 + 1) if frames[i].get('x') is not None]
            ys = [frames[i]['y'] for i in range(f0, f1 + 1) if frames[i].get('y') is not None]
            if xs:
                last = ((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2); targets.append((e['t'], last))
    if result:
        targets.append((settle, tuple(result)))
    if not targets:
        targets = [(0, (960, 540))]
    ts = [f['t'] for f in frames]
    MOVE, LEAD = 0.5, 0.45
    out = []
    pos = list(targets[0][1]); k = 1; mv = None
    t = 0.0; fi = 0; step = 1 / 120
    end = ts[-1] + 1
    while fi < len(ts):
        while k < len(targets) and t >= targets[k][0] - LEAD:
            mv = (list(pos), targets[k][1], targets[k][0] - LEAD); k += 1
        if mv:
            q = min(1, (t - mv[2]) / MOVE)
            q = 4 * q ** 3 if q < .5 else 1 - (-2 * q + 2) ** 3 / 2
            pos = [mv[0][0] + (mv[1][0] - mv[0][0]) * q, mv[0][1] + (mv[1][1] - mv[0][1]) * q]
            if q >= 1:
                mv = None
        while fi < len(ts) and ts[fi] <= t + 1e-9:
            x = min(max(pos[0], CROP_W / 2), 1920 - CROP_W / 2)
            y = min(max(pos[1], CROP_H / 2), 1080 - CROP_H / 2)
            out.append((round(x, 1), round(y, 1))); fi += 1
        t += step
        if t > end + 5:
            break
    while len(out) < len(ts):
        out.append(out[-1])
    return out


def extra_job(args):
    take, i, fname, key, box, size = args
    out = f'{A}/takes/{take}/{key}/{i:05d}.jpg'
    if os.path.exists(out):
        return
    im = Image.open(f'{REC}/{take}/f/{fname}')
    sx = im.width / 1920
    x, y, w, h = box
    im.crop((round(x * sx), round(y * sx), round((x + w) * sx), round((y + h) * sx))) \
        .resize((size[0] * SCALE, size[1] * SCALE), Image.LANCZOS).save(out, quality=93)


def result_job(args):
    take, fname, center = args
    out = f'{A}/takes/{take}/p/r.jpg'
    im = Image.open(f'{REC}/{take}/f/{fname}')
    sx = im.width / 1920
    cx = min(max(center[0], CROP_W / 2), 1920 - CROP_W / 2); cy = min(max(center[1], CROP_H / 2), 1080 - CROP_H / 2)
    im.crop((round((cx - CROP_W / 2) * sx), round((cy - CROP_H / 2) * sx), round((cx + CROP_W / 2) * sx), round((cy + CROP_H / 2) * sx))) \
        .resize((PANEL_W * SCALE, PANEL_H * SCALE), Image.LANCZOS).save(out, quality=92)


def job(args):
    if args[0] == 'extra':
        return extra_job(args[1:])
    if args[0] == 'result':
        return result_job(args[1:])
    take, i, fname, center, winw, panel = args
    src = f'{REC}/{take}/f/{fname}'
    od = f'{A}/takes/{take}'
    wout = f'{od}/w/{i:05d}.jpg'
    pout = f'{od}/p/{i:05d}.jpg'
    if os.path.exists(wout) and (not panel or os.path.exists(pout)):
        return
    im = Image.open(src)
    im.load()
    w = winw * SCALE
    if not os.path.exists(wout):
        im.resize((w, w * 9 // 16), Image.LANCZOS).save(wout, quality=90)
    if panel:
        sx = im.width / 1920
        cx, cy = center
        box = (round((cx - CROP_W / 2) * sx), round((cy - CROP_H / 2) * sx),
               round((cx + CROP_W / 2) * sx), round((cy + CROP_H / 2) * sx))
        im.crop(box).resize((PANEL_W * SCALE, PANEL_H * SCALE), Image.LANCZOS).save(pout, quality=92)


def main():
    os.makedirs(f'{A}/static', exist_ok=True)
    if '--panels' in sys.argv:
        for take in TAKES:
            pd = f'{A}/takes/{take}/p'
            if os.path.isdir(pd):
                shutil.rmtree(pd)
    data = {}
    jobs = []
    for take, opt in TAKES.items():
        if take == 'S01-S03_opener' and SCALE > 1:
            continue                         # the opener is now the intro picture, not this take
        d = json.load(open(f'{REC}/{take}/shot.json'))
        frames = d['frames']
        panel = opt.get('panel', True)
        os.makedirs(f'{A}/takes/{take}/w', exist_ok=True)
        if panel:
            os.makedirs(f'{A}/takes/{take}/p', exist_ok=True)
        settle = opt.get('settle')
        if settle is None:
            evs = [e['t'] + (e.get('frames', 0) / 30 if e['kind'] == 'drag' else 0)
                   for e in d['events'] if e['kind'] in ('click', 'key', 'drag', 'type')]
            settle = (max(evs) + 0.4) if evs else frames[-1]['t']
        plan = edit_plan(d)
        centers = camera_path(frames, d['events'], plan, opt.get('result'), settle) if panel else [(960, 540)] * len(frames)
        for key, (box, size, rng) in opt.get('extra', {}).items():
            os.makedirs(f'{A}/takes/{take}/{key}', exist_ok=True)
            for i in rng:
                jobs.append(('extra', take, i, frames[i]['file'], key, box, size))
        for i, f in enumerate(frames):
            jobs.append((take, i, f['file'], centers[i], opt.get('win', WIN_W), panel))
        if panel and opt.get('result'):
            jobs.append(('result', take, frames[-1]['file'], opt['result']))
        data[take] = dict(
            t=[round(f['t'], 4) for f in frames],
            dur=[round(f['dur'], 4) for f in frames],
            events=d['events'], panel=panel, winw=opt.get('win', WIN_W), plan=plan, result=bool(opt.get('result')),
            length=d.get('length_s'),
        )
        if take == 'A3-A6_agent':
            data[take]['t0_wall'] = d['session_t0_wall']
    # terminal state stills (already transparent 2x renders); timing comes from shot.json
    for take in ('A5_terminal', 'A2_terminal'):
        d = json.load(open(f'{REC}/{take}/shot.json'))
        data[take] = dict(st=[f['session_t'] for f in d['frames']], n=len(d['frames']), size=d['size'])
        od = f'{A}/takes/{take}'
        os.makedirs(od, exist_ok=True)
        for i, f in enumerate(d['frames']):
            out = f'{od}/{i:05d}.png'
            if not os.path.exists(out):
                im = Image.open(f'{REC}/{take}/f/{f["file"]}')
                if SCALE == 1:
                    im = im.resize((im.width // 2, im.height // 2), Image.LANCZOS)
                im.save(out)
    print(len(jobs), 'frames to prepare', flush=True)
    with Pool(2) as p:
        for k, _ in enumerate(p.imap_unordered(job, jobs, chunksize=8)):
            if k % 400 == 0:
                print(' ', k, flush=True)

    S = f'{A}/static'
    trails = Image.open(f'{SRC}/remove-bkgd_/pexels-markusspiske-1679719.jpg').convert('RGB')
    tw = 1920 * SCALE
    trails = trails.resize((tw, round(trails.height * tw / trails.width)), Image.LANCZOS)
    top = (trails.height - 1080 * SCALE) // 2
    trails = trails.crop((0, top, tw, top + 1080 * SCALE))
    trails.save(f'{S}/trails.jpg', quality=92)
    for name, rad, bri in (('trails_blur', 16, .34), ('trails_soft', 9, .42)):
        im = trails.filter(ImageFilter.GaussianBlur(rad * SCALE))
        ImageEnhance.Brightness(im).enhance(bri).save(f'{S}/{name}.jpg', quality=90)
    for name, w in (('instagram-1x1', 560), ('x-16x9', 780), ('stories-9x16', 330)):
        im = Image.open(f'{REC}/A7_exports/formvis-poster-{name}.png').convert('RGB')
        im.resize((w * SCALE, round(im.height * w * SCALE / im.width)), Image.LANCZOS).save(f'{S}/exp_{name}.jpg', quality=92)
    e1 = Image.open(f'{REC}/E1_still/formvis-window-with-poster_4k.jpg').convert('RGB')
    e1.resize((640 * SCALE, 360 * SCALE), Image.LANCZOS).save(f'{S}/e1.jpg', quality=92)
    walls = sorted(x for x in os.listdir(f'{REC}/C14_wall') if x.endswith('.png'))
    for k, x in enumerate(walls):
        Image.open(f'{REC}/C14_wall/{x}').convert('RGB').resize((560 * SCALE, 315 * SCALE), Image.LANCZOS) \
            .save(f'{S}/wall_{k:02d}.jpg', quality=90)
    data['wall'] = len(walls)
    shutil.copy('/home/claude/patchwork/frontend/public/favicon.svg', f'{S}/logo.svg')
    for f in ('JetBrainsMono-Regular.ttf', 'JetBrainsMono-Bold.ttf'):
        shutil.copy(f'/mnt/skills/examples/canvas-design/canvas-fonts/{f}', f'{S}/{f}')
    for f in ('Inter-Regular.otf', 'Inter-Medium.otf', 'Inter-SemiBold.otf', 'Inter-Bold.otf'):
        shutil.copy(f'/usr/share/fonts/opentype/inter/{f}', f'{S}/{f}')

    # agent session: tool calls for the step chips
    s = json.load(open(f'{REC}/A3-A6_agent/session.json'))
    calls = []
    for e in s:
        if e.get('type') != 'assistant':
            continue
        cont = (e.get('message') or {}).get('content')
        if isinstance(cont, list):
            for c in cont:
                if isinstance(c, dict) and c.get('type') == 'tool_use':
                    calls.append([round(e['_t'], 2), c['name'].replace('mcp__formvis__', '')])
    data['calls'] = calls
    with open(f'{ROOT}/data/takes{"" if SCALE == 1 else "4k"}.js', 'w') as fh:
        fh.write('window.TAKES=' + json.dumps(data) + ';\n')
    print('done')


if __name__ == '__main__':
    os.makedirs(f'{ROOT}/data', exist_ok=True)
    main()
