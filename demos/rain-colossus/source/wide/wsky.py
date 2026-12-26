from sdf import *
import cv2,sys
SC=float(sys.argv[1]) if len(sys.argv)>1 else 1.0
TH0=math.atan(385/1758.);FF=1758./math.cos(TH0);KK=1758./math.cos(TH0)**2
X0,Y0,X1,Y1=-14,-60,2080,780;FL=1758.0
W=int((X1-X0)*SC);H=int((Y1-Y0)*SC)
M1=(333.,328.,200.);M2=(656.,126.,137.)
SUN=np.array([(545-315)/FL,1.0,(640-215)/FL]);SUN/=np.linalg.norm(SUN)
@njit(**J)
def crater(x,y,z,s):
    f1,f2,c=vor(x*s,y*s,z*s);r=.16+.26*c;t=f1/r
    if t>1.5:return 0.0
    return (-(1-t*t)*.8 if t<1 else 0.0)+.55*math.exp(-((t-1)/.17)**2)
@njit(**J)
def terr(x,y,z,k):
    h=.55*fbm(x*1.6+k,y*1.6,z*1.6,6)+.10*ridged(x*3+k,y*3,z*3,4)
    return h+.055*crater(x+k,y,z,2.3)+.035*crater(x+k,y+3,z,5.2)+.020*crater(x+k,y+7,z,11.)+.010*crater(x,y+k,z,23.)
@njit(parallel=True,**J)
def moons(img,SC):
    H,W=img.shape[:2]
    for m in range(2):
        cx,cy,R=(333.,328.,200.) if m==0 else (656.,126.,137.)
        # the sun sits between them and well behind
        lx,ly,lz=(.74,.50,-.98) if m==0 else (-.72,-.62,-1.0)
        l=math.sqrt(lx*lx+ly*ly+lz*lz);lx/=l;ly/=l;lz/=l
        for j in prange(H):
            for i in range(W):
                u=(X0+(i+.5)/SC-cx)/R;v=-(Y0+(j+.5)/SC-cy)/R;r2=u*u+v*v
                if r2>2.6:continue
                rr=math.sqrt(r2);ndl0=(u*lx+v*ly)/max(rr,1e-3)
                if r2<1:
                    z=math.sqrt(1-r2);e=.006;k=m*7.3
                    h=terr(u,v,z,k);gx=(terr(u+e,v,z,k)-h)/e;gy=(terr(u,v+e,z,k)-h)/e
                    nx=u-gx*.045;ny=v-gy*.045;nz=z;n=math.sqrt(nx*nx+ny*ny+nz*nz);d=(nx*lx+ny*ly+nz*lz)/n;ds=u*lx+v*ly+z*lz
                    alb=.62+.55*h;lit=max(0.0,d+.035)*min(1.0,max(0.0,(ds+.16)/.22));lit=lit**.85*alb*1.9
                    # thin air: glows along the lit limb and just past the terminator
                    f=(1-z)**3.0;at=f*max(0.0,ds+.42)*1.25+.10*math.exp(-((ds)/.16)**2)
                    es=.030*alb*(1-.4*r2)
                    t=.5+.5*(v*.7-u*.3)
                    img[j,i,0]+=lit*(1.0-.05*t)+at*(.62+.38*(1-t))+es*.75;img[j,i,1]+=lit*(.80+.12*t)+at*(.60+.12*t)+es*.85;img[j,i,2]+=lit*(.86+.16*t)+at*1.05+es*1.35
                    img[j,i,3]=max(img[j,i,3],min(1.0,(1-rr)*R*SC+.0))
                else:
                    g=math.exp(-(rr-1)*17)*max(0.0,ndl0+.25)*.42+math.exp(-(rr-1)*3.6)*max(0.0,ndl0+.35)*.085
                    img[j,i,0]+=g*.74;img[j,i,1]+=g*.72;img[j,i,2]+=g*1.05
@njit(**J)
def dens(x,y,z,lo,off):
    b=(z-520)/1250.0
    if b<0 or b>1:return 0.0
    q=1/1500.0;c=fbm(x*q*.75+4.2,y*q*.52+1.3,z*q*1.1,3)
    p=min(1.0,b*7)*min(1.0,(1-b)*1.9)
    d=c*1.35+.11-off+.20*fbm(x*q*.2+9,y*q*.2,2.0,2)-(1-p)*.75
    if d<-.25:return 0.0
    d+=(.42*fbm(x*q*3.7,y*q*3.7,z*q*4.4+2,lo)-.10*ridged(x*q*9,y*q*9,z*q*10,2 if lo>3 else 1))
    return max(0.0,d)*.0052
