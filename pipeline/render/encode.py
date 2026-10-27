#!/usr/bin/env python3
"""Mux a rendered frame directory with its music bed into the deliverable (under the 30 MB transfer limit)
and an archive master, then probe both."""
import json, os, subprocess, sys
import fpconfig

V = sys.argv[1]
ROOT = os.path.dirname(os.path.abspath(__file__))
FR = f'{ROOT}/out/{V}/frames'
BED = f'{fpconfig.AUDIO}/beds/{V}.wav'
vers = json.loads(open(f'{ROOT}/data/versions.js').read().split('=', 1)[1].rstrip(';\n'))
v = vers[V]
N = v['frames']
dur = N / 30
cut = {'master': '2m19', 'c67': '67s', 'c26': '26s'}[v['cut']]
os.makedirs(f'{fpconfig.DELIVER}/films', exist_ok=True)
os.makedirs(f'{ROOT}/archive', exist_ok=True)
TAG = os.environ.get('TAG', '_v2')
deliver = f'{fpconfig.DELIVER}/films/formvis-promo_{cut}_{v["track"]}_1080p{TAG}.mp4'
archive = f'{ROOT}/archive/formvis-promo_{cut}_{v["track"]}_1080p_hq{TAG}.mp4'
have = len([f for f in os.listdir(FR) if f.endswith('.jpg')])
assert have == N, f'{have} frames rendered, {N} expected'

inp = ['-framerate', '30', '-i', f'{FR}/f%05d.jpg', '-i', BED]
common = ['-map', '0:v', '-map', '1:a', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709',
          '-color_trc', 'bt709', '-movflags', '+faststart', '-c:a', 'aac', '-b:a', '160k', '-frames:v', str(N)]

def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        print(r.stderr[-3000:]); sys.exit(1)

if not os.path.exists(archive) or '--force' in sys.argv:
    run(['ffmpeg', '-y', '-loglevel', 'error', *inp, '-c:v', 'libx264', '-preset', 'slow', '-crf', '15',
         '-tune', 'film', *common, archive])

import shutil
vbr = None
if os.path.getsize(archive) < 29.0e6:      # the archive quality already fits: deliver it as is
    shutil.copy(archive, deliver)
else:
    limit = 29.2e6 * 8                     # bits, leaves room for the container
    vbr = min(int((limit - 160e3 * dur) / dur * 0.96), 9_000_000)
    pl = f'{ROOT}/out/{V}/x264pass'
    x264 = ['-c:v', 'libx264', '-preset', 'slow', '-b:v', str(vbr), '-maxrate', str(int(vbr * 2.2)), '-bufsize', str(int(vbr * 4)),
            '-x264-params', 'aq-mode=3', '-passlogfile', pl]
    run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '30', '-i', f'{FR}/f%05d.jpg', *x264, '-pass', '1', '-an',
         '-pix_fmt', 'yuv420p', '-frames:v', str(N), '-f', 'mp4', '/dev/null'])
    run(['ffmpeg', '-y', '-loglevel', 'error', *inp, *x264, '-pass', '2', *common, deliver])

for f in (deliver, archive):
    pr = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-count_frames', '-show_entries',
        'stream=codec_type,nb_read_frames,duration:format=duration,size', '-of', 'json', f], capture_output=True, text=True).stdout)
    vs = [s for s in pr['streams'] if s['codec_type'] == 'video'][0]
    au = [s for s in pr['streams'] if s['codec_type'] == 'audio'][0]
    ok = int(vs['nb_read_frames']) == N and abs(float(au['duration']) - dur) < 0.05
    print(f"{os.path.basename(f)}  {int(pr['format']['size']) / 1e6:.1f} MB  frames {vs['nb_read_frames']}/{N}  "
          f"video {float(vs['duration']):.3f}s audio {float(au['duration']):.3f}s  {'OK' if ok else 'MISMATCH'}")
print('delivery = archive copy' if vbr is None else f'video bitrate for delivery: {vbr / 1e6:.2f} Mbps')
