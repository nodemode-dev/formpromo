import sys, os, json, numpy as np, librosa
G={"graphite-run":(120.0,0.475),"open-horizon":(120.0,0.080),"precision-velocity":(124.0,0.096),"the-snap-point":(124.0,0.104)}
for path in sys.argv[1:]:
    name=os.path.splitext(os.path.basename(path))[0]; bpm,ph=G[name]; T=60/bpm
    y,sr=librosa.load(path,sr=22050,mono=True); hop=64; fps=sr/hop; dur=len(y)/sr
    S=np.abs(librosa.stft(y,n_fft=2048,hop_length=hop)); f=librosa.fft_frequencies(sr=sr,n_fft=2048)
    low=np.log1p(S[(f>35)&(f<120)].sum(0)); lowon=np.maximum(0,np.diff(low,prepend=low[0]))
    beats=np.arange(ph,dur,T); 
    def v(t): i=int(t*fps); return lowon[max(0,i-3):i+4].max() if i<len(lowon) else 0
    kick=np.array([v(b) for b in beats])
    # beat-in-bar profile per mod-4 class, in 3 windows
    for (a,b_) in [(0,50),(50,100),(100,dur)]:
        sel=(beats>=a)&(beats<b_); prof=[round(float(kick[sel][(np.arange(len(beats))[sel]%4)==k].mean()),2) for k in range(4)]
        print(f"{name} {a}-{int(b_)}s kick by beat%4: {prof}")
    # loudness steps per bar (beat%4==3 assumption checked below)
    rms=librosa.feature.rms(y=y,hop_length=hop)[0]; db=librosa.amplitude_to_db(rms+1e-6,ref=rms.max())
    def L(t0,t1): return float(db[int(t0*fps):int(t1*fps)].mean())
    steps=[]
    for i,b in enumerate(beats[8:-8],start=8):
        steps.append((L(b,b+4*T)-L(b-4*T,b),i,round(b,2)))
    steps.sort(reverse=True)
    print("  biggest +1-bar loudness steps (beat idx %4, time):",[(i%4,t,round(d,1)) for d,i,t in steps[:10]])
    steps.sort()
    print("  biggest drops into quiet:",[(i%4,t,round(d,1)) for d,i,t in steps[:8]])
