"""Everything that moves. Every function of time repeats exactly after T seconds."""
import numpy as np,numba as nb,math,cv2
from cam import *
T=20.;TAU=2*math.pi;J=dict(parallel=True,fastmath=True,cache=True)
def cyc(t,k,ph=0.):return math.sin(TAU*(k*t/T)+ph)
def tile_noise(n,oct=5,seed=0,rough=.55):
    """fractal noise that tiles in both directions"""
    r=np.random.default_rng(seed);o=np.zeros((n,n),np.float32);a=1.;s=0
    for k in range(oct):
        m=4*2**k;g=r.random((m,m)).astype(np.float32);g=np.pad(g,2,mode='wrap');b=cv2.resize(g,None,fx=n//m,fy=n//m,interpolation=cv2.INTER_CUBIC);e=2*(n//m);o+=a*b[e:e+n,e:e+n];s+=a;a*=rough
    o/=s;return (o-o.min())/(o.max()-o.min())
@nb.njit(fastmath=True)
def smp(a,x,y):
    n=a.shape[0];x=x%n;y=y%n;i=int(x);j=int(y);fx=x-i;fy=y-j;i%=n;j%=n;i1=(i+1)%n;j1=(j+1)%n
    return (a[j,i]*(1-fx)+a[j,i1]*fx)*(1-fy)+(a[j1,i]*(1-fx)+a[j1,i1]*fx)*fy
@nb.njit(**J)
def flow(a,h,w,sx,sy,vx,vy,t,T,st):
    """noise drifting forever: two copies half a loop apart, each faded out before it jumps back"""
    o=np.empty((h,w),np.float32);p0=(t/T)%1.;p1=(p0+.5)%1.;w0=1-abs(2*p0-1);w1=1-w0;k=1/math.sqrt(w0*w0+w1*w1)
    for y in nb.prange(h):
        for x in range(w):
            u=x*st*sx;v=y*st*sy;o[y,x]=.5+((smp(a,u-vx*(p0-.5),v-vy*(p0-.5))-.5)*w0+(smp(a,u+391.3-vx*(p1-.5),v+177.1-vy*(p1-.5))-.5)*w1)*k
    return o
class Pool:
    """rain on the pool: the 2D wave equation, driven by a pattern of drops that repeats, run until it repeats too"""
    def __init__(s,mask,ext,n=384,fps=30,sub=4,foot=None,seed=3):
        s.n=n;s.ext=ext;s.m=mask.astype(np.float32);s.sub=sub;s.N=int(T*fps);r=np.random.default_rng(seed);s.dr=[[] for _ in range(s.N*sub)]
        for _ in range(int(30*T)):s.dr[r.integers(s.N*sub)].append((r.random(),r.random(),r.uniform(.3,1.)*.055,r.uniform(1.7,3.2)))
        if foot is not None:
            for k in range(8):s.dr[int((k+.3)/8*s.N*sub)].append((foot[0],foot[1],.09,6.))
        s.h=np.zeros((n,n),np.float32);s.p=s.h.copy()
    def frame(s,i):
        for q in range(s.sub):
            for (u,v,a,w) in s.dr[(i%s.N)*s.sub+q]:drop(s.h,u*s.n,v*s.n,a,w)
            s.h,s.p=wave(s.h,s.p,s.m,.22,.9945),s.h
        return s.h
@nb.njit(fastmath=True,cache=True)
def drop(h,x,y,a,w):
    r=int(w*4)+1
    for j in range(max(0,int(y)-r),min(h.shape[0],int(y)+r+1)):
        for i in range(max(0,int(x)-r),min(h.shape[1],int(x)+r+1)):
            d=((i-x)**2+(j-y)**2)/(w*w);h[j,i]-=a*(1-d)*math.exp(-d)
@nb.njit(**J)
def wave(h,p,m,c,k):
    n=h.shape[0];o=np.zeros_like(h)
    for y in nb.prange(1,n-1):
        for x in range(1,n-1):
            if m[y,x]<.5:continue
            q=h[y,x];s=0.
            for dy,dx in((0,1),(0,-1),(1,0),(-1,0)):s+=(h[y+dy,x+dx] if m[y+dy,x+dx]>.5 else q)
            o[y,x]=(q+(q-p[y,x])*k+c*(s-4*q))*.9996
    return o
@nb.njit(**J)
def splat(img,X,Y,DX,DY,A,C,wd):
    """soft streaks, drawn in horizontal bands so threads never touch the same row"""
    H,W,_=img.shape;B=32;bh=(H+B-1)//B
    for b in nb.prange(B):
        lo=b*bh;hi=min(H,lo+bh)
        for i in range(len(X)):
            x0,y0,x1,y1=X[i],Y[i],X[i]+DX[i],Y[i]+DY[i];r=wd[i]*2.2+1
            ya=max(lo,int(min(y0,y1)-r));yb=min(hi,int(max(y0,y1)+r)+1)
            if ya>=yb:continue
            L=DX[i]**2+DY[i]**2+1e-9
            for y in range(ya,yb):
                if abs(DY[i])>1e-3:
                    ta=min(1.,max(0.,(y-r-y0)/DY[i]));tb=min(1.,max(0.,(y+r-y0)/DY[i]));xa=min(x0+ta*DX[i],x0+tb*DX[i])-r;xb=max(x0+ta*DX[i],x0+tb*DX[i])+r
                else:xa=min(x0,x1)-r;xb=max(x0,x1)+r
                for x in range(max(0,int(xa)),min(W,int(xb)+1)):
                    t=((x-x0)*DX[i]+(y-y0)*DY[i])/L;tc=min(1.,max(0.,t));d=((x-x0-tc*DX[i])**2+(y-y0-tc*DY[i])**2)/(wd[i]*wd[i])
                    if d<5:
                        e=A[i]*math.exp(-d)
                        for k in range(3):img[y,x,k]+=e*C[i,k]
class Rain:
    """drops at real depths; each falls a whole number of times through its column in one loop"""
    def __init__(s,n=6400,seed=9,near=2.3,far=34.):
        r=np.random.default_rng(seed);s.D=near*(far/near)**(r.random(n)**.8);s.u=r.random(n);s.ph=r.random(n);s.h=s.D*H/FO*1.35;v=7.6+1.2*r.random(n);s.k=np.maximum(1,np.round(v*T/s.h)).astype(int);s.v=s.k*s.h/T;s.b=.5+.5*r.random(n);s.j=r.integers(1,1<<20,n)
    def draw(s,t,wind,exposure=1/120):
        q=s.ph+s.k*t/T;c=np.floor(q).astype(int)%s.k;f=q-np.floor(q);h=((s.j*1103515245+c*12345+c*c*7919)&0x7fffffff)/2147483648.;X=((s.u+h)%1.*1.3-.15)*W;Y=(f*1.35-.18)*H;px=FO/s.D;dy=s.v*exposure*px;X=X+wind*(f-.5)*H*.9
        w=np.clip(.00075*px,.50,1.5);a=np.clip(.0010*px,.07,.42)*s.b;return X,Y,wind*dy,dy,a,w,s.D

def bolt(seed,x0,y0,x1,y1,rough=.17):
    """a branching fork: midpoint displacement, with side branches that thin out"""
    r=np.random.default_rng(seed);S=[]
    def go(a,b,w,dep):
        P=[np.array(a,float),np.array(b,float)];d=np.linalg.norm(P[1]-P[0])*rough
        for _ in range(7):
            Q=[P[0]]
            for p,q in zip(P,P[1:]):n=np.array([-(q-p)[1],(q-p)[0]]);n/=np.linalg.norm(n)+1e-9;Q+=[(p+q)/2+n*r.normal()*d,q]
            P=Q;d*=.52
        for i,(p,q) in enumerate(zip(P,P[1:])):S.append((*p,*(q-p),w*(1-.45*i/len(P))))
        if dep<2:
            for k in r.choice(np.arange(12,len(P)-20),4 if dep==0 else 2,replace=False):v=P[k+8]-P[k];an=r.choice([-1,1])*r.uniform(.45,.95);c,s_=np.cos(an),np.sin(an);v=np.array([c*v[0]-s_*v[1],s_*v[0]+c*v[1]]);v/=np.linalg.norm(v)+1e-9;go(P[k],P[k]+v*r.uniform(.18,.42)*(y1-y0)*(.6 if dep else 1),w*.42,dep+1)
    go((x0,y0),(x1,y1),1.,0);return np.array(S,np.float32)
