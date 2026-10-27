import json, os, subprocess, glob
import numpy as np
import fpconfig
vers = json.loads(open(f'{fpconfig.FILM}/data/versions.js').read().split('=', 1)[1].rstrip(';\n'))
lab = {'master': '2m19', 'c67': '67s', 'c26': '26s'}
def pcm(f):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', '4000', '-f', 'f32le', '-'], capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32)
def env(a):
    n = len(a) // 200
    return np.sqrt((a[:n * 200].reshape(n, 200) ** 2).mean(1))   # 50 ms windows
for k, v in vers.items():
    f = f"{fpconfig.DELIVER}/films/formvis-promo_{lab[v['cut']]}_{v['track']}_1080p_v2.mp4"
    if not os.path.exists(f):
        print(f'{k:28s} not yet'); continue
    pr = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-count_frames', '-show_entries', 'stream=codec_type,nb_read_frames,duration,width,height', '-of', 'json', f], capture_output=True, text=True).stdout)
    vs = [s for s in pr['streams'] if s['codec_type'] == 'video'][0]; au = [s for s in pr['streams'] if s['codec_type'] == 'audio'][0]
    a, b = env(pcm(f)), env(pcm(f'{fpconfig.AUDIO}/beds/{k}.wav'))
    n = min(len(a), len(b)); a, b = a[:n] - a[:n].mean(), b[:n] - b[:n].mean()
    lags = range(-10, 11)
    cc = [np.dot(a[max(0, l):n + min(0, l)], b[max(0, -l):n - max(0, l)]) for l in lags]
    lag = list(lags)[int(np.argmax(cc))] * 50
    size = os.path.getsize(f) / 1e6
    ok = int(vs['nb_read_frames']) == v['frames'] and abs(float(au['duration']) - v['frames'] / 30) < .05 and size < 30 and lag == 0
    print(f"{k:28s} {vs['width']}x{vs['height']} frames {vs['nb_read_frames']}/{v['frames']} audio {float(au['duration']):.2f}s "
          f"size {size:.1f} MB  music offset {lag} ms  {'OK' if ok else 'CHECK'}")
