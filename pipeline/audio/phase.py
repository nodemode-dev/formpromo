import sys, os, numpy as np, librosa
for path in sys.argv[1:]:
    name=os.path.splitext(os.path.basename(path))[0]
    y,sr=librosa.load(path,sr=22050,mono=True); hop=64; fps=sr/hop
    on=librosa.onset.onset_strength(y=y,sr=sr,hop_length=hop,aggregate=np.median, lag=2)
    dur=len(y)/sr
    def phase_track(bpm, win=10.0):
        T=60/bpm; out=[]
        for s in np.arange(0,dur-win,win):
            phs=np.arange(0,T,0.002); best=(-1,0)
            for ph in phs:
                ts=np.arange(s+((ph-s)%T),s+win,T); idx=(ts*fps).astype(int); idx=idx[idx<len(on)]
                v=on[idx].mean() if len(idx) else 0
                if v>best[0]: best=(v,ph)
            out.append((round(s),round(best[1]*1000), round(best[0],2)))
        return out
    for bpm in ([120.0,119.5,118.0,117.5] if 'graph' in name or 'open' in name else [124.0,123.5,123.0,123.65]):
        pt=phase_track(bpm); ph=[p[1] for p in pt]
        # circular spread
        T=60/bpm*1000; ang=np.array(ph)/T*2*np.pi; R=abs(np.mean(np.exp(1j*ang)))
        print(f"{name} @ {bpm}: R={R:.3f} phases(ms)={ph}")
