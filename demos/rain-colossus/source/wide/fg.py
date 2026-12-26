"""The foreground, lifted from the finished clip itself. Its camera drift is known exactly, so each frame can be put
back to one fixed viewpoint; what is solid in it is known from its own layers."""
import numpy as np,cv2,math,subprocess,os
SRC=os.environ.get('CLIP','always-raining.mp4');PL='../../plates/'
from proj import F,VIEW
FV=(315-695.25/2,646-618.,695.25,1236.);HK=None;f32=np.float32;ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
import json;ME=json.load(open(PL+'meta.json'));SCN=ME['scene'];HK=SCN['hook'];HD=SCN['hookD'];LR=SCN['lanRect'];SP=ME['w']['spill']
def track():
    """replay the clip's camera and lantern, step for step"""
    st=dict(t=0.,cx=0.,cy=0.,s=0.,v=0.);rain=.62;o=[]
    def sim(dt,ax):
        st['t']+=dt;t=st['t'];g=math.sin(t*.23)*.6+math.sin(t*.61+1)*.3+math.sin(t*1.7+2)*.12;st['v']+=(-7.*math.sin(st['s'])-.30*st['v']+(.30*g+.22*math.sin(t*2.3))*.55*(.5+rain))*dt;st['s']=max(-.5,min(.5,st['s']+st['v']*dt))
        e=1-math.exp(-dt*2.2);st['cx']+=(ax*.30+math.sin(t*.17)*.10-st['cx'])*e;st['cy']+=(math.sin(t*.13+1)*.05-st['cy'])*e
    for _ in range(90):sim(1/30,0.)
    rain=.72
    for _ in range(90):sim(1/60,0.)
    for i in range(300):
        if i==95:st['v']+=.7
        ax=math.sin(i/300*3.14159-1.57)*.8
        for _ in range(2):sim(1/60,ax)
        o.append((st['cx'],st['cy'],st['s'],st['t']))
    return np.array(o)
class Fore:
    def __init__(s,h=2160):
        s.k=h/(VIEW[3]-VIEW[1]);s.h=h;s.w=int((716-VIEW[0])*s.k);s.tr=track();yy,xx=np.mgrid[:h,:s.w].astype(f32);s.x=VIEW[0]+(xx+.5)/s.k;s.y=VIEW[1]+(yy+.5)/s.k
        da=cv2.imread(PL+'w_da.png')[...,::-1].astype(f32)/255;r=ME['w']['col'];s.sz=(da.shape[1],da.shape[0]);mx=(s.x-r[0])/(r[2]-r[0])*da.shape[1]-.5;my=(s.y-r[1])/(r[3]-r[1])*da.shape[0]-.5
        rm=lambda a,m=cv2.INTER_CUBIC:cv2.remap(a,mx,my,m,borderMode=cv2.BORDER_REPLICATE);s.A=ss(.16,.97,np.clip(rm(da[...,0]),0,1));g=rm(da[...,1],cv2.INTER_LINEAR);s.D=13+17*g
        s.la=cv2.imread(PL+'lana.png')[...,0].astype(f32)/255;s.sx=cv2.imread(PL+'w_spillx.jpg')[...,0].astype(f32)/255
        p=subprocess.run(['ffmpeg','-loglevel','error','-i',SRC,'-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout;s.f=np.frombuffer(p,np.uint8).reshape(-1,1920,1080,3)
        # brightness falls off towards the clip's own corners: undo that, then apply the wide frame's
        g=np.linspace(-14,6,4096);x=np.clip((g+12.47393)/16.5,0,1);c=15.5*x**6-40.14*x**5+31.96*x**4-6.868*x**3+.4298*x**2+.1191*x-.00232;c=np.clip(np.maximum(c,0)**1.16,0,1);c=c*.78+c*c*(3-2*c)*.22;s.gx,s.gc=g,np.maximum.accumulate(c+np.arange(4096)*1e-9)
        W=(VIEW[2]-VIEW[0]);s.vn=np.log2(1-.62*(((s.x-VIEW[0])/W-.5)**2+((s.y-VIEW[1])/(VIEW[3]-VIEW[1])-.5)**2))
        s.tip=None
    def src(s,i,D):
        cx,cy,_,_=s.tr[i];px=s.x+F*-cx/D;py=s.y+F*cy/D;return (px-FV[0])/FV[2]*1080-.5,(py-FV[1])/FV[3]*1920-.5
    def grab(s,i,D,rot=None):
        u,v=s.src(i,D)
        if rot is not None:
            hx,hy=(HK[0]+F*-s.tr[i][0]/HD-FV[0])/FV[2]*1080-.5,(HK[1]+F*s.tr[i][1]/HD-FV[1])/FV[3]*1920-.5;c,n=math.cos(rot),math.sin(rot);a,b=u-hx,v-hy;u,v=hx+c*a-n*b,hy+n*a+c*b
        im=cv2.remap(s.f[i].astype(f32)/255,f32(u),f32(v),cv2.INTER_LANCZOS4,borderMode=cv2.BORDER_REPLICATE);old=np.log2(np.maximum(1-.62*(((u+.5)/1080-.5)**2+((v+.5)/1920-.5)**2),.3))
        l=np.clip(im@f32([.2126,.7152,.0722]),1e-4,1);q=np.interp(l,s.gc,s.gx)+(s.vn-old);k=np.interp(q,s.gx,s.gc)/l;return np.clip(im*f32(k)[...,None],0,1),(u>2)&(u<1077)&(v>1)&(v<1918)
    def lantern(s,ang):
        dx,dy=s.x-HK[0],s.y-HK[1];c,n=math.cos(ang),math.sin(ang);lx,ly=c*dx+n*dy+HK[0],-n*dx+c*dy+HK[1];h,w=s.la.shape;return ss(.04,.9,cv2.remap(s.la,f32((lx-LR[0])/(LR[2]-LR[0])*w-.5),f32((ly-LR[1])/(LR[3]-LR[1])*h-.5),cv2.INTER_LINEAR,borderValue=0))
    def water(s,t):
        r=SP['rect'];fr=int(math.floor(t*SP['fps']))%SP['n'];h,w=s.sx.shape;cw,ch=w/SP['gx'],h/SP['gy'];u,v=(s.x-r[0])/(r[2]-r[0]),(s.y-r[1])/(r[3]-r[1]);ok=(u>0)&(u<1)&(v>0)&(v<1);X=cv2.remap(s.sx,f32((np.clip(u,.004,.996)+fr%SP['gx'])*cw-.5),f32((np.clip(v,.002,.998)+fr//SP['gx'])*ch-.5),cv2.INTER_LINEAR)
        return ss(.10,.62,X)*ok*(1-s.A*(s.D<=19.3))*ss(1.,.93,v)
