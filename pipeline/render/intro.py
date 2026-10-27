#!/usr/bin/env python3
"""The opener's picture. With no argument it draws a labelled placeholder; given the final image it uses that.

    python3 intro.py 1                    # 1080p assets, placeholder
    python3 intro.py 2 /path/final.png    # 4K assets, the real picture

Writes assets[4k]/static/intro.jpg (the plate the opener camera moves over) and opener_window.jpg (the formvis
window the opener lands in, with the plate on its canvas and in its Navigator), and data/intro.js (the camera).
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import fpconfig

ROOT = os.path.dirname(os.path.abspath(__file__))
SCALE = int(sys.argv[1]) if len(sys.argv) > 1 else 1
SRC = sys.argv[2] if len(sys.argv) > 2 else None
A = os.path.join(ROOT, 'assets' if SCALE == 1 else 'assets4k')
os.makedirs(f'{A}/static', exist_ok=True)
FONT = '/usr/share/fonts/opentype/inter/'
MONO = f'{A}/static/JetBrainsMono-Regular.ttf'

# the camera, in fractions of the picture (z = 1 fills the frame's width)
CAM = dict(s01=dict(cx=.5, cy=.45, z0=1.0, z1=1.06), s02=dict(cx=.72, cy=.56, z=1.8))


def placeholder(w, h):
    top, bot = (20, 20, 26), (9, 9, 12)
    grad = Image.linear_gradient('L').resize((w, h))
    im = Image.composite(Image.new('RGB', (w, h), bot), Image.new('RGB', (w, h), top), grad)
    d = ImageDraw.Draw(im, 'RGBA')
    n = 12
    for k in range(1, n):
        x = w * k / n; y = h * k / n
        d.line([(x, 0), (x, h)], fill=(255, 255, 255, 14), width=max(1, w // 2400))
        d.line([(0, y), (w, y)], fill=(255, 255, 255, 14), width=max(1, w // 2400))
    u = w / 3840
    acc = (249, 115, 22, 255)
    ins, L, th = 90 * u, 150 * u, max(2, int(6 * u))
    for (cx, cy, sx, sy) in ((ins, ins, 1, 1), (w - ins, ins, -1, 1), (ins, h - ins, 1, -1), (w - ins, h - ins, -1, -1)):
        d.line([(cx, cy), (cx + sx * L, cy)], fill=acc, width=th)
        d.line([(cx, cy), (cx, cy + sy * L)], fill=acc, width=th)
    big = ImageFont.truetype(FONT + 'Inter-Bold.otf', int(250 * u))
    mid = ImageFont.truetype(FONT + 'Inter-Medium.otf', int(64 * u))
    mono = ImageFont.truetype(MONO, int(40 * u))
    def ctext(y, txt, font, fill):
        bb = d.textbbox((0, 0), txt, font=font)
        d.text(((w - (bb[2] - bb[0])) / 2, y), txt, font=font, fill=fill)
    ctext(h * .36, 'INTRO IMAGE', big, (236, 236, 242, 255))
    ctext(h * .36 + 330 * u, 'Placeholder. The final image drops in here.', mid, (139, 139, 150, 255))
    d.text((ins + 40 * u, ins + 30 * u), 'S01 · S02 · S03 · 3:2 picture, 6720 x 4480 or larger', font=mono, fill=(150, 150, 160, 255))
    # where the S02 pan lands
    s2 = CAM['s02']
    fw, fh = 1 / s2['z'], (1080 / 1280) / s2['z']
    x0, x1 = (s2['cx'] - fw / 2) * w, (s2['cx'] + fw / 2) * w
    y0, y1 = (s2['cy'] - fh / 2) * h, (s2['cy'] + fh / 2) * h
    dash = 40 * u
    for (a, b, horiz, c) in ((x0, x1, True, y0), (x0, x1, True, y1), (y0, y1, False, x0), (y0, y1, False, x1)):
        p = a
        while p < b:
            q = min(b, p + dash)
            d.line([(p, c), (q, c)] if horiz else [(c, p), (c, q)], fill=(249, 115, 22, 170), width=max(2, int(4 * u)))
            p += dash * 1.8
    d.text((x0 + 30 * u, y1 - 80 * u), 'S02: the camera pans to here', font=mono, fill=(249, 140, 60, 230))
    return im


def main():
    W = 3840 * SCALE // 1 if SCALE == 1 else 6720
    H = W * 2 // 3
    if SRC:
        plate = Image.open(SRC).convert('RGB')
        r = plate.width / plate.height
        if abs(r - 1.5) > .01:               # centre-crop to 3:2
            if r > 1.5:
                nw = int(plate.height * 1.5); plate = plate.crop(((plate.width - nw) // 2, 0, (plate.width + nw) // 2, plate.height))
            else:
                nh = int(plate.width / 1.5); plate = plate.crop((0, (plate.height - nh) // 2, plate.width, (plate.height + nh) // 2))
        plate = plate.resize((W, H), Image.LANCZOS)
    else:
        plate = placeholder(W, H)
    plate.save(f'{A}/static/intro.jpg', quality=93)

    # the formvis window the opener lands in: the take's last frame with this picture on its canvas
    shot = json.load(open(f'{fpconfig.REC}/S01-S03_opener/shot.json'))
    win = Image.open(f'{fpconfig.REC}/S01-S03_opener/f/' + shot['frames'][-1]['file']).convert('RGB')
    win = win.resize((1920 * SCALE, 1080 * SCALE), Image.LANCZOS)
    s = SCALE
    doc = (84, 174, 1227, 818)               # measured picture rect on the canvas
    win.paste(plate.resize((doc[2] * s, doc[3] * s), Image.LANCZOS), (doc[0] * s, doc[1] * s))
    nav = (1688, 97, 176, 87)                # Navigator thumbnail: cover-fit
    tw, th = int(nav[2] * s), int(nav[2] / 1.5 * s)
    thumb = plate.resize((tw, th), Image.LANCZOS)
    cy = (th - nav[3] * s) // 2
    win.paste(thumb.crop((0, cy, tw, cy + nav[3] * s)), (nav[0] * s, nav[1] * s))
    d = ImageDraw.Draw(win)
    bg = win.getpixel((66 * s, 98 * s))
    d.rectangle([72 * s, 88 * s, 286 * s, 109 * s], fill=bg)
    d.text((73 * s, 90 * s), 'intro-image.png', font=ImageFont.truetype(FONT + 'Inter-Regular.otf', 13 * s), fill=(214, 214, 220))
    win.save(f'{A}/static/opener_window.jpg', quality=93)
    with open(f'{ROOT}/data/intro.js', 'w') as fh:
        fh.write('window.INTRO=' + json.dumps(dict(cam=CAM, placeholder=not SRC)) + ';\n')
    print('intro', 'placeholder' if not SRC else SRC, plate.size)


if __name__ == '__main__':
    main()
