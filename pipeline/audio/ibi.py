import sys, os, json, numpy as np, librosa
for path in sys.argv[1:]:
    name=os.path.splitext(os.path.basename(path))[0]
    y,sr=librosa.load(path,sr=22050,mono=True); hop=256
    on=librosa.onset.onset_strength(y=y,sr=sr,hop_length=hop,aggregate=np.median)
    t,b=librosa.beat.beat_track(onset_envelope=on,sr=sr,hop_length=hop,units='time',tightness=400)
    b=np.asarray(b); ibi=np.diff(b)
    # robust linear fit beat_index -> time
    k=np.arange(len(b)); A=np.vstack([k,np.ones_like(k)]).T
    m,c=np.linalg.lstsq(A,b,rcond=None)[0]; res=b-(m*k+c)
    print(f"{name}: n={len(b)} fit bpm={60/m:.3f} offset={c:.3f} resid std={res.std()*1000:.1f}ms max={np.abs(res).max()*1000:.0f}ms  ibi pct5/50/95={np.percentile(ibi,5):.4f}/{np.median(ibi):.4f}/{np.percentile(ibi,95):.4f}")
    # residual by 20s windows
    print("   resid by 20s:",[round(float(np.mean(res[(b>=s)&(b<s+20)]))*1000) for s in range(0,int(b[-1]),20)])
    json.dump({"beats":[round(float(x),4) for x in b],"bpm_fit":60/m,"offset":c},open(f"{name}.beats.json","w"))
