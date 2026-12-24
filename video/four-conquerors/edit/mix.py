"""voices, music and sound effects into one track"""
import subprocess
import numpy as np
from cues import *
TAG={'local':'_local','none':'_none'}.get(os.environ.get('NARR'),'');SR=48000;N=int(TOTAL*SR);A=B+'audio/'
def rd(f):return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,'f4').reshape(-1,2).copy()
db=lambda x:10**(x/20)
def act(a):
    n=2400;m=a.mean(1);k=len(m)//n;r=np.sqrt((m[:k*n].reshape(k,n)**2).mean(1)+1e-12);g=r[r>r.max()*.12];return 20*np.log10(np.sqrt((g**2).mean()))
voice=np.zeros((N,2),'f4')
for s in plan.P:
    for c,st in SC[s]['clips'].items():
        if os.environ.get('NARR')=='none' and c[0]=='n':continue
        a=rd(A+(f'local/{c}.wav' if c in LOC else f'raw/{c}.mp3'));a=a*db(-19.0-act(a));a=np.tanh(a*1.15)/1.15;i=int((OFF[s]+st)*SR);n=min(len(a),N-i);f=int(.01*SR);a[:f]*=np.linspace(0,1,f)[:,None];a[-f:]*=np.linspace(1,0,f)[:,None];voice[i:i+n]+=a[:n]
# duck envelope from the voice
h=480;k=N//h;e=np.sqrt((voice[:k*h,0].reshape(k,h)**2).mean(1));on=(e>.012).astype('f4');d=np.zeros(k);v=0
for i in range(k):
    tgt=on[i:i+12].max() if i+12<k else on[i];v+=(tgt-v)*(.12 if tgt>v else .012);d[i]=v
duck=np.interp(np.arange(N),np.arange(k)*h,d).astype('f4')[:,None]
music=np.zeros((N,2),'f4')
def lay(name,a,b,fi,fo,off=0,g=0):
    m=rd(A+f'mus/{name}.mp3');x=int(3*SR);L=len(m)-x;n=int((b-a)*SR);o=np.zeros((n+x,2),'f4');p=-int(off*SR)
    r=np.linspace(0,1,x)[:,None]**.5
    while p<n:
        q=m.copy();q[:x]*=r;q[-x:]*=r[::-1];s0=max(0,-p);e0=min(len(q),n+x-p)
        if e0>s0:o[p+s0:p+e0]+=q[s0:e0]
        p+=L
    o=o[:n];fi,fo=max(1,int(fi*SR)),max(1,int(fo*SR));o[:fi]*=np.linspace(0,1,fi)[:,None];o[-fo:]*=np.linspace(1,0,fo)[:,None];i=int(a*SR);music[i:i+n]+=o[:N-i]*db(g)
crash=shot('s13_crash',2.45)
lay('theme',0,OFF['s07']+.4,.2,.6);lay('battle',OFF['s07']+.1,shot('s07_hurt',.8),.2,1.5,g=-4);lay('theme',shot('s07_hurt'),shot('s13_charge',.4),2,1.2,off=20);lay('battle',shot('s13_charge'),crash,.4,.02,g=-3);lay('theme',OFF['s15']+.2,TOTAL-.1,2,3.5,off=48)
music*=db(-8.5)*(1-duck*(1-db(-11)))
fx=np.zeros((N,2),'f4');CA={}
def sfx(name,t,g=0,dur=None,start=0,fi=.02,fo=.25,pan=0):
    if name not in CA:CA[name]=rd(A+f'mus/{name}.mp3')
    m=CA[name];n=int((dur or len(m)/SR-start)*SR);r=np.arange(n)+int(start*SR);a=m[r%len(m)].copy();f=min(n,int(fi*SR)) or 1;a[:f]*=np.linspace(0,1,f)[:,None];f=min(n,int(fo*SR)) or 1;a[-f:]*=np.linspace(1,0,f)[:,None];a*=np.array([1-max(0,pan),1+min(0,pan)]);i=int(t*SR);j=min(N,i+n);fx[i:j]+=a[:j-i]*db(g)
def sh(name,sid,g,fi=.3,fo=.3,d0=0,d1=None):
    x=next(q for q in SC[sid[:3]]['shots'] if q['id']==sid);sfx(name,shot(sid,d0),g,(d1 or x['dur'])-d0,fi=fi,fo=fo)
