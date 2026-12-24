import sys,numpy as np,math,time
from sdf import *
# local frame: +X forward (face), Y sideways (mirrored), Z up. metres. eye line z~0.7
BROW=np.array([[2.97,.13,.62,.13],[2.98,.40,.90,.22],[2.80,.84,1.34,.25],[2.44,1.26,1.82,.20],[2.02,1.60,2.24,.05]])
UPLIP=np.array([[2.54,.0,-1.20,.17],[2.48,.32,-1.13,.20],[2.20,.74,-1.38,.20],[1.72,1.08,-1.85,.18],[1.34,1.16,-2.26,.10]])
LOLIP=np.array([[2.02,.0,-2.46,.22],[1.94,.38,-2.46,.21],[1.64,.82,-2.42,.19],[1.34,1.16,-2.32,.10]])
NASO=np.array([[2.62,.58,-.40,.03],[2.34,.98,-.72,.055],[1.92,1.30,-1.30,.06],[1.52,1.48,-1.95,.055],[1.30,1.42,-2.6,.02]])
NASO2=np.array([[2.05,1.42,-.75,.01],[1.66,1.62,-1.25,.035],[1.28,1.68,-1.85,.03],[1.05,1.58,-2.4,.01]])
BAG=np.array([[2.66,.60,.18,.02],[2.52,.92,.02,.05],[2.22,1.28,.18,.045],[1.95,1.5,.5,.01]])
BAG2=np.array([[2.60,.72,-.02,.01],[2.42,1.0,-.14,.03],[2.12,1.34,.02,.025],[1.85,1.55,.3,.005]])
FOLD1=np.array([[3.00,.0,1.42,.03],[2.92,.42,1.52,.045],[2.70,.9,1.95,.04],[2.35,1.3,2.35,.01]])
GLAB=np.array([[3.05,.10,.62,.03],[3.08,.11,.95,.045],[3.02,.2,1.36,.02]])
CROW=np.array([[1.92,1.62,1.02,.005],[1.55,1.82,1.10,.035],[1.1,1.98,.98,.01]])
CROW2=np.array([[1.95,1.60,.86,.005],[1.55,1.82,.72,.035],[1.15,1.96,.45,.01]])
EC=(2.10,.90,.62);ER=.47;EA=math.radians(48);ESL=math.radians(24)
ELU=(-math.sin(EA)*math.cos(ESL),math.cos(EA)*math.cos(ESL),math.sin(ESL))
ELN=(math.cos(EA),math.sin(EA),0.0)
ELV=(ELN[1]*ELU[2]-ELN[2]*ELU[1],ELN[2]*ELU[0]-ELN[0]*ELU[2],ELN[0]*ELU[1]-ELN[1]*ELU[0])

