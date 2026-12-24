from sdf import *
# local frame of the hand: fingers +X, thumb on the far side (+Y), palm up. Water stands at z=0.
WATER=-0.07
FY=np.array([-1.42,-.50,.44,1.32]);FL=np.array([.80,.96,1.0,.90])
TH=np.array([[-1.2,1.25,-.25,.52],[-.30,2.00,-.10,.43],[.62,2.45,.08,.355],[1.38,2.62,.27,.265]])
FZ=np.array([-.17,-.10,-.02,.02])
@njit(**J)
def hand(x,y,z):
    x+=.04*noise(x*.8,y*.8,z*.8+5);z+=.04*noise(x*.7+4,y*.7,z*.7)
    d=box(x,y,z,-.1,.0,-.52,2.05,1.75,.46,.40)
    d=smin(d,ell(x,y,z,-.85,1.22,-.22,1.35,.70,.50),.35)
    d=smin(d,ell(x,y,z,-.65,-1.30,-.42,1.60,.60,.46),.35)
    for i in range(4):
        d=smin(d,ell(x,y,z,1.80,FY[i],-.24+FZ[i]*.6,.62,.50,.42),.22)
    d=smin(d,ell(x,y,z,-2.1,0,-.30,.55,1.25,.48),.35)
    # hollow of the palm
    d=smax(d,-ell(x,y,z,-.05,-.06,.42,2.0,1.62,.92),.16)
    # palm creases
    c=abs(y-(.55*math.sin(x*.9+.4)+.15));d+=.045*math.exp(-(c/.045)**2)*(1 if abs(x)<1.6 else 0)
    c=abs(y-(-.55+.28*x));d+=.035*math.exp(-(c/.04)**2)*(1 if abs(x)<1.5 else 0)
    d=smin(d,cap(x,y,z,-1.9,0,-.58,-6.6,.6,-3.3,.95,1.2),.5)
    for i in range(4):
        y0=FY[i];L=FL[i];sp=(i-1.5)*.10
        a0=1.75;a1=1.75+1.22*L;a2=a1+.92*L;a3=a2+.62*L
        zb=-.30+FZ[i];z1=-.12+FZ[i];z2=.06+FZ[i];z3=.36+FZ[i]
        q=cap(x,y,z,a0,y0,zb,a1,y0+sp,z1,.41,.355)
        q=smin(q,cap(x,y,z,a1,y0+sp,z1,a2,y0+sp*1.7,z2,.37,.32),.06)
        q=smin(q,cap(x,y,z,a2,y0+sp*1.7,z2,a3,y0+sp*2,z3,.33,.24),.06)
        # joints: a cut ring, as on a cast figure
        for (jx,jz) in ((a1,z1),(a2,z2)):
            t=abs((x-jx)*.96+(z-jz)*.28);q+=.05*math.exp(-(t/.03)**2)
            q-=.030*math.exp(-((t-.12)/.05)**2)
        d=smin(d,q,.13)
    t=chain(x,y,z,TH,.10)
    for i in (1,2):
        dx=TH[i+1,0]-TH[i-1,0];dy=TH[i+1,1]-TH[i-1,1];dz=TH[i+1,2]-TH[i-1,2];l=math.sqrt(dx*dx+dy*dy+dz*dz)
        k=abs(((x-TH[i,0])*dx+(y-TH[i,1])*dy+(z-TH[i,2])*dz)/l);t+=.05*math.exp(-(k/.03)**2)
    d=smin(d,t,.22)
    return d
RX,RY=3.02,2.42
@njit(**J)
def hat(x,y,z):
    # drum, axis z, base at 0, top at 2.55
    r=math.sqrt((x/3.02)**2+(y/2.42)**2);a=(r-1.0)*2.42*(1.0+.0*z)
    a+=.03*z*0
    d=smax(a,abs(z-1.2)-1.36,.10)
    d=smin(d,smax(a-.10,abs(z-2.52)-.09,.05),.03)
    d=smin(d,smax(a-.05,abs(z-.62)-.05,.04),.03)
    return d
@njit(parallel=True,**J)
def ev(which,lo,h,nx,ny,nz):
    o=np.empty((nx,ny,nz),np.float32)
    for i in prange(nx):
        x=lo[0]+i*h
        for j in range(ny):
            y=lo[1]+j*h
            for k in range(nz):
                o[i,j,k]=hand(x,y,lo[2]+k*h) if which==0 else hat(x,y,lo[2]+k*h)
    return o
def build(which,lo,hi,h):
    n=[int((b-a)/h)+1 for a,b in zip(lo,hi)]
    return mesh(ev(which,np.array(lo,float),h,*n),lo,h)
if __name__=='__main__':
    import sys,time
    from detail import finish
    h=float(sys.argv[1]);t=time.time()
    v,f=build(0,(-5.4,-2.5,-2.3),(5.0,3.3,1.0),h);finish('mesh/hand.npz',v,f,2);print('hand',len(v),time.time()-t)
    v,f=build(1,(-3.4,-2.8,-.4),(3.4,2.8,3.0),h);finish('mesh/hat.npz',v,f,3);print('hat',len(v),time.time()-t)
