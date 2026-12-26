import numpy as np,math
from sdf import fbm,ridged,noise
r=np.random.default_rng(77);G=-430.0;ANG=math.radians(27)
ca,sa=math.cos(ANG),math.sin(ANG)
def rot(p):p=np.asarray(p,float);return np.stack([p[:,0]*ca-p[:,1]*sa,p[:,0]*sa+p[:,1]*ca],1)
class Acc:
    def __init__(s):s.v=[];s.f=[];s.uv=[];s.a=[];s.n=0
    def quads(s,V,UV,a):
        k=len(V)//4;s.v.append(np.asarray(V,np.float32));s.uv.append(np.asarray(UV,np.float32));s.f.append(np.arange(4*k).reshape(-1,4)+s.n);s.a.append(np.broadcast_to(np.asarray(a,np.float32),(4*k,4)));s.n+=4*k
    def out(s):return dict(v=np.concatenate(s.v),f=np.concatenate(s.f).astype(np.int32),uv=np.concatenate(s.uv),a=np.concatenate(s.a))
F=[Acc() for _ in range(12)];R=Acc();E=Acc()
def prism(P,z0,z1,acc,attr,cap=True,uoff=None):
    """P: plan (n,2), world"""
    n=len(P);Q=np.roll(P,-1,0);L=np.linalg.norm(Q-P,axis=1);s=np.r_[0,np.cumsum(L)]
    u0=r.integers(0,60)*1.0 if uoff is None else uoff;v0=r.integers(0,40)*3.0
    V=np.empty((n,4,3));V[:,0,:2]=P;V[:,1,:2]=Q;V[:,2,:2]=Q;V[:,3,:2]=P;V[:,0,2]=V[:,1,2]=z0;V[:,2,2]=V[:,3,2]=z1
    U=np.empty((n,4,2));U[:,0,0]=U[:,3,0]=s[:-1]+u0;U[:,1,0]=U[:,2,0]=s[1:]+u0;U[:,0,1]=U[:,1,1]=v0;U[:,2,1]=U[:,3,1]=v0+z1-z0
    acc.quads(V.reshape(-1,3),U.reshape(-1,2)/204.8,attr)
    if cap:
        c=P.mean(0)
        for i in range(0,n):
            a,b=P[i],Q[i];m=(a+c)/2;R.quads([[*a,z1],[*b,z1],[*c,z1],[*c,z1]],np.array([a,b,c,c])/20,(r.random(),0,0,1))
def rect(c,w,d,a=0.0):
    p=np.array([[-w,-d],[w,-d],[w,d],[-w,d]])/2;k,s=math.cos(a),math.sin(a);p=np.stack([p[:,0]*k-p[:,1]*s,p[:,0]*s+p[:,1]*k],1);return rot(p+np.asarray(c))
def cross(c,w,d,n):
    n2=n;p=[(-w,-d+n2),(-w+n2,-d+n2),(-w+n2,-d),(-n2*.4,-d),(-n2*.4,-d+n2*.6),(n2*.4,-d+n2*.6),(n2*.4,-d),(w-n2,-d),(w-n2,-d+n2),(w,-d+n2),(w,-n2*.4),(w-n2*.5,-n2*.4),(w-n2*.5,n2*.4),(w,n2*.4),(w,d-n2),(w-n2,d-n2),(w-n2,d),(-w+n2,d),(-w+n2,d-n2),(-w,d-n2),(-w,n2*.4),(-w+n2*.5,n2*.4),(-w+n2*.5,-n2*.4),(-w,-n2*.4)]
    return rot(np.array(p)/1.0+np.asarray(c))
def bx(c,w,d,h,z,a=(0.5,0,0,1)):
    P=rect(c,w,d);prism(P,z,z+h,R,a)
def light(c2,z,w,h,col,face=0,horiz=False):
    """small emitter quad, c2 in grid space"""
    c=rot(np.array([c2]))[0]
    if horiz:V=[[c[0]-w,c[1]-h,z],[c[0]+w,c[1]-h,z],[c[0]+w,c[1]+h,z],[c[0]-w,c[1]+h,z]]
    else:V=[[c[0]-w,c[1],z-h],[c[0]+w,c[1],z-h],[c[0]+w,c[1],z+h],[c[0]-w,c[1],z+h]]
    E.quads(V,[[0,0],[1,0],[1,1],[0,1]],col)