def boom(t,g=-6,pan=0):sfx('cannon',t,g,pan=pan)
boom(shot('s05_boom',2.9),-3)
for a in(('s03_ride',-6),('s04_lead',-6),('s07_race',-4),('s13_front',-2)):sh('gallop',*a)
sh('gallop','s03_wide',-10,.8,.8,1.2,5.2);sh('gallop','s07_clash',-3,.4,.3,0,2.5);sh('gallop','s13_charge',-4)
sfx('clash',shot('s07_clash',2.42),-2,4.2,fo=1.2)
for t,g in((.75,-5),(1.5,-6),(2.25,-7),(3.45,-4)):boom(shot('s07_guns',t),g)
boom(shot('s07_talk',SC['s07']['clips']['q07a']-(shot('s07_talk')-OFF['s07'])+6.0),-13)
for sid,g in(('s02_march',2),('s09_wide',0),('s09_nap',0),('s09_wheels',2),('s09_pass',-2),('s09_talkN',-6),('s10_jade',1),('s15_stroll',-1),('s15_march',3),('s15_talk',-5),('s16_down',4)):sh('march',sid,g)
sh('gallop','s09_wide',-12,1.5,.6,2.6);sh('gallop','s09_pass',-9,.6,.6);sh('gallop','s09_talkG',-13);sh('march','s11_climb',2,.2,.6,0,2.4);sh('march','s15_guns',2,.2,.4,0,2.4);sh('march','s16_plant',1,.2,.4,0,2.8)
for t in(0,1.87,4.07,6.07):boom(shot('s08_swap',t),-15)
sfx('clash',shot('s08_swap',.2),-14,7,fo=1);sfx('clash',shot('s11_alex',1.8),-9,5.6,fo=1);sfx('clash',shot('s16_plant',2.6),-8,2.6,fo=.8);boom(shot('s16_plant',5.88),-14)
for t,g in((1.0,-4),(1.6,-5),(3.4,-5),(3.8,-6)):boom(shot('s10_fire',t),g)
sh('gallop','s10_late',-13,.3,1.0,0,2.6)
sfx('gallop',shot('s13_crash'),0,2.45,fo=.01);sfx('clash',shot('s13_crash',1.3),-6,1.15,fo=.01);boom(crash,-1);
for t,g in((2.7,-6),(3.0,-7),(3.3,-7),(3.6,-8),(4.8,-4),(5.0,-7)):boom(shot('s15_guns',t),g)
for sid,g in(('s13_wall',4),('s13_brush',2),('s13_ready',2),('s11_empty',3),('s15_camp',6),('s15_talk',4),('s15_march',3)):sh('wind',sid,g)
sfx('wind',OFF['s14']-.3,7,SC['s14']['dur']+.3,fi=.8,fo=1.0);sh('tea','s17_pour',12,.05,.4,.6,5.6)
fx*=(1-duck*(1-db(-5)))
mix=voice+music+fx
if __name__=='__main__':
    for n,a in(('voice',voice),('music',music),('fx',fx)):print(n,f'peak {20*np.log10(abs(a).max()+1e-9):.1f} active {act(a):.1f}')
    open(B+f'edit/mix{TAG}.f32','wb').write(mix.astype('f4').tobytes())
    f=lambda x:subprocess.run(['ffmpeg','-hide_banner','-y','-f','f32le','-ar','48000','-ac','2','-i',B+f'edit/mix{TAG}.f32',*x],capture_output=True,text=True).stderr
    r=f(['-af','loudnorm=I=-14:TP=-1.2:LRA=11:print_format=json','-f','null','-']);j=json.loads(r[r.rindex('{'):r.rindex('}')+1]);print({k:j[k] for k in('input_i','input_tp','input_lra')})
    g=-14-float(j['input_i']);print(f(['-af',f'volume={g}dB,alimiter=limit=0.86:attack=4:release=60:level=false','-c:a','pcm_s16le',B+f'edit/mix{TAG}.wav'])[-90:]);r=f(['-af',f'volume={g}dB,alimiter=limit=0.86:attack=4:release=60:level=false,ebur128=peak=true','-f','null','-']);print(r[r.rindex('Summary'):].replace('\n',' ')[:330])
