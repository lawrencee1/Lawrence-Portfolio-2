"""Pipes, rope, railing, chains, cables (head-local frame) and the monk and lantern (their own frames)."""
from sdf import *
import head as H
rng=np.random.default_rng(7)
def grad(p,e=.01):
    g=np.array([H.head(p[0]+e,p[1],p[2])-H.head(p[0]-e,p[1],p[2]),H.head(p[0],p[1]+e,p[2])-H.head(p[0],p[1]-e,p[2]),H.head(p[0],p[1],p[2]+e)-H.head(p[0],p[1],p[2]-e)])
    return g/np.linalg.norm(g)
def onskin(p,off=0.0):
    p=np.array(p,float)
    for _ in range(12):p=p-(H.head(*p)-off)*grad(p)*.9
    return p
def save(n,b):v,f,a=b.get();np.savez(f'mesh/{n}.npz',v=v,f=f,a=np.stack([a,a*0,a*0,a*0],1));print(n,len(v))
def ribbed(P,R,step=.014,seg=40,period=.075,amp=.085,seed=0,plain=.25,cone=1.0):
    r=np.random.default_rng(seed);P=np.asarray(P,float)
    c=catmull(P,400);L=np.linalg.norm(np.diff(c,axis=0),axis=1).sum();n=max(8,int(L/step));c=catmull(P,n);s=np.linspace(0,L,n)
    rad=R*np.ones(n)*np.linspace(1,cone,n)
    # sections: corrugated hose, smooth pipe, collars between
    x=0.0;mask=np.zeros(n);col=np.zeros(n)
    while x<L:
        ln=r.uniform(.5,1.5);k=r.random()>plain;i=(s>=x)&(s<x+ln);mask[i]=k
        col+=np.exp(-(np.abs(s-x)/(R*.33))**8);col+=.6*np.exp(-(np.abs(s-x-R*.62)/(R*.10))**8);x+=ln
    from scipy.ndimage import gaussian_filter1d as g1
    mask=g1(mask,3)
    w=np.abs(np.sin(np.pi*s/(period*R/.28)))**.55
    rad=rad*(1+amp*(w-.6)*mask*2*(1-np.clip(col,0,1)))+R*.13*np.clip(col,0,1)
    c+=np.stack([g1(r.normal(size=n),30) for _ in range(3)],1)*R*.35
    return tube(c,rad,seg,True)
def torus(R,r,m=16,k=8,sx=1.0):
    a=np.linspace(0,2*np.pi,m,endpoint=False);P=np.stack([R*np.cos(a)*sx,R*np.sin(a),0*a],1)
    b=np.linspace(0,2*np.pi,k,endpoint=False);nx=np.stack([np.cos(a),np.sin(a),0*a],1)
    V=(P[:,None]+r*(np.cos(b)[None,:,None]*nx[:,None]+np.sin(b)[None,:,None]*np.array([0,0,1.])[None,None])).reshape(-1,3)
    i,j=np.meshgrid(np.arange(m),np.arange(k),indexing='ij');i2=(i+1)%m;j2=(j+1)%k
    F=np.stack([i*k+j,i2*k+j,i2*k+j2,i*k+j2],-1).reshape(-1,4)
    return V,np.concatenate([F[:,[0,1,2]],F[:,[0,2,3]]])
def frame(t,roll=0.0):
    t=t/np.linalg.norm(t);u=np.array([0,0,1.]) if abs(t[2])<.95 else np.array([1.,0,0])
    a=np.cross(t,u);a/=np.linalg.norm(a);b=np.cross(t,a)
    return np.stack([t,np.cos(roll)*a+np.sin(roll)*b,-np.sin(roll)*a+np.cos(roll)*b],1)
def catenary(a,b,sag,n=60):
    a,b=np.array(a,float),np.array(b,float);t=np.linspace(0,1,n)[:,None];p=a*(1-t)+b*t;p[:,2]-=(4*t*(1-t))[:,0]*sag;return p
def chainlinks(bag,P,size,val=0.0):
    P=np.asarray(P);s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))];n=int(s[-1]/(size*1.55))
    V,F=torus(size*.62,size*.15,18,8,1.55)
    for i in range(n+1):
        q=np.array([np.interp(i/n*s[-1],s,P[:,k]) for k in range(3)]);q2=np.array([np.interp(min(1,(i+.3)/n)*s[-1],s,P[:,k]) for k in range(3)]);q0=np.array([np.interp(max(0,(i-.3)/n)*s[-1],s,P[:,k]) for k in range(3)])
        bag.add(V@frame(q2-q0,(i%2)*np.pi/2+.15).T+q,F,val)