@njit(**J)
def head(x,y0,z):
    # slow warp so that left and right are not perfect mirrors
    wx=.035*noise(x*.9+3,y0*.9,z*.9);wz=.035*noise(x*.9,y0*.9+9,z*.9)
    x+=wx;z+=wz
    y=abs(y0)
    d=ell(x,y,z,0,0,.95,2.92,2.15,2.55)
    d=smin(d,ell(x,y,z,.95,0,-.75,1.75,1.72,1.75),.6)
    # temples a little hollow
    d=smax(d,-ell(x,y,z,1.55,2.55,.95,.95,.62,.8),.5)
    # cheekbones
    d=smin(d,ell(x,y,z,1.90,1.14,-.32,.76,.56,.40),.38)
    # flesh over the fold
    d=smin(d,ell(x,y,z,2.05,.86,-.72,.45,.42,.42),.30)
    # upper jaw
    d=smin(d,ell(x,y,z,1.55,0,-1.15,1.05,1.05,.75),.35)
    # lower jaw: hinge to chin
    d=smin(d,cap(x,y,z,-.1,1.42,-1.35,.55,1.28,-2.45,.52,.42),.45)
    d=smin(d,cap(x,y,z,.55,1.28,-2.45,1.45,.42,-2.80,.42,.44),.35)
    d=smin(d,ell(x,y,z,1.52,0,-2.86,.52,.66,.40),.3)
    d=smin(d,ell(x,y,z,.6,0,-2.75,1.1,1.0,.38),.3)
    # brow ridge
    d=smin(d,chain(x,y,z,BROW,.12),.12)
    # eye socket, then a lid shell with an almond opening
    d=smax(d,-ell(x,y,z,2.66,1.08,.60,.46,.52,.36),.26)
    ex=x-EC[0];ey=y-EC[1];ez=z-EC[2]
    er=math.sqrt(ex*ex+ey*ey+ez*ez)
    d=smin(d,er-(ER+.085),.12)
    u=ex*ELU[0]+ey*ELU[1]+ez*ELU[2];v=ex*ELV[0]+ey*ELV[1]+ez*ELV[2];n_=ex*ELN[0]+ey*ELN[1]
    uu=(u+.01)/.40
    top=.185*(1-abs(uu)**2.2)+.05*uu;bot=.150*(1-abs(uu)**2.6)-.03*uu
    ap=max(v-top,-v-bot)
    ap=max(ap,-n_)
    d=smin(d,max(abs(ap)-.035,abs(er-(ER+.075))-.05)-.02,.05)
    d=smax(d,-max(ap,er-(ER+.4)),.035)
    d=smax(d,-(er-ER+.02),.02) if ap<.1 else d
    # nose
    n=cap(x,y,z,2.80,0,.62,3.02,0,-.36,.20,.27)
    n=smin(n,ell(x,y,z,3.04,0,-.50,.36,.33,.30),.18)
    n=smin(n,ell(x,y,z,2.74,.34,-.56,.33,.22,.24),.12)
    n=smin(n,ell(x,y,z,2.55,0,-.55,.45,.40,.40),.2)
    n=smax(n,-ell(x,y,z,2.80,.20,-.80,.20,.11,.16),.05)
    d=smin(d,n,.16)
    # folds
    d+=0.12*math.exp(-(max(chain(x,y,z,NASO,0.0)+NASO[1,3],0.0)/0.13)**2)
    d+=0.05*math.exp(-(max(chain(x,y,z,NASO2,0.0)+NASO2[1,3],0.0)/0.09)**2)
    d+=0.055*math.exp(-(max(chain(x,y,z,BAG,0.0)+BAG[1,3],0.0)/0.085)**2)
    d+=0.03*math.exp(-(max(chain(x,y,z,BAG2,0.0)+BAG2[1,3],0.0)/0.06)**2)
    d+=0.045*math.exp(-(max(chain(x,y,z,CROW,0.0)+CROW[1,3],0.0)/0.07)**2)
    d+=0.045*math.exp(-(max(chain(x,y,z,CROW2,0.0)+CROW2[1,3],0.0)/0.07)**2)
    d+=0.07*math.exp(-(max(chain(x,y,z,FOLD1,0.0)+FOLD1[1,3],0.0)/0.1)**2)
    d+=0.06*math.exp(-(max(chain(x,y,z,GLAB,0.0)+GLAB[1,3],0.0)/0.07)**2)
    # mouth cavity
    m=ell(x,y,z,1.75,0,-1.82,1.35,1.02,.66)
    m=smax(m,-(x-.35),.2)
    d=smax(d,-m,.10)
    # lips
    d=smin(d,min(chain(x,y,z,UPLIP,.1),chain(x,y,z,LOLIP,.1)),.16)
    # philtrum
    d=smax(d,-cap(x,y,z,2.72,0,-.82,2.68,0,-1.10,.05,.07),.10)
    # ear with a long lobe
    e=ell(x,y,z,-.55,2.18,.15,.46,.20,.72)
    e=smin(e,ell(x,y,z,-.40,2.10,-.95,.24,.15,.70),.2)
    e=smax(e,-ell(x,y,z,-.50,2.40,.22,.30,.16,.50),.08)
    e=smax(e,-ell(x,y,z,-.40,2.25,-1.05,.10,.5,.32),.05)
    d=smin(d,e,.10)
    # neck stump
    d=smin(d,cap(x,y,z,-.7,0,-1.5,-1.1,0,-4.4,1.25,1.15),.4)
    return d

