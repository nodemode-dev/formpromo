import sys, numpy as np, librosa
path,bpm,ph=sys.argv[1],float(sys.argv[2]),float(sys.argv[3]); T=60/bpm
y,sr=librosa.load(path,sr=22050,mono=True); hop=32; fps=sr/hop
S=np.abs(librosa.stft(y,n_fft=1024,hop_length=hop)); f=librosa.fft_frequencies(sr=sr,n_fft=1024)
low=S[(f>30)&(f<110)].sum(0); on=np.maximum(0,np.diff(np.log1p(low),prepend=0))
for a in range(0,int(len(y)/sr)-10,10):
    seg=on[int(a*fps):int((a+10)*fps)]
    pk=librosa.util.peak_pick(seg,pre_max=30,post_max=30,pre_avg=60,post_avg=60,delta=np.percentile(seg,90)*0.5,wait=int(0.2*fps))
    ts=a+pk/fps; ph_=((ts-ph)%T)/T
    hist=np.histogram(ph_,bins=8,range=(0,1))[0]
    print(a, "kick phase hist (0=on grid, .5=off-beat):", hist.tolist(), "n=",len(ts))