@njit(parallel=True,**J)
def clouds(W,H,SC,S):
    o=np.zeros((H,W,4),np.float32)
    for j in prange(H):
        for i in range(W):
            px=X0+(i+.5)/SC;py=Y0+(j+.5)/SC;
            if px<=700.:dx=(px-315)/1758.;dy=1.;dz=(640-py)/1758.
            else:th=TH0+(px-700.)/KK;dx=math.sin(th);dy=math.cos(th);dz=(640-py)/FF
            l=math.sqrt(dx*dx+dy*dy+dz*dz);dx/=l;dy/=l;dz/=l
            if dz<.004:continue
            off=.95*math.exp(-(((px-372)/250.)**2+((py-330)/215.)**2)**1.4)+.70*math.exp(-(((px-640)/190.)**2+((py-130)/170.)**2)**1.4)
            t0=520/dz;t1=min(1770/dz,26000.)
            if t0>26000:continue
            n=84;dt=(t1-t0)/n;t=t0+dt*h3(i,j,3);T=1.0;r=g=b=0.0
            mu=dx*S[0]+dy*S[1]+dz*S[2];ph=.10+.62*(1-.80**2)/(1+.80**2-2*.80*mu)**1.5*.25+.05
            for k in range(n):
                x=dx*t;y=dy*t;z=dz*t;d=dens(x,y,z,5,off)
                if d>1e-5:
                    od=0.0
                    for q in range(1,5):
                        s=65.0*q*q*.55;od+=dens(x+S[0]*s,y+S[1]*s*.25,z+abs(S[2])*s+s*.55,2,off)*s*.62
                    L=math.exp(-od*.9)*.8+math.exp(-od*.22)*.24
                    a=1-math.exp(-d*dt);hz=math.exp(-t/11500.);up=math.exp(-(z-520)/330.)
                    am=.022+.050*(z-520)/1250.
                    cr=(L*ph*.50*.82+am*.62+up*.085*1.0);cg=(L*ph*.50*.82+am*.70+up*.085*.50);cb=(L*ph*.50*1.12+am*1.22+up*.085*.66)
                    cr=cr*hz+(1-hz)*.140;cg=cg*hz+(1-hz)*.122;cb=cb*hz+(1-hz)*.215
                    r+=T*a*cr;g+=T*a*cg;b+=T*a*cb;T*=1-a
                    if T<.01:break
                t+=dt
            f=min(1.0,max(0.0,(dz-.004)/.05));A=(1-T)*f
            o[j,i,0]=r*f;o[j,i,1]=g*f;o[j,i,2]=b*f;o[j,i,3]=A
    return o
import time;t=time.time()
img=np.zeros((H,W,4),np.float32);yy,xx=np.mgrid[0:H,0:W].astype(np.float32);py=Y0+yy/SC;px=X0+xx/SC
k=np.clip((py+300)/940,0,1)[...,None];top=np.array([.020,.026,.062]);mid=np.array([.052,.058,.128]);hor=np.array([.165,.138,.235])
img[...,:3]=np.where(k<.55,top+(mid-top)*(k/.55),mid+(hor-mid)*np.clip((k-.55)/.45,0,1)**1.4)
glow=np.exp(-(((px-520)/520)**2+((py-250)/330)**2))[...,None];img[...,:3]+=glow*np.array([.052,.054,.098])
r=np.random.default_rng(3);st=np.zeros((H,W),np.float32)
for _ in range(int(900)):
    a,b=r.integers(1,W-1),r.integers(1,int(H*.8));m=r.lognormal(-2.6,1.0);st[b,a]+=m
st=cv2.GaussianBlur(st,(0,0),.62*max(1,SC))*2.2
big=np.zeros((H*2,W*2,4),np.float32);moons(big,SC*2);img+=cv2.resize(big,(W,H),interpolation=cv2.INTER_AREA);img[...,:3]+=(st*(1-img[...,3]))[...,None]*np.array([.85,.9,1.1])
c=clouds(W,H,SC,SUN);print('sky',round(time.time()-t,1))
np.savez('out/sky.npz',sky=img[...,:3].astype(np.float16),cloud=c.astype(np.float16))
v=img[...,:3]*(1-c[...,3:])+c[...,:3];cv2.imwrite('out/sky.png',(np.clip(v*1.5,0,1)**(1/2.2)*255)[...,::-1])
