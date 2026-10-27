#!/usr/bin/env python3
"""4K master: a rendered 3840x2160 frame folder plus its music bed, x264 at high quality, then probed."""
import json, os, subprocess, sys
import fpconfig
V = sys.argv[1]
ROOT = os.path.dirname(os.path.abspath(__file__))
FR = f'{ROOT}/out4k/{V}/frames'
vers = json.loads(open(f'{ROOT}/data/versions.js').read().split('=', 1)[1].rstrip(';\n'))
v = vers[V]; N = v['frames']; dur = N / 30
cut = {'master': '2m19', 'c67': '67s', 'c26': '26s'}[v['cut']]
os.makedirs(f'{fpconfig.DELIVER}/films/4k', exist_ok=True)
out = f'{fpconfig.DELIVER}/films/4k/formvis-promo_{cut}_{v["track"]}_4k_v2.mp4'
have = len([f for f in os.listdir(FR) if f.endswith('.jpg')])
assert have == N, f'{have} frames rendered, {N} expected'
r = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '30', '-i', f'{FR}/f%05d.jpg',
                    '-i', f'{fpconfig.AUDIO}/beds/{V}.wav', '-map', '0:v', '-map', '1:a',
                    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-tune', 'film', '-pix_fmt', 'yuv420p',
                    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
                    '-c:a', 'aac', '-b:a', '256k', '-frames:v', str(N), '-movflags', '+faststart', out],
                   capture_output=True, text=True)
if r.returncode:
    print(r.stderr[-3000:]); sys.exit(1)
pr = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-count_frames', '-show_entries',
    'stream=codec_type,nb_read_frames,duration,width,height:format=size', '-of', 'json', out], capture_output=True, text=True).stdout)
vs = [s for s in pr['streams'] if s['codec_type'] == 'video'][0]; au = [s for s in pr['streams'] if s['codec_type'] == 'audio'][0]
ok = int(vs['nb_read_frames']) == N and abs(float(au['duration']) - dur) < .05 and vs['width'] == 3840
print(f"{os.path.basename(out)} {vs['width']}x{vs['height']} {int(pr['format']['size']) / 1e6:.1f} MB frames {vs['nb_read_frames']}/{N} "
      f"audio {float(au['duration']):.3f}s {'OK' if ok else 'MISMATCH'}")
