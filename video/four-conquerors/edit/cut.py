"""turn rendered frames into finished 1080p 24 fps shots. usage: cut.py shotid ... | all"""
import os,subprocess,sys,math
import numpy as np
from PIL import Image,ImageFilter,ImageDraw
from cues import *
from jumps import jumps
OUT=B+'edit/shots/';os.makedirs(OUT,exist_ok=True);D=B+'out/anim/';W0,H0=1280,720
ZOOM={'talk':.045,'talkA':.05,'talkB':.045,'talkC':.045,'talkD':.045,'talkG':.03,'talkN':.045,'still':.03,'nothing':.07,'hungry':.05,'wall':.05,'alone':.05,'home':.03,'jade':.03,'camp':.04,'bye':.035,'sulk':.035,'pace':.02,'pour':.03,'march':.0}
# fast shots that get real in-between frames instead of made-up ones
HALF={'s08_swap','s11_alex','s03_ride','s03_wide','s04_lead','s07_race','s07_clash','s13_charge','s13_front','s13_crash'}
def real(sid,frames):
    """True when every in-between frame of this shot has been rendered"""
    d=D+sid+'h';return os.path.isdir(d) and sum(f.endswith('.png') and 'tmp' not in f for f in os.listdir(d))>=frames
def load(sid,frames):
    d=D+sid+'/';bx=json.load(open(d+'box.json'))['box'] if os.path.exists(d+'box.json') else None
    if bx:
        pl=np.asarray(Image.open(d+'plate.png').convert('RGB')).astype('f4');m=None
    for i in range(frames):
        im=Image.open(f'{d}f{i:04d}.png').convert('RGB')
        if not bx:yield np.asarray(im);continue
        a=np.asarray(im).astype('f4');h,w=a.shape[:2];x=round(bx[0]*W0);y=round((1-bx[3])*H0);x=min(x,W0-w);y=min(y,H0-h)
        if m is None:
            m=np.ones((h,w),'f4');f=22;r=np.linspace(0,1,f);r=r*r*(3-2*r)
            if x>0:m[:,:f]*=r
            if x+w<W0:m[:,-f:]*=r[::-1]
            if y>0:m[:f]*=r[:,None]
            if y+h<H0:m[-f:]*=r[::-1][:,None]
            m=m[:,:,None]
        o=pl.copy();o[y:y+h,x:x+w]=o[y:y+h,x:x+w]*(1-m)+a*m;yield (o+.5).clip(0,255).astype('u1')
def smooth(fr,loop):
    """12 to 24 fps. every output frame is taken a quarter step away from a rendered one, so all are equally sharp"""
    n=len(fr);src=(fr[-2:]+fr+fr[:3]) if loop else ([fr[0]]*2+fr+[fr[-1]]*3)
    p=subprocess.Popen(['ffmpeg','-v','error','-threads','1','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W0}x{H0}','-r','12','-i','-','-vf',"format=yuv444p,minterpolate=fps=48:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1:scd=none:search_param=160,select='mod(n,2)',format=rgb24",'-fps_mode','passthrough','-f','rawvideo','-'],stdin=subprocess.PIPE,stdout=subprocess.PIPE)
    import threading
    def feed():
        for f in src:p.stdin.write(f.tobytes())
        p.stdin.close()
    threading.Thread(target=feed).start();raw=p.stdout.read();a=np.frombuffer(raw,'u1').reshape(-1,H0,W0,3);o=4
    out=[a[min(len(a)-1,o+i)] for i in range(2*n)];k=n//2
    for i,r,_ in jumps(fr):
        for q in range(i,min(n-1,i+(4 if r>.3 else 1))):out[2*q],out[2*q+1]=fr[q],fr[q+1]  # a sudden change stays a clean cut, and so does a new king's landing
    # check the timing: the two frames around rendered frame k must average to it better than their neighbours do
    q=lambda x:x[::8,::8].astype('f4');e=[float(np.abs((q(a[min(len(a)-1,o+2*k+j-1)])+q(a[min(len(a)-1,o+2*k+j)]))/2-q(fr[k])).mean()) for j in(-2,-1,0,1,2)]
    return out,int(np.argmin(e))-2,min(e)
