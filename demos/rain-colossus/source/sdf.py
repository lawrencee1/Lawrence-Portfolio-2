import numpy as np, numba as nb
from numba import njit, prange
import math
J=dict(fastmath=True,cache=True)

@njit(**J)
def h3(i,j,k):
    n=(i*374761393+j*668265263+k*2147483647)&0xffffffff
    n=((n^(n>>13))*1274126177)&0xffffffff
    n=((n^(n>>16))*2246822519)&0xffffffff
    return ((n^(n>>15))&0xffffff)/16777215.0
@njit(**J)
def noise(x,y,z):
    i=math.floor(x);j=math.floor(y);k=math.floor(z)
    fx=x-i;fy=y-j;fz=z-k
    u=fx*fx*fx*(fx*(fx*6-15)+10);v=fy*fy*fy*(fy*(fy*6-15)+10);w=fz*fz*fz*(fz*(fz*6-15)+10)
    i=int(i);j=int(j);k=int(k)
    a=h3(i,j,k)*(1-u)+h3(i+1,j,k)*u; b=h3(i,j+1,k)*(1-u)+h3(i+1,j+1,k)*u
    c=h3(i,j,k+1)*(1-u)+h3(i+1,j,k+1)*u; d=h3(i,j+1,k+1)*(1-u)+h3(i+1,j+1,k+1)*u
    return ((a*(1-v)+b*v)*(1-w)+(c*(1-v)+d*v)*w)*2-1
@njit(**J)
def fbm(x,y,z,o):
    s=0.0;a=0.5;n=0.0
    for q in range(o):
        s+=a*noise(x,y,z);n+=a;a*=0.5
        x,y,z=(x*1.62+y*1.18)+7.1,(y*1.62-x*1.18)+3.3,z*2.03+1.7
    return s/n
@njit(**J)
def ridged(x,y,z,o):
    s=0.0;a=0.5;n=0.0
    for q in range(o):
        s+=a*(1-abs(noise(x,y,z)));n+=a;a*=0.5
        x,y,z=(x*1.62+y*1.18)+7.1,(y*1.62-x*1.18)+3.3,z*2.03+1.7
    return s/n
@njit(**J)
def vor(x,y,z):
    """F1, F2 distances and cell id"""
    i=int(math.floor(x));j=int(math.floor(y));k=int(math.floor(z))
    f1=9.0;f2=9.0;cid=0.0
    for a in range(-1,2):
        for b in range(-1,2):
            for c in range(-1,2):
                p=i+a;q=j+b;r=k+c
                dx=p+h3(p,q,r)-x;dy=q+h3(p+31,q+7,r)-y;dz=r+h3(p,q+57,r+13)-z
                d=dx*dx+dy*dy+dz*dz
                if d<f1: f2=f1;f1=d;cid=h3(p+5,q+9,r+3)
                elif d<f2: f2=d
    return math.sqrt(f1),math.sqrt(f2),cid
@njit(**J)
def smin(a,b,k):
    h=max(k-abs(a-b),0.0)/k
    return min(a,b)-h*h*k*0.25
@njit(**J)
def smax(a,b,k):
    h=max(k-abs(a-b),0.0)/k
    return max(a,b)+h*h*k*0.25
@njit(**J)
def ell(x,y,z,cx,cy,cz,rx,ry,rz):
    x-=cx;y-=cy;z-=cz
    k0=math.sqrt((x/rx)**2+(y/ry)**2+(z/rz)**2)
    k1=math.sqrt((x/(rx*rx))**2+(y/(ry*ry))**2+(z/(rz*rz))**2)
    if k1<1e-9: return -min(rx,ry,rz)
    return k0*(k0-1)/k1
@njit(**J)
def cap(x,y,z,ax,ay,az,bx,by,bz,ra,rb):
    px=x-ax;py=y-ay;pz=z-az;dx=bx-ax;dy=by-ay;dz=bz-az
    t=(px*dx+py*dy+pz*dz)/(dx*dx+dy*dy+dz*dz)
    t=min(1.0,max(0.0,t))
    return math.sqrt((px-dx*t)**2+(py-dy*t)**2+(pz-dz*t)**2)-(ra+(rb-ra)*t)
