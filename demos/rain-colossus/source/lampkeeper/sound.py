"""Rain, pool drips and one roll of thunder. Everything wraps around, so the track repeats without a click."""
import numpy as np,wave
sr=48000;T=20;n=sr*T;r=np.random.default_rng(12);t=np.arange(n)/sr;fq=np.fft.rfftfreq(n,1/sr)
def noise(lo,hi,tilt=0.):
    # shaped in the frequency domain, which makes it periodic over the whole loop
    a=np.exp(1j*r.uniform(0,2*np.pi,len(fq)))/(1+(lo/np.maximum(fq,1))**4)/(1+(fq/hi)**4)*np.maximum(fq,20)**tilt;x=np.fft.irfft(a,n);return x/x.std()
def add(x,at,s):i=(int(at*sr)+np.arange(len(s)))%n;x[i]+=s
cyc=lambda k,p=0:np.sin(2*np.pi*k*t/T+p);out=[]
drips=[(r.uniform(0,T),r.uniform(650,2300),r.uniform(.010,.045),r.random()) for _ in range(190)]
thA,thB=noise(25,140,-1.),noise(60,900,-.6)
for ch in(0,1):
    x=.020*noise(4500,14000)*(1+.15*cyc(3,ch))+.052*noise(400,2600)*(1+.12*cyc(2,1+ch))+.050*noise(40,230,-.5)*(1+.25*cyc(1,ch*.6))
    for at,f,g,p in drips:
        q=np.arange(int(.11*sr))/sr;add(x,at,np.sin(2*np.pi*np.cumsum(f*1.65**np.minimum(q/.05,1))/sr)*g*np.minimum(q/.004,1)*np.exp(-q*48)*(p if ch else 1-p)*1.7)
    d=t-12.1;e=np.where(d>0,np.minimum(np.maximum(d,0)/.06,1)*np.exp(-np.maximum(d,0)/1.35)*(1+.5*np.sin(d*5.1+ch)*np.exp(-np.maximum(d,0)/2)),0);x+=np.roll(thA,ch*700)*e*.30+np.roll(thB,ch*500)*np.where(d>0,np.minimum(np.maximum(d,0)/.02,1)*np.exp(-np.maximum(d,0)/.32),0)*.11;out.append(x)
o=np.tanh(np.stack(out,1)*1.5)*.8;print('peak',round(float(np.abs(o).max()),2),'jump at the join',round(float(np.abs(o[0]-o[-1]).max()),4),'typical step',round(float(np.abs(np.diff(o[:sr],axis=0)).mean()),4))
with wave.open('out/rain.wav','wb') as f:f.setnchannels(2);f.setsampwidth(2);f.setframerate(sr);f.writeframes((o*32767).astype('<i2').tobytes())