def roof(c,w,d,z,dist):
    k=1 if dist>1900 else 2 if dist>1100 else 5
    bx((c[0]+r.uniform(-.15,.15)*w,c[1]+r.uniform(-.15,.15)*d),w*.42,d*.42,r.uniform(4,9),z,(r.random(),0,0,1))
    if dist<1700:
        for (x,y,a,b) in ((0,-d/2,w,.5),(0,d/2,w,.5),(-w/2,0,.5,d),(w/2,0,.5,d)):bx((c[0]+x*.985,c[1]+y*.985),a,b,1.5,z)
    for _ in range(k*2):
        bx((c[0]+r.uniform(-.4,.4)*w,c[1]+r.uniform(-.4,.4)*d),r.uniform(1.5,5),r.uniform(1.5,5),r.uniform(1.2,3.5),z,(r.random(),0,0,1))
    if r.random()<.25:
        h=r.uniform(8,26);bx(c,.6,.6,h+6,z,(.2,0,0,1));BEAC.append([*rot(np.array([c]))[0],z+h+6.5]);light(c,z+h+6.5,.8,.8,(7,.35,.20,.25))
    if dist<2200 and r.random()<.35:light((c[0]+r.uniform(-.3,.3)*w,c[1]-d*.3),z+4,1.0,.5,(6,4.4,2.6,1))
X0,X1=.80,1.75
TOW=[];BEAC=[];TAG=0
BLV=[((95,330),(560,2750),12.5),((560,650),(1500,2500),12),((760,640),(2700,2560),13),((1500,1050),(3900,2300),12)]
def near(w,m):
    for a,b,h in BLV:
        a=np.array(a,float);b=np.array(b,float);d=b-a;t=np.clip((w-a)@d/(d@d),0,1)
        if np.linalg.norm(w-a-d*t)<h+m:return True
    return False