TONGUE=np.array([[.6,0,-2.1,.42],[1.3,0,-1.98,.44],[1.95,0,-1.80,.42],[2.45,0,-1.88,.40],[2.95,0,-2.20,.36],[3.42,0,-2.52,.33],[3.86,0,-2.62,.30],[4.22,0,-2.50,.27],[4.42,0,-2.34,.20]])
TC=catmull(TONGUE,60)
TS=np.r_[0,np.cumsum(np.linalg.norm(np.diff(TC[:,:3],axis=0),axis=1))]
@njit(**J)
def tongue(x,y,z,P,S):
    # flattened sweep: nearest point on the centre line, then an ellipse section
    best=1e9;bi=0;bt=0.0
    for i in range(P.shape[0]-1):
        dx=P[i+1,0]-P[i,0];dz=P[i+1,2]-P[i,2]
        t=((x-P[i,0])*dx+(z-P[i,2])*dz)/(dx*dx+dz*dz);t=min(1.0,max(0.0,t))
        q=(x-P[i,0]-dx*t)**2+(z-P[i,2]-dz*t)**2
        if q<best:best=q;bi=i;bt=t
    r=P[bi,3]+(P[bi+1,3]-P[bi,3])*bt
    dx=P[bi+1,0]-P[bi,0];dz=P[bi+1,2]-P[bi,2];l=math.sqrt(dx*dx+dz*dz)
    px=x-P[bi,0]-dx*bt;pz=z-P[bi,2]-dz*bt
    nrm=(px*-dz+pz*dx)/l          # up from the tongue
    tang=(px*dx+pz*dz)/l
    s=S[bi]+(S[bi+1]-S[bi])*bt
    w=r*1.62;t=r*.72
    # raised edges, groove down the middle, cross ridges
    t2=t+.05*math.exp(-((abs(y)-w*.62)/.13)**2)-.09*math.exp(-(y/.055)**2)*(1 if nrm>0 else 0)
    seg=abs(math.sin(s*math.pi/.21));t2+=.022*seg**.5*(1 if nrm>0 else .6)-.012
    k0=math.sqrt((nrm/t2)**2+(y/w)**2+(tang/r)**2)
    return (k0-1)*min(t2,w)*.8

TEETH=[]
for sgn in(1,-1):
    for i in range(7):
        TEETH.append((i,sgn))
@njit(**J)
def teeth(x,y0,z):
    y=abs(y0);d=9.0
    for i in range(7):
        a=(i+.5)*.205
        cx=2.36-.62*a*a*.72;cy=min(a*.86,1.2);cz=-1.33-.28*a*a*.75
        hgt=.17 if i!=2 else .34
        w=.096 if i!=2 else .115
        # taper downwards
        tz=(cz+.08-z)/(hgt*1.6);tz=min(1.0,max(0.0,tz))
        ww=w*(1-.25*tz) if i!=2 else w*(1-.80*tz)
        q=box(x,y,z,cx,cy,cz-hgt*.55+.03,ww*.9,ww,hgt,.045)
        d=min(d,q)
    for i in range(6):
        a=(i+.5)*.21
        cx=1.88-.55*a*a*.6;cy=min(a*.86,1.1);cz=-2.22+.02*a
        q=box(x,y,z,cx,cy,cz+.05,.085,.09,.15 if i!=2 else .24,.045)
        d=min(d,q)
    return d
@njit(parallel=True,**J)
def evalgrid(which,lo,h,nx,ny,nz,P,S):
    o=np.empty((nx,ny,nz),np.float32)
    for i in prange(nx):
        x=lo[0]+i*h
        for j in range(ny):
            y=lo[1]+j*h
            for k in range(nz):
                z=lo[2]+k*h
                if which==0:o[i,j,k]=head(x,y,z)
                elif which==1:o[i,j,k]=tongue(x,y,z,P,S)
                else:o[i,j,k]=teeth(x,y,z)
    return o
def build(which,lo,hi,h):
    n=[int((b-a)/h)+1 for a,b in zip(lo,hi)]
    g=evalgrid(which,np.array(lo,float),h,*n,TC,TS)
    return mesh(g,lo,h)
if __name__=='__main__':
    h=float(sys.argv[1]);t=time.time()
    from detail import finish
    v,f=build(0,(-3.3,-2.7,-4.2),(3.6,2.7,3.0),h);finish('mesh/head.npz',v,f,0);print('head',len(v),len(f),time.time()-t)
    v,f=build(1,(.2,-.9,-3.2),(4.8,.9,-1.1),h*.7);finish('mesh/tongue.npz',v,f,1);print('tongue',len(v))
    v,f=build(2,(1.0,-1.4,-2.6),(2.7,1.4,-1.0),max(.008,h*.5));np.savez('mesh/teeth.npz',v=v,f=f);print('teeth',len(v),time.time()-t)