def boxm(c,h):
    s=np.array([[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],float)
    f=np.array([[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]])
    return s*np.array(h)+np.array(c),f
# ---------- pipes -----------------------------------------------------------
def pipes():
    b=Bag();q=0
    def go(P,R,**k):
        nonlocal q;q+=1
        v,f=ribbed(P,R,seed=q,**k);b.add(v,f,rng.random())
        return v
    def plug(p,off,R):
        """end a pipe in the skin at p"""
        s=onskin(p);g=grad(s);v,f=tube(np.array([s-g*.1,s+g*.05,s+g*.05,s+g*.13,s+g*.13]),np.array([1.38,1.38,1.26,1.26,1.0])*R,40);b.add(v,f,.5);return s,g
    # hoses that plug into the side of the face (near side is y<0)
    into=[((1.42,-1.6,1.72),.21,(-1.6,-2.7,2.55),(.2,-2.75,2.35)),((1.05,-1.9,.92),.24,(-2.6,-2.7,1.9),(-.5,-2.95,1.55)),
          ((.30,-2.0,.05),.30,(-3.0,-2.5,.9),(-1.2,-3.0,.55)),((.30,-1.95,-1.0),.28,(-3.2,-2.4,-.3),(-1.3,-2.95,-.55)),
          ((.75,-1.75,-1.85),.17,(-2.7,-2.4,-1.2),(-.8,-2.7,-1.55)),((-.35,-2.0,.75),.20,(-3.0,-2.3,2.0),(-1.4,-2.7,1.5)),
          ((.62,-1.95,1.62),.13,(-1.8,-2.6,2.9),(-.4,-2.75,2.45))]
    for p,R,a,m in into:
        s,g=plug(p,0,R);P=[a,m,s+g*(.55+R)+np.array([-.18,0,.10]),s+g*.10]
        a_=np.array(P[0]);P=[a_+np.array([-1.0,.8,-9.5]),a_+np.array([-1.1,.6,-5.0]),a_+np.array([-1.0,.3,-1.9]),a_+np.array([-.35,.05,-.30])]+P[1:]
        go(P,R,step=.016)
    # the mass at the back: long hoses falling from under the hat
    for i in range(34):
        t=i/33;ang=np.pi*(.60+.62*rng.random());R=rng.uniform(.17,.36)
        x0=.3+2.75*np.cos(ang);y0=-abs(2.15*np.sin(ang)) if rng.random()<.8 else abs(2.1*np.sin(ang))
        z0=rng.uniform(1.6,2.5);out=rng.uniform(.25,.9)
        sg=np.sign(y0);back=rng.uniform(.5,2.4)
        P=[(x0+.3,y0*.8,z0+.3),(x0-.35,y0+sg*out*.6,z0-.15),(x0-.55-back*.3,y0+sg*out,z0-1.4-rng.random()),(x0-.4-back*.7,y0+sg*out*.8,z0-3.0-rng.random()),(x0-.9-back,y0*.9,z0-4.6-rng.random()),(x0-1.3-back*1.15,y0*.8,z0-6.8-rng.random()),(x0-1.5-back*1.2,y0*.75,z0-11.5)]
        go(P,R,step=.019,seg=32)
    # neck: a bundle dropping away under the jaw
    for i in range(14):
        a=rng.uniform(0,2*np.pi);R=rng.uniform(.13,.30);x0=-.8+1.15*np.cos(a);y0=1.15*np.sin(a)
        P=[(x0,y0,-2.2),(x0*1.05,y0*1.1,-3.1),(x0-.3,y0*1.15,-4.4),(x0-1.1,y0*1.1,-6.0),(x0-1.9,y0,-9.0)]
        go(P,R,step=.019,seg=32)
    # the moustache hose, lying on the cheek
    pts=[(2.55,-.62,-.62),(2.25,-1.02,-.42),(1.85,-1.45,-.52),(1.3,-1.75,-.62),(.7,-1.9,-.95),(.25,-1.95,-1.6),(.0,-1.8,-2.3)]
    P=[onskin(p,.085) for p in pts];go(P,.088,step=.008,seg=28,period=.10,plain=.15)
    P=[onskin(p,.05) for p in [(2.0,-1.35,1.95),(1.75,-1.72,1.35),(1.35,-1.9,.7),(1.1,-1.95,.1),(.85,-1.9,-.4)]];go(P,.045,step=.008,seg=20,plain=.9)
    P=[onskin(p,.03) for p in [(1.45,-1.6,2.1),(1.1,-1.95,1.5),(.75,-2.05,.6),(.55,-2.05,-.3),(.6,-1.95,-1.0)]];go(P,.03,step=.008,seg=16,plain=1)
    # coils and stacks on top of the hat (hat frame is handled below, so work in head space)
    for k in range(4):
        a=np.linspace(0,2*np.pi,40);r=1.75-.28*k;P=np.stack([-1.05+r*np.cos(a),r*.82*np.sin(a),5.15+.36*k+.06*np.sin(3*a+k)],1);v,f=ribbed(P,.27,seed=90+k,plain=.4,seg=36);b.add(v,f,.35+.1*k)
    for k,(x,y,h,R) in enumerate([(-2.3,-.7,2.6,.16),(-1.9,-.3,3.6,.11),(-2.75,.2,2.0,.2),(.55,.5,1.1,.09)]):
        go([(x,y,4.6),(x,y,4.6+h*.5),(x+.02,y,4.6+h)],R,plain=.8)
    save('pipes',b)
# ---------- rope, railing, grating (hat frame: base z=0) ---------------------
def rope():
    b=Bag();n=1500;a=np.linspace(0,2*np.pi,n)
    for s in range(2):
        tw=a*26+s*np.pi;r=.155
        cx,cy=3.10*np.cos(a),2.50*np.sin(a);nx,ny=np.cos(a),np.sin(a)
        P=np.stack([cx+nx*r*np.cos(tw),cy+ny*r*np.cos(tw),-.05+r*np.sin(tw)+.02*np.sin(3*a)],1)
        v,f=tube(P,.205,60,False)
        th=np.tile(np.arange(60)/60*2*np.pi,n);u=np.repeat(a*2.8/.10,60)
        c=np.repeat(P,60,0);d=np.abs(np.sin(th*7+u*2.2))**.6;v=c+(v-c)*(.90+.12*d)[:,None]*(1+.03*np.sin(u*9+th*31))[:,None]
        b.add(v,f,.5+.3*s)
    # loose fibres
    for i in range(260):
        t=rng.uniform(0,2*np.pi);l=rng.uniform(.05,.19);p=np.array([3.30*np.cos(t),2.70*np.sin(t),rng.uniform(-.25,.1)])
        dr=np.array([np.cos(t)*rng.uniform(0,.6),np.sin(t)*rng.uniform(0,.6),-1.])+rng.normal(size=3)*.35
        v,f=tube(catmull([p,p+dr*l*.5,p+dr*l+np.array([0,0,-.05])],6),np.linspace(.007,.002,6),5);b.add(v,f,.9)
    save('rope',b)
    b=Bag()
    # railing
    top=2.61;m=64
    for i in range(m):
        t=2*np.pi*i/m;p=np.array([2.93*np.cos(t),2.33*np.sin(t),top]);w=np.array([rng.normal()*.015,rng.normal()*.015,.80])
        v,f=tube([p,p+w*.5,p+w],.026 if i%4 else .040,10);b.add(v,f,.3)
    a=np.linspace(0,2*np.pi,400)
    for z,r in((.80,.036),(.42,.018),(.12,.018)):
        v,f=tube(np.stack([2.93*np.cos(a),2.33*np.sin(a),top+z+.012*np.sin(a*5)],1),r,12,False);b.add(v,f,.3)
    # grating over the near-left of the drum
    for t in np.linspace(np.pi*1.04,np.pi*1.40,58):
        p=np.array([3.10*np.cos(t),2.50*np.sin(t),.80]);v,f=tube([p,p+np.array([0,0,.8]),p+np.array([0,0,1.55])],.013,6);b.add(v,f,.6)
    a=np.linspace(np.pi*1.035,np.pi*1.405,80)
    for z in np.linspace(.80,2.35,26):
        v,f=tube(np.stack([3.10*np.cos(a),2.50*np.sin(a),0*a+z],1),.012 if 0<(z-.8)<1.5 else .04,6);b.add(v,f,.6)
    # an old spear in the front of the drum
    p=np.array([2.55,-1.45,1.35]);d=np.array([.62,-.30,.95]);d/=np.linalg.norm(d)
    v,f=tube([p-d*.2,p+d*.7,p+d*1.35],[.028,.026,.022],10);b.add(v,f,.9)
    v,f=tube([p+d*.72,p+d*.80,p+d*.95],[.05,.075,.01],8);b.add(v,f,.2)
    for s in(-1,1):
        e=np.cross(d,[0,1,0])*s;v,f=tube([p+d*.55,p+d*.62+e*.10,p+d*.80+e*.16],[.018,.016,.004],6);b.add(v,f,.9)
    save('iron',b)
# ---------- chains and cables (head frame) ------------------------------------
def chains():
    b=Bag()
    ring=onskin((2.72,-.50,-.72),.0)+np.array([.02,-.06,-.10])
    V,F=torus(.13,.022,40,10);b.add(V@frame(np.array([.3,1,0]),.0)[:,[1,2,0]].T+ring if False else V[:,[0,2,1]]+ring,F,.2)
    lo=ring+np.array([0,-.02,-.13])
    chainlinks(b,catenary(lo,(3.30,-.42,-2.32),.10),.036);chainlinks(b,catenary(lo+np.array([0,0,.0]),(2.62,-.50,-1.92),.05),.030)
    # a beaded charm part-way
    for (x,y,z,r) in ((2.80,-.50,-1.30,.05),(2.80,-.50,-1.40,.035)):
        v,f=tube([(x,y,z-r),(x,y,z-r*.6),(x,y,z),(x,y,z+r*.6),(x,y,z+r)],[.002,r*.8,r,r*.8,.002],16);b.add(v,f,.1)
    # loops from the lip and jaw to the underside of the tongue
    for a_,c,s,r in(((1.75,-.95,-2.55),(3.35,-.40,-2.62),.62,.020),((1.55,-1.05,-2.7),(3.2,-.35,-2.70),.80,.026),((1.9,-.7,-2.7),(3.0,-.3,-2.45),.38,.016)):
        v,f=tube(catenary(a_,c,s),r,10);b.add(v,f,.8)
    p=catenary((1.55,-1.05,-2.7),(3.2,-.35,-2.70),.80)[38];chainlinks(b,[p,p-np.array([0,0,.28])],.03)
    save('chains',b)
    b=Bag()
    # slack cables under the jaw, running back out of frame
    for i in range(15):
        x=rng.uniform(-.6,1.3);y=-rng.uniform(.4,1.35);z=-2.75-.3*rng.random()
        e=(x-rng.uniform(1.2,5.0),y-rng.uniform(-.2,.9),rng.uniform(-3.4,-1.6));v,f=tube(catenary((x,y,z),e,rng.uniform(.5,1.9)),rng.uniform(.012,.032),10);b.add(v,f,.8)
    save('cables',b)
# ---------- monk (origin at the seat, facing +X, 1:1 metres) -------------------
@njit(**J)
def monk(x,y,z):
    f=.5+.5*math.sin(17*math.atan2(y+.02,x+.12)+5*noise(x*4,y*4,z*2.2)+z*3)
    fold=.020*f*min(1.0,max(0.0,(.62-z)*1.7))+.010*noise(x*13,y*13,z*7)
    # torso, leaning a little forward
    d=ell(x,y,z,-.03,0,.20,.215,.235,.30)
    d=smin(d,ell(x,y,z,.03,0,.48,.150,.215,.20),.14)
    for s in(-1,1):
        d=smin(d,cap(x,y,z,.03,s*.17,.58,.10,s*.27,.31,.078,.080),.07)
        d=smin(d,cap(x,y,z,.10,s*.27,.31,.33,s*.10,.20,.080,.062),.06)
        d=smin(d,cap(x,y,z,-.02,s*.10,.05,.40,s*.13,.07,.125,.105),.12)
        d=smin(d,cap(x,y,z,.40,s*.13,.07,.44+.05*s,s*.14,-.24,.110,.105),.10)
    # skirt of the robe spreading over the edge
    d=smin(d,ell(x,y,z,-.12,0,.02,.36,.36,.10),.16)
    d=smin(d,cap(x,y,z,.42,0,.02,.50,0,-.26,.13,.15),.10)
    d=smax(d,-(z+.36+.05*math.sin(x*23+y*17)),.02)
    d-=fold
    # sleeve openings and cowl
    d=smin(d,ell(x,y,z,.045,0,.655,.105,.125,.07),.06)
    # head, bowed, long wet hair
    h=ell(x,y,z,.105,0,.800,.098,.078,.118)
    h=smin(h,ell(x,y,z,.150,0,.745,.055,.052,.060),.04)
    h=smin(h,ell(x,y,z,.190,0,.790,.026,.016,.030),.02)
    hr=ell(x,y,z,.075,0,.835,.115,.098,.108)
    hr=smin(hr,ell(x,y,z,-.005,0,.70,.080,.105,.170),.06)
    hr-=.007*math.sin(60*math.atan2(y,x-.05)+6*noise(x*20,y*20,z*4))
    hr=smax(hr,(x-.150)+.25*(.80-z),.02)
    return min(smin(d,hr,.02),h)
@njit(parallel=True,**J)
def evm(lo,h,nx,ny,nz):
    o=np.empty((nx,ny,nz),np.float32)
    for i in prange(nx):
        for j in range(ny):
            for k in range(nz):o[i,j,k]=monk(lo[0]+i*h,lo[1]+j*h,lo[2]+k*h)
    return o
def monkm():
    h=.0055;lo=(-.60,-.50,-.45);n=[int(q/h) for q in(1.35,1.0,1.45)]
    v,f=mesh(evm(np.array(lo),h,*n),lo,h);m=np.zeros(len(v),np.float32)
    # 1 = hair and skin
    hd=(v[:,2]>.60)&(np.hypot(v[:,0]-.06,v[:,1])<.17);m[hd]=.5;m[hd&(v[:,0]>.12+.25*(.80-v[:,2]))]=1
    b=Bag();b.add(v,f);b.a=[m]
    # feet in straw sandals
    for s,x in((-1,.45),(1,.50)):
        P=np.array([(x-.02,s*.14,-.28),(x,s*.14,-.44),(x+.02,s*.14,-.475),(x+.12,s*.145,-.50),(x+.19,s*.15,-.515)]);v2,f2=tube(catmull(P,30),np.interp(np.linspace(0,1,30),[0,.45,.6,.85,1],[.045,.036,.042,.036,.015]),18);b.add(v2,f2,1.)
        v2,f2=boxm((x+.075,s*.145,-.548),(.125,.045,.010));b.add(v2,f2,.2)
    save('monk',b)
# ---------- lantern (origin at the hook, hangs along -Z) ------------------------
def lantern():
    n=700;t=np.linspace(0,1,n);z=-.42-1.02*t
    prof=.335*(1-np.abs(2*t-1)**3.2*.42);k=17
    rib=np.abs(np.sin(np.pi*t*k))**.8;r=prof*(.945+.055*rib)
    v,f=tube(np.stack([0*t,0*t,z],1),r,96,False);q=np.repeat(rib,96);np.savez('mesh/lan_paper.npz',v=v,f=f,a=np.stack([q,np.repeat(t,96),q*0,q*0],1))
    b=Bag()
    for i in range(k+1):
        ti=i/k;R=.335*(1-abs(2*ti-1)**3.2*.42)*.949;V,F=torus(R,.0065,96,8);b.add(V+np.array([0,0,-.42-1.02*ti]),F,.0)
    for z0,s in((-.42,1),(-1.44,-1)):
        P=[(0,0,z0-s*.03),(0,0,z0+s*.0),(0,0,z0+s*.0),(0,0,z0+s*.07),(0,0,z0+s*.075),(0,0,z0+s*.12),(0,0,z0+s*.125),(0,0,z0+s*.155)]
        v,f=tube(P,[.215,.225,.232,.235,.205,.200,.150,.14],64,True);b.add(v,f,.5)
    v,f=tube([(0,0,-.27),(0,0,-.18),(0,0,-.14)],[.02,.02,.012],12);b.add(v,f,.2);chainlinks(b,[(0,0,-.15),(0,0,.02)],.032,.2)
    # tassels
    for k2,(x,y,l) in enumerate(((0,0,.42),(-.15,.06,.36),(.13,-.08,.30),(.10,.10,.38))):
        c=[(x,y,-1.55),(x*1.05,y,-1.55-l*.45)];v,f=tube(c,.007,8);b.add(v,f,.2)
        for j,(dz,R) in enumerate(((.46,.030),(.56,.022))):
            zz=-1.55-l*dz;v,f=tube([(x*1.05,y,zz+R),(x*1.05,y,zz+R*.5),(x*1.05,y,zz),(x*1.05,y,zz-R*.5),(x*1.05,y,zz-R)],[.004,R*.85,R,R*.85,.004],16);b.add(v,f,.2)
        for h_ in range(60):
            a=rng.uniform(0,6.28);r0=rng.uniform(0,.018);p=np.array([x*1.05+r0*np.cos(a),y+r0*np.sin(a),-1.55-l*.62]);e=p+np.array([r0*np.cos(a)*1.2,r0*np.sin(a)*1.2,-l*rng.uniform(.38,.46)]);v,f=tube([p,(p+e)/2,e],.0022,4);b.add(v,f,.8)
    save('lan_frame',b)
if __name__=='__main__':
    import sys
    for w in sys.argv[1:]:globals()[w]()