def spy(t):
    s=2;m=Image.new('L',(960,540),0);r=240;cx,cy=480+6*math.sin(1.7*t),262+5*math.sin(2.3*t);ImageDraw.Draw(m).ellipse((cx-r,cy-r,cx+r,cy+r),fill=255);m=m.filter(ImageFilter.GaussianBlur(3)).resize((1920,1080));k=np.asarray(m).astype('f4')[:,:,None]/255
    yy,xx=np.mgrid[0:1080,0:1920];d=np.sqrt((xx-cx*2)**2+(yy-cy*2)**2);ring=np.exp(-((d-r*2-9)/7)**2)[:,:,None]*np.array([150,108,48],'f4');return k*(1-.35*np.clip((d/(r*2))**4,0,1)[:,:,None]),ring
def make(sid):
    s=sid[:3];x=next(q for q in SC[s]['shots'] if q['id']==sid);out=OUT+sid+'.mp4';N=round(x['dur']*24)
    fr=list(load(sid,x['frames']))
    if real(sid,x['frames']):sm=[f for p in zip(fr,load(sid+'h',x['frames'])) for f in p];o=e=0
    else:sm,o,e=smooth(fr,bool(x['loop']))
    z=ZOOM.get(x['fn'],0);first=x is SC[s]['shots'][0];last=x is SC[s]['shots'][-1]
    p=subprocess.Popen(['ffmpeg','-v','error','-y','-threads','2','-f','rawvideo','-pix_fmt','rgb24','-s','1920x1080','-r','24','-i','-','-c:v','libx264','-preset','veryfast','-crf','13','-pix_fmt','yuv420p','-g','48','-video_track_timescale','24000',out],stdin=subprocess.PIPE)
    for i in range(N):
        im=Image.fromarray(sm[i%len(sm)] if x['loop'] else sm[min(i,len(sm)-1)]);k=i/max(1,N-1);sc=1/(1+z*k)/1.5;w,h=1920*sc,1080*sc;cx=W0/2;cy=H0*.46*(1-1/(1+z*k))+h/2;im=im.transform((1920,1080),Image.AFFINE,(sc,0,cx-w/2,0,sc,cy-h/2),Image.BICUBIC).filter(ImageFilter.UnsharpMask(1.6,85,2));g=1
        if first and s!='s01':g*=min(1,(i+1)/6)
        if last and s!='s13':g*=min(1,(N-i)/6)
        if s=='s01' and first:g*=min(1,(i+1)/16)
        if sid=='s13_crash' and i>=round(2.45*24):g=0
        if sid=='s14_last':g*=min(1,(N-i)/18)
        a=np.asarray(im)
        if sid=='s16_view':m,r=spy(i/24);a=(a*m+r).clip(0,255)
        if g<1:a=a*g
        p.stdin.write(a.astype('u1').tobytes())
    p.stdin.close();p.wait();print(sid,N,'frames, interp offset',o,f'match {e:.2f}',flush=True)
def ready(sid):
    s=sid[:3];x=next(q for q in SC[s]['shots'] if q['id']==sid);d=D+sid
    if sid in HALF and not real(sid,x['frames']):return False
    return os.path.isdir(d) and sum(f[0]=='f' and f.endswith('.png') and 'tmp' not in f for f in os.listdir(d))>=x['frames'] and (not os.path.exists(d+'/box.json') or os.path.exists(d+'/plate.png'))
if __name__=='__main__':
    ids=sys.argv[1:]
    if ids==['all']:ids=[x['id'] for q in SC.values() for x in q['shots']]
    for i in ids:
        if not ready(i):
            if len(sys.argv)<9:print('not ready',i)
            continue
        if os.path.exists(OUT+i+'.mp4') and '--force' not in sys.argv and os.path.getmtime(OUT+i+'.mp4')>os.path.getmtime(f'{D}{i}/f0000.png'):continue
        make(i)