shore=lambda x:2650+230*math.sin(x/420+.8)+90*math.sin(x/130)
def inside(w,m=60):return w[1]>300 and X0*w[1]+m<=w[0]<X1*w[1]+m
bw,bd,sx,sy=74,58,20,16;cnt=0;streets=[]
for i in range(-90,110):
    for j in range(-70,110):
        c=np.array([i*(bw+sx),j*(bd+sy)],float);w=rot(c[None])[0];y=w[1]
        if not inside(w) or y>shore(w[0]):continue
        streets.append((c,y));dens=fbm(w[0]/520+3,w[1]/520,0.5,3);park=fbm(w[0]/300+30,w[1]/300,9.5,2)
        if park>.42 and y>900:continue
        base=118+150*max(0,dens+.25)+r.normal()*18
        n=r.choice([1,2,2,3,4]) if y<3200 else r.choice([1,2])
        cells=[(0,0,1,1)] if n==1 else [(-.25,0,.5,1),(.25,0,.5,1)] if n==2 else [(-.25,0,.5,1),(.25,-.25,.5,.5),(.25,.25,.5,.5)] if n==3 else [(-.25,-.25,.5,.5),(.25,-.25,.5,.5),(-.25,.25,.5,.5),(.25,.25,.5,.5)]
        ph=r.uniform(9,24);tp=int(r.choice([7,9,10]))
        if near(w,45):continue
        prism(rect(c,bw,bd),G,G+ph,F[tp],(r.uniform(1.2,2.8),r.random(),.7,1))
        # shopfronts: bright band at the foot
        for (dx,dy,ww,ax) in ((0,-bd/2-.3,bw*.46,0),):light((c[0]+dx,c[1]+dy),G+4.5,ww*.8,2.6,(*(np.array([(3.4,1.6,.75),(3.2,1.1,1.4),(1.6,2.2,3.2),(3.2,2.4,1.5)][r.integers(4)])*r.uniform(.4,1.3)),1))
        for (cx,cy,fw,fd) in cells:
            W=bw*fw-r.uniform(4,9);D=bd*fd-r.uniform(4,8);q=c+np.array([cx*bw,cy*bd]);h=max(35,base*r.uniform(.62,1.28))
            if r.random()<.05 and 1300<y<2300:h=r.uniform(230,300);tall=1
            else:tall=0
            # keep the near rooftops under the hand and lantern
            lim=-(330/1758)*y if y<1000 else -(250/1758)*y if y<1700 else -(178/1758)*y
            lim=lim if not tall else -(125/1758)*y
            h=min(h,lim-G-r.uniform(0,45)) if G+h>lim else h
            if h<18 or near(rot(q[None])[0],max(W,D)*.55):continue
            top=G+h;kind=r.random();a=(r.lognormal(-.35,.75),r.random(),r.random(),1);dist=y
            if kind<.42 and min(W,D)>20:
                t=int(r.choice([0,2,4,8,10]));prism(cross(q,W/2,D/2,min(W,D)*.24),G+ph,top,F[t],a);roof(q,W*.55,D*.55,top,dist)
            elif kind<.62:
                t=int(r.choice([1,5,11,3,6]));z=G+ph;s=1.0
                for k in range(r.integers(1,4)):
                    z2=top if k==2 else z+(top-z)*r.uniform(.5,.8);prism(rect(q,W*s,D*s),z,z2,F[t],a);z=z2;s*=r.uniform(.72,.9)
                if z<top-2:prism(rect(q,W*s,D*s),z,top,F[t],a)
                roof(q,W*s,D*s,top,dist)
                if h>240:   # lit crown
                    for dy in(-1,1):light((q[0],q[1]+dy*D*s*.5),top+2,W*s*.5,2.2,(*(np.array([(2.5,3.2,5.0),(5,2.4,1.3),(4.6,1.6,3.4)][r.integers(3)])),1))
            elif kind<.72:
                m=20;th=np.linspace(0,2*np.pi,m,endpoint=False);P=rot(np.stack([W/2*np.sign(np.cos(th))*abs(np.cos(th))**.7,D/2*np.sign(np.sin(th))*abs(np.sin(th))**.7],1)+q);t=int(r.choice([1,5,11]));prism(P,G+ph,top,F[t],a);roof(q,W*.6,D*.6,top,dist)
            else:
                t=int(r.integers(0,12));prism(rect(q,W,D),G+ph,top,F[t],a);roof(q,W,D,top,dist)
            cnt+=1;TOW.append([*rot(q[None])[0],W,D,top,h,y])
            if r.random()<.16 and y<3600:   # signs and screens
                col=np.array([(5,.8,1.6),(1.0,3.0,5.0),(5,1.2,.5),(4.4,3.6,3.0),(3.6,.9,4.2),(5,2.6,.8)][r.integers(6)])*r.uniform(.5,1.3)
                sw,sh=(r.uniform(1.5,3),r.uniform(8,20)) if r.random()<.5 else (r.uniform(6,14),r.uniform(3,7))
                light((q[0]+r.uniform(-.3,.3)*W,q[1]-D/2-1.2),top-r.uniform(.03,.35)*h,sw,sh,(*col,.5))
# traffic and lamps along the streets
for c,y in streets:
    if y>3600 and r.random()<.5:continue
    for k in range(10):
        t=r.uniform(-.5,.5);hd=r.random()<.5
        col=(5.5,4.6,3.4,.25) if hd else (5.0,.45,.25,.25)
        light((c[0]+t*bw,c[1]+bd/2+sy*(.32 if hd else .68)),G+1.2,1.5,.5,col,horiz=True)
        light((c[0]+bw/2+sx*(.3 if hd else .7),c[1]+t*bd),G+1.2,.5,1.5,col,horiz=True)
    for k in(-.33,0,.33):
        light((c[0]+k*bw,c[1]+bd/2+1.5),G+9,1.1,.9,(8,4.0,1.5,1),horiz=True);light((c[0]+bw/2+1.5,c[1]+k*bd),G+9,.9,1.1,(8,4.0,1.5,1),horiz=True)