@njit(**J)
def chain(x,y,z,P,k):
    d=1e9
    for i in range(P.shape[0]-1):
        c=cap(x,y,z,P[i,0],P[i,1],P[i,2],P[i+1,0],P[i+1,1],P[i+1,2],P[i,3],P[i+1,3])
        d=c if d>1e8 else (smin(d,c,k) if k>0 else min(d,c))
    return d
@njit(**J)
def box(x,y,z,cx,cy,cz,bx,by,bz,r):
    x=abs(x-cx)-bx+r;y=abs(y-cy)-by+r;z=abs(z-cz)-bz+r
    return math.sqrt(max(x,0)**2+max(y,0)**2+max(z,0)**2)+min(max(x,max(y,z)),0.0)-r

def mesh(field,lo,h):
    from skimage.measure import marching_cubes
    v,f,n,_=marching_cubes(field,0.0,allow_degenerate=False)
    v=v*h+np.array(lo); 
    return v.astype(np.float32),f[:,::-1].astype(np.int32)

def catmull(P,n):
    P=np.asarray(P,float);m=len(P)
    Q=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]])
    t=np.linspace(0,m-1,n);i=np.minimum(t.astype(int),m-2);u=(t-i)[:,None]
    a,b,c,d=Q[i],Q[i+1],Q[i+2],Q[i+3]
    return 0.5*((2*b)+(-a+c)*u+(2*a-5*b+4*c-d)*u**2+(-a+3*b-3*c+d)*u**3)

def tube(P,R,seg=24,cap_ends=True,flat=1.0,up=None):
    """sweep a circle (radius R[i]) along the points P with a rotation-minimising frame -> verts, quads, (s,theta)"""
    P=np.asarray(P,float);R=np.broadcast_to(np.asarray(R,float),(len(P),))
    T=np.gradient(P,axis=0);T/=np.linalg.norm(T,axis=1)[:,None]+1e-12
    u=np.array([0,0,1.0]) if up is None else np.array(up,float)
    if abs(T[0]@u)>.95:u=np.array([0,1.0,0])
    N=np.zeros_like(P);n=u-T[0]*(u@T[0]);N[0]=n/np.linalg.norm(n)
    for i in range(1,len(P)):
        n=N[i-1]-T[i]*(N[i-1]@T[i]);N[i]=n/(np.linalg.norm(n)+1e-12)
    B=np.cross(T,N);a=np.linspace(0,2*np.pi,seg,endpoint=False)
    V=P[:,None]+R[:,None,None]*(np.cos(a)[None,:,None]*N[:,None]+flat*np.sin(a)[None,:,None]*B[:,None])
    n=len(P);i,j=np.meshgrid(np.arange(n-1),np.arange(seg),indexing='ij');j2=(j+1)%seg
    F=np.stack([i*seg+j,(i+1)*seg+j,(i+1)*seg+j2,i*seg+j2],-1).reshape(-1,4)
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]
    V=V.reshape(-1,3);S=np.stack([np.repeat(s,seg),np.tile(a,n)],1)
    tri=np.concatenate([F[:,[0,1,2]],F[:,[0,2,3]]])
    if cap_ends:
        for e,flip in((0,False),(n-1,True)):
            c=len(V);V=np.vstack([V,P[e]]);S=np.vstack([S,[s[e],0]])
            r=e*seg+np.arange(seg);r2=e*seg+(np.arange(seg)+1)%seg
            t=np.stack([np.full(seg,c),r,r2],1);tri=np.vstack([tri,t[:,::-1] if flip else t])
    return V.astype(np.float32),tri.astype(np.int32)

class Bag:
    def __init__(s):s.v=[];s.f=[];s.a=[];s.n=0
    def add(s,v,f,a=0.0):
        s.v.append(np.asarray(v,np.float32));s.f.append(np.asarray(f)+s.n);s.a.append(np.full(len(v),a,np.float32));s.n+=len(v)
    def get(s):return np.concatenate(s.v),np.concatenate(s.f).astype(np.int32),np.concatenate(s.a)