for a,b,h in BLV[2:]:
    a=np.array(a,float);b=np.array(b,float);L=np.linalg.norm(b-a);d=(b-a)/L;nn=np.array([-d[1],d[0]])
    for lane in(-.72,-.45,-.2,.2,.45,.72):
        u=0
        while u<L:
            u+=r.exponential(34)+9;c=a+d*u+nn*h*lane;col=(6,5.2,4.0,.25) if lane<0 else (5.5,.5,.28,.25);v=[[*(c-d*1.9-nn*.9),G+1.3],[*(c+d*1.9-nn*.9),G+1.3],[*(c+d*1.9+nn*.9),G+1.3],[*(c-d*1.9+nn*.9),G+1.3]];E.quads(v,[[0,0]]*4,col)
    for u in np.arange(0,L,26):
        for sd in(-1,1):
            c=a+d*u+nn*h*1.02*sd;E.quads([[c[0]-1,c[1]-1,G+11],[c[0]+1,c[1]-1,G+11],[c[0]+1,c[1]+1,G+11],[c[0]-1,c[1]+1,G+11]],[[0,0]]*4,(10,5.0,1.9,1));E.quads([[c[0]-.8,c[1],G+10],[c[0]+.8,c[1],G+10],[c[0]+.8,c[1],G+11.5],[c[0]-.8,c[1],G+11.5]],[[0,0]]*4,(10,5.0,1.9,1))
# promenade lamps along the water
for x in np.arange(2300,4700,21):
    y=shore(x)+34;E.quads([[x-1.3,y,G+6],[x+1.3,y,G+6],[x+1.3,y,G+9],[x-1.3,y,G+9]],[[0,0]]*4,(9,4.8,2.1,1))
# the far shore
for _ in range(3000):
    y=r.uniform(4750,7300);x=r.uniform(X0,X1)*y;d_=fbm(x/900,y/900,4.2,3);h=max(20,75+190*max(0,d_)+r.normal()*30);w=r.uniform(22,52);p=np.array([[-w,-w],[w,-w],[w,w],[-w,w]])/2+[x,y]
    prism(p,G,G+h,F[int(r.integers(0,12))],(r.uniform(.8,3.0),r.random(),0,1))
    if r.random()<.5:E.quads([[x-9,y-w,G+4],[x+9,y-w,G+4],[x+9,y-w,G+14],[x-9,y-w,G+14]],[[0,0]]*4,(*(np.array([(9,4.6,2.2),(8,3,3.4),(5,6,8)][r.integers(3)])*r.uniform(.5,2)),1))
# ferries
for _ in range(16):
    y=r.uniform(3150,4500);x=r.uniform(X0,X1)*y;E.quads([[x-22,y,G+3],[x+22,y,G+3],[x+22,y,G+9],[x-22,y,G+9]],[[0,0]]*4,(6,4,2.4,1))
# hills
nx,ny=420,90;xs=np.linspace(-13000,16000,nx);ys=np.linspace(7300,16000,ny);H=np.zeros((ny,nx))
for a,yy in enumerate(ys):
    for b,xx in enumerate(xs):
        e=min(1,(yy-7300)/3300);H[a,b]=G-5+e*(560*ridged(xx/5200+2.2,yy/5200,1.1,6)**1.7+90*fbm(xx/900,yy/900,3,4)+40)*1.18
XX,YY=np.meshgrid(xs,ys);i,j=np.meshgrid(np.arange(ny-1),np.arange(nx-1),indexing='ij');q=i*nx+j
hv=np.stack([XX,YY,H],-1).reshape(-1,3);hf=np.stack([q,q+1,q+nx+1,q+nx],-1).reshape(-1,4)
o={}
for k,a in enumerate(F+[R,E]):
    d=a.out();n=f'f{k}' if k<12 else('roof' if k==12 else 'lights')
    for q_,v_ in d.items():o[f'{n}_{q_}']=v_
np.savez('mesh/cityB.npz',tow=np.array(TOW),beac=np.array(BEAC),streets=np.array([[*a,b] for a,b in streets]),hv=hv,hf=hf,**o);print('towers',cnt,'quads',sum(a.n//4 for a in F+[R,E]))
