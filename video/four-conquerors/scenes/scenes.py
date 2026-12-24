from assets import *;from studio import setup,camera,area
import time,sys
RAD=math.radians
HAZES=dict(s01=dict(near=55,far=200),s09=dict(near=10,far=80,color='#1c3354',strength=.5,mx=.85),s03=dict(color='#e8c39a'),s08=dict(color='#e6c8ae'),s10=dict(color='#ead0b0'),s02=dict(near=18,far=80,color='#cddccf',mx=.8))
def base(W,Hh,sm,out,exp=0,haze=None,**sk):
    reset();HZ.update(near=26,far=150,color='#c9d6dd',mx=.72,strength=.95);HZ.update(haze or {});HZ.update(HAZES.get(sys.argv[1],{}));setup(W,Hh,sm,out,exposure=exp);sky(**sk)
def trees(pts,A,B=None):
    for i,(x,y,s) in enumerate(pts):inst(B if B and i%2 else A,(x,y,H(x,y)-.05),i*1.7,s)
def ring(c,n,r0,r1,arc,seed=3,s=(1.1,1.9),sx=1.3,avoid=None):
    rnd=random.Random(seed)
    for i in range(n):
        a=rnd.uniform(*arc);d=rnd.uniform(r0,r1);x,y=d*math.cos(a)*sx,d*math.sin(a)
        if avoid and avoid(x,y):continue
        inst(c,(x,y,H(x,y)-.1),rnd.uniform(0,6),rnd.uniform(*s))
def rocks(pts):
    r=rock()
    for x,y,s in pts:inst(r,(x,y,H(x,y)),x*3,s)
def snowfall(cam,n=700,seed=1,near=2,far=16,r=.018,look=None):
    rnd=random.Random(seed);m=mat('flake','#ffffff',rough=.5,emit=.5);bm=bmesh.new();C=cam.matrix_basis
    for i in range(n):
        d=rnd.uniform(near,far);p=C@V(rnd.uniform(-.62,.62)*d,rnd.uniform(-.36,.36)*d,-d);bmesh.ops.create_icosphere(bm,subdivisions=2,radius=r*rnd.uniform(.45,1.2)*min(1,.35+d/7),matrix=Matrix.Translation(p)@Matrix.Rotation(.3,4,'Y')@Matrix.Diagonal((1,1,1.35,1)))
    from_bm(bm,m,smooth=180)
def bamboo(pts,seed=1):
    old=CUR[0];c=coll('bam');CUR[0]=c;rnd=random.Random(seed);g=hz(mat('bamb','#5f8f3a',rough=.4,coat=.3));l=hz(mat('baml','#7aa845',rough=.6))
    for k in range(5):
        x,y=rnd.uniform(-.35,.35),rnd.uniform(-.35,.35);h=rnd.uniform(3.6,5.4);le=rnd.uniform(-.09,.09)
        for j in range(10):z=j*h/10;between(g,(x+le*z*z*.3,y,z),(x+le*(z+h/10)**2*.3,y,z+h/10-.015),.045,.04,seg=10,bevel=0);torus(g,.045,.008,(x+le*z*z*.3,y,z),seg=12,ms=5)
        bm=bmesh.new()
        for j in range(70):
            z=h*rnd.uniform(.4,1.05);a=rnd.uniform(0,6.28);d=rnd.uniform(.05,.55);p=V(x+le*z*z*.3+d*math.cos(a),y+d*math.sin(a),z-.2*d);q=Euler((rnd.uniform(-.5,.5),rnd.uniform(.2,.9),a)).to_matrix();bm.faces.new([bm.verts.new(p+q@V(*v)) for v in((0,0,0),(.12,.03,0),(.34,0,-.03),(.12,-.03,0))])
        from_bm(bm,l,smooth=0)
    CUR[0]=old
    for i,(x,y,s) in enumerate(pts):inst(c,(x,y,H(x,y)),i*1.3,s)
def bread(loc,rz=0,s=1,parent=None):
    m=mat('crust','#b5712d',rough=.55,vary=.35,bscale=6,coat=.15);d=mat('crumb','#ecd09a',rough=.8);e=empty('br',loc,(0,0,rz),parent,s);ball(m,.16,(0,0,.09),(2.0,.85,.72),e,seg=28)
    for i in(-1,0,1):tube(d,[(i*.13-.03,-.09,.185),(i*.13,0,.208),(i*.13+.03,.09,.185)],.016,e,taper=[.4,1,.4])
def tableprop(loc,w=2.4,d=1.4,h=.62):
    wd=mat('tablew','#5a3018',rough=.35,coat=.6,vary=.3,bscale=3);box(wd,(w,d,.08),(loc[0],loc[1],loc[2]+h),bevel=.02);box(GOLD(),(w+.02,d+.02,.02),(loc[0],loc[1],loc[2]+h-.04),bevel=.004)
    for x in(-1,1):
        for y in(-1,1):box(wd,(.09,.09,h),(loc[0]+x*(w/2-.1),loc[1]+y*(d/2-.1),loc[2]+h/2),bevel=.015)
def cup(loc,full=True,s=1):
    c=mat('celadon','#9fc7ae',rough=.2,coat=1);lathe(c,[(0,.0),(.05,.0),(.055,.02),(.095,.06),(.115,.13),(.106,.13),(.085,.065),(0,.045)],loc,scale=(s,)*3,seg=32)
    if full:cyl(mat('tea','#8a5a1e',rough=.08,coat=1),.1*s,.1*s,.004,(loc[0],loc[1],loc[2]+.105*s),bevel=0,seg=28)
def teapot(loc,rz=0,s=1):
    e=empty('pot',loc,(0,0,rz),scale=s);c=mat('celadon','#9fc7ae',rough=.2,coat=1);lathe(c,[(0,0),(.12,0),(.20,.08),(.21,.17),(.14,.26),(.09,.28),(.10,.30),(.03,.33),(.045,.37),(0,.40)],parent=e,seg=36);tube(c,[(.18,0,.10),(.30,0,.14),(.34,0,.27)],.032,e,taper=[1.3,1,.7]);tube(BRONZE(),[(-.12,0,.28),(-.10,0,.48),(.10,0,.48),(.12,0,.28)],.015,e)
#################################################################### scenes
def s01():
    terrain();goldhill((1.0,36,-.3),R=17,Hh=17);mountains(R=110,arc=(.2,pi-.2),n=20)
    grass((0,2,0),12,9,12000,height=.11,avoid=[(-3.1,0,.9),(-1.05,0,.8),(1.05,0,.8),(3.1,0,.8)]);grass((0,-5.8,0),4.5,1.8,3500,height=.12,seed=5);grass((0,15,0),24,8,8000,height=.24,seed=9)
    t1=tree('t1',seed=1);t2=tree('t2',leaf='#5c9133',leaf2='#8ab545',seed=4,h=3.6);c1=conifer('c1');b1=bush()
    trees([(-9.5,12,1.35),(-15,18,1.6),(11.2,13,1.4),(17,19,1.7),(20,29,2.0),(-19,28,1.9),(-27,38,2.2),(27,40,2.3)],t1,t2);ring(c1,46,34,70,(.1,pi-.1),avoid=lambda x,y:abs(x-1)<21 and 16<y<58)
    for x,y,s in[(-5.6,5,1),(-2.2,9.5,1.1),(5.6,6,1.1),(7.6,4,.9),(3,10.5,1.2),(-9,6,1.3)]:inst(b1,(x,y,H(x,y)-.05),x,s)
    rocks([(-4.4,3.4,.6),(4.7,2.6,.45),(-6.5,1,.5),(6.6,.6,.7),(1.9,7,.9)])
    suntzu(loc=(-3.1,0,0),rz=.18);genghis(loc=(-1.05,0,0),rz=.06);alexander(loc=(1.08,0,0),rz=-.06);napoleon(loc=(3.1,0,0),rz=-.2);area((-6,-8,3.5),(0,0,1.2),5,240,'#ffe8c8');camera((0,-10.4,1.25),(0,0,1.85),lens=36,fstop=5,focus=(0,-.2,1.4))
def s02():
    terrain(m=groundmat('gA','#476f34','#7a9450','#6f6a4c',dirt=.6));inst(castle_suntzu(),(2.6,13,H(2.6,13)-.1),-.32,1.05);mountains(R=70,arc=(.3,pi-.3),n=18,h=(20,40),col='#5f7f7a',snow=0);grass((0,1,0),9,8,9000,height=.12,cols=('#4b7a30','#6f9a45','#3b6428'),avoid=[(-1.5,0,.9)])
    bamboo([(-5.2,2.5,1),(-6.4,4.5,1.1),(-4.6,5.2,1),(-7.6,2.0,1),(-6.2,7.5,1.2),(6.6,1.6,1),(7.8,3.6,1.1),(8.6,1.5,1)]);rocks([(-3.4,2,.7),(1.8,1.4,.5),(4.2,2.4,.8)])
    suntzu('calm',(-1.5,0,0),.22);paper_crane(None,(-.1,-.9,2.35),(0,0,1.1),1.2);paper_crane(None,(1.4,.6,2.9),(0,.2,.7),1.1);paper_crane(None,(2.7,2.2,3.5),(0,0,.4),1.1);camera((.35,-6.6,1.15),(.35,0,1.75),lens=33,fstop=4,focus=(-1.5,-.2,1.6));area((-5,-5,4),(-1.5,0,1.3),4,160,'#fff2dc')
def s03():
    gm=groundmat('gB','#a08a3e','#c2a650','#8a6a42',dirt=.6);terrain(m=gm);inst(castle_genghis(),(-2.6,13,H(-2.6,13)-.05),.25,1.05);mountains(R=95,arc=(.2,pi-.2),n=18,h=(9,20),col='#8b7a6a',snow=.2);grass((0,1,0),10,8,11000,height=.17,cols=('#b89a45','#d2b85f','#94813a'),avoid=[(1.4,0,.9)]);grass((0,9,0),16,5,5000,height=.24,seed=4,cols=('#b89a45','#d2b85f','#94813a'))
    genghis('calm',(1.4,0,0),-.2);h=horse('genghis',0);inst(h,(3.9,2.4,H(3.9,2.4)),-.9,1.35);inst(horse('napoleon',0),(-5.6,4.4,H(-5.6,4.4)),.8,1.25);rocks([(-3.4,1.6,.5),(5.4,1.2,.6)]);area((6,-5,3),(1.4,0,1.3),4,260,'#ffc58a');camera((-.35,-6.6,.95),(-.25,0,1.75),lens=33,fstop=4,focus=(1.4,-.2,1.6))
def s04():
    terrain(m=groundmat('gC','#6f8a3a','#a3a552','#b79a68',dirt=.5));inst(castle_alexander(),(3.2,13.5,H(3.2,13.5)-.1),-.28,1.08);mountains(R=95,arc=(.2,pi-.2),n=16,h=(12,26),col='#a08f78',snow=.15);grass((0,1,0),9,8,7000,height=.12,cols=('#7f9a42','#a8ad58','#5f7f34'),avoid=[(-1.3,0,.9),(.9,.6,1)])
    cy=conifer('cyp',col='#2f5a34',h=3.6)
    for x,y,s in[(-5,5,1),(-6.4,7,1.2),(-8,6,1.1),(-9.8,9,1.3),(9.5,6,1.1),(11,8,1.2)]:inst(cy,(x,y,H(x,y)-.1),x,(s*.55,s*.55,s*1.25))
    trees([(-12,14,1.3),(14,13,1.3)],tree('ol',leaf='#7d9058',leaf2='#a3b07a',seed=6));alexander('calm',(-1.35,0,0),.12);inst(horse('alexander',0),(.85,1.25,0),.55,1.45);rocks([(-3.4,2,.6),(4,2.4,.6)]);area((-5,-5,4),(-1.3,0,1.3),4,200,'#fff2dc');camera((.3,-6.9,1.05),(.35,0,1.8),lens=33,fstop=4,focus=(-1.35,-.2,1.6))
def s05():
    terrain();inst(castle_napoleon(),(-2.8,14.5,H(-2.8,14.5)-.05),.22,1.05);mountains(R=100,arc=(.2,pi-.2),n=16,h=(9,20),col='#7d8a83',snow=0);grass((0,1,0),9,8,8000,height=.10,avoid=[(1.2,0,.9),(3.2,.6,1.4),(-1.2,-.4,1)])
    trees([(-9,8,1.2),(-12,11,1.4),(9,9,1.3),(12,12,1.4)],tree('t1',seed=1),tree('t2',leaf='#5c9133',leaf2='#8ab545',seed=4,h=3.6));napoleon('calm',(1.25,0,0),-.15);cannon(None,(3.3,.7,0),-.45,1.5)
    wd=mat('crate','#9a6d3c',rough=.7,vary=.3);box(wd,(1.3,.8,.5),(-1.35,-.2,.25),(0,0,.2),bevel=.02)
    for i in range(3):
        for j in range(2):bread((-1.72+.36*i-.05*j,-.42+.38*j+.07*i,.5),1.6+.1*i,1.05)
    for i in range(2):bread((-1.55+.38*i,-.22+.04*i,.66),1.4+.3*i,1.05)
    bread((-.55,-1.0,0),.3,1.05);area((5,-5,4),(1.2,0,1.3),4,200,'#fff2dc');camera((-.2,-6.9,1.1),(-.1,0,1.72),lens=33,fstop=4,focus=(1.25,-.2,1.6))
def island(S=34,sm=0):
    def fn(x,y):
        d=math.hypot(x,y);riv=abs(x*.35+y+3.4*math.sin(x*.16)+.0);corner=min(math.hypot(x-a*22,y-b*22) for a in(-1,1) for b in(-1,1));k=min(1,max(0,corner-8)/6);z=.55*k*(fbm(V(x*.09,y*.09,3),4)+.4)
        return z
    bm=bmesh.new();n=130;g=[[bm.verts.new((( i/n*2-1)*S,(j/n*2-1)*S,fn((i/n*2-1)*S,(j/n*2-1)*S))) for i in range(n+1)] for j in range(n+1)]
    for j in range(n):
        for i in range(n):bm.faces.new((g[j][i],g[j][i+1],g[j+1][i+1],g[j+1][i]))
    edge=[g[0][i] for i in range(n+1)]+[g[j][n] for j in range(1,n+1)]+[g[n][i] for i in range(n-1,-1,-1)]+[g[j][0] for j in range(n-1,0,-1)];lo=[bm.verts.new((v.co.x,v.co.y,-3+.4*fbm(v.co*.2,3))) for v in edge]
    for i in range(len(edge)):f=bm.faces.new((edge[i],lo[i],lo[(i+1)%len(lo)],edge[(i+1)%len(edge)]));f.material_index=1
    from_bm(bm,[groundmat('gI','#5c8a34','#8aa347','#8a6a42',dirt=.63),mat('earth','#6b4a30',rough=1,bump=1,bscale=2,vary=.45)],smooth=60);return fn
def ribbon(m,pts,w,fn,dz=.10):
    bm=bmesh.new();L=[];n=len(pts)
    for i,p in enumerate(pts):
        a=Vector(pts[max(0,i-1)]);b=Vector(pts[min(n-1,i+1)]);d=(b-a).normalized();q=Vector((-d.y,d.x))*w/2
        L.append([bm.verts.new((p[0]+q.x*s,p[1]+q.y*s,fn(p[0]+q.x*s,p[1]+q.y*s)+dz)) for s in(-1,-.4,.4,1)])
    for a,b in zip(L,L[1:]):
        for k in range(3):bm.faces.new((a[k],a[k+1],b[k+1],b[k]))
    from_bm(bm,m,smooth=180)
def s06():
    HZ['mx']=0;fn=island();w=mat('tablet','#5c4020',rough=.35,coat=.5,vary=.4,bscale=.25);box(w,(150,150,1),(0,0,-3.6),bevel=0);road=mat('road','#c4a673',rough=1,vary=.25,bscale=2);C={'suntzu':(21,21),'genghis':(-21,21),'alexander':(-21,-19),'napoleon':(21,-19)}
    for k,(x,y) in C.items():
        inst(CASTLE[k](),(x,y,fn(x,y)),{'suntzu':-.5,'genghis':.5,'alexander':.75,'napoleon':-.75}[k],1.25);n=70;pts=[];
        for i in range(n+1):t=i/n;pts.append((x*(1-t)*.72+x/abs(x)*6*t+1.2*math.sin(t*7+x),y*(1-t)*.72+y/abs(y)*6*t+1.0*math.sin(t*6+y)))
        ribbon(road,pts,1.5,fn)
    for a,b in(('suntzu','genghis'),('genghis','alexander'),('alexander','napoleon'),('napoleon','suntzu')):
        A,B=Vector(C[a]),Vector(C[b]);d=(B-A).normalized();q=Vector((-d.y,d.x));ribbon(road,[tuple(A+(B-A)*(.24+.52*i/90)+q*1.3*math.sin(i/90*9)) for i in range(91)],1.3,fn)
    goldhill((0,0,-.2),R=7.6,Hh=10.5,shards=70);t1=tree('t1',seed=1,leaves=2500);t2=tree('t2',leaf='#5c9133',leaf2='#8ab545',seed=4,h=3.6,leaves=2500);c1=conifer('c1');rnd=random.Random(6);N=0
    while N<130:
        x,y=rnd.uniform(-32,32),rnd.uniform(-32,32)
        if math.hypot(x,y)<9.5 or min(math.hypot(x-a,y-b) for a,b in C.values())<11.5 or fbm(V(x*.09,y*.09,8),3)<-.02:continue
        if abs(abs(x)-abs(y))<3.2 or min(abs(abs(x)-21),abs(abs(y)-20))<2.8:continue
        inst(rnd.choice((t1,t2,c1,c1)),(x,y,fn(x,y)-.1),rnd.uniform(0,6),rnd.uniform(.7,1.05));N+=1
    camera((0,-68,58),(0,-3.6,0),lens=39)
def hillscene(seed=3,loc=(0,20,-.3),R=13,Hh=12):
    return goldhill(loc,R=R,Hh=Hh,seed=seed)
def slope(x,y):return H(x,y)*.4+.17*(x+8)+.05*max(0,y)
def s07():
    terrain(fn=slope);goldhill((15,30,1.5),R=15,Hh=15);mountains(R=95,arc=(.2,pi-.2),n=16);grass((0,1,0),12,8,10000,height=.13,hfn=slope);c=conifer('c1')
    for x,y,s in((-12,18,1.5),(-15,22,1.8),(-9,24,1.6),(-18,16,1.6),(-5,27,1.7)):inst(c,(x,y,slope(x,y)-.1),x,s)
    mounted(alexander,'angry','alexander',(-1.9,-.9,slope(-1.9,-.9)+.10),1.12,pose='sword');A=rider('alexander',1);G_=rider('genghis',1);rnd=random.Random(2)
    for x,y in((-4.6,.7),(-3.6,2.2),(-6.0,2.4),(-5.4,4.0),(-7.6,3.8),(-7.4,.9),(-9.4,2.4),(-3.0,4.2)):inst(A,(x,y,slope(x,y)+.06),1.25+rnd.uniform(-.1,.1),1.42)
    mounted(genghis,'angry','genghis',(3.3,.2,slope(3.3,.2)+.10),-1.02,pose='bow')
    for x,y in((5.9,1.4),(4.9,3.0),(7.2,3.2),(6.4,4.8),(8.8,1.9),(8.6,5.0),(10.3,3.4),(4.2,5.0),(10.4,6.0)):inst(G_,(x,y,slope(x,y)+.06),-1.2+rnd.uniform(-.1,.1),1.42)
    ar=mat('arrow','#6b3c1d',rough=.6)
    for i in range(12):x,y,z=rnd.uniform(-1.4,2.4),rnd.uniform(-.5,3.5),rnd.uniform(4.2,5.6);between(ar,(x,y,z),(x+.55,y,z+.10),.014,.014,seg=6,bevel=0)
    area((0,-8,4),(-1,0,2.4),5,260,'#ffe8c8');camera((.5,-8.2,2.0),(.55,1,3.05),lens=31,fstop=5.6,focus=(-1.9,-1.1,3))
def summit(k=0):
    """rocky golden summit plateau"""
    def fn(x,y):
        d=math.hypot(x,y*1.1);return (.18*fbm(V(x*.5,y*.5,2),4) if d<5 else 0)-max(0,d-4.2)**1.35*.62+.10*fbm(V(x*1.3,y*1.3,5),3)
    rk,gd=goldrock();bm=bmesh.new();n=150;S=26;g=[[bm.verts.new(((i/n*2-1)*S,(j/n*2-1)*S,max(-24,fn((i/n*2-1)*S,(j/n*2-1)*S)))) for i in range(n+1)] for j in range(n+1)]
    for j in range(n):
        for i in range(n):
            q=[g[j][i],g[j][i+1],g[j+1][i+1],g[j+1][i]];c=(q[0].co+q[2].co)/2;w=abs(fbm(V(c.x*.22,c.y*.22,1.7),3))
            for t in((q[0],q[1],q[2]),(q[0],q[2],q[3])):f=bm.faces.new(t);f.material_index=1 if w<.045 else 0
    from_bm(bm,[rk,gd],smooth=0);rnd=random.Random(3)
    for i in range(60):
        a=rnd.uniform(0,6.28);d=rnd.uniform(3.0,5.4);x,y=d*math.cos(a),d*math.sin(a)
        if y<-1.5 and abs(x)<3.2:continue
        L_=rnd.uniform(.3,1.0);v=V(math.cos(a)*.5+rnd.gauss(0,.3),math.sin(a)*.5+rnd.gauss(0,.3),1).normalized();cyl(gd,.10+.12*L_,0,L_,(x,y,fn(x,y)+L_*.3),v.to_track_quat('Z','Y').to_euler(),seg=5,bevel=0,smooth=0)
    return fn
def valley(z=-22,seed=4,avoid=None,flat=None):
    from env import groundmat
    terrain(fn=lambda x,y:z+1.2*fbm(V(x*.03,y*.03,seed),4)*(min(1,max(0,math.hypot(x-flat[0],y-flat[1])-26)/14) if flat else 1),size=420,m=groundmat());c=conifer('c1');rnd=random.Random(seed)
    for i in range(170):
        x,y=rnd.uniform(-75,75),rnd.uniform(24,120)
        if avoid and avoid(x,y):continue
        inst(c,(x,y,z),rnd.uniform(0,6),rnd.uniform(1,1.8))
def brokenflag(k,p,rot,fn,h=2.2):
    e=flag(k,(p[0],p[1],fn(*p)-.05),h,1.15,seed=p[0]);e.rotation_euler=rot;return e
def s08():
    HZ.update(near=30,far=190);fn=summit();valley();mountains(R=140,arc=(.1,pi-.1),n=24,h=(14,34),center=(0,0));
    genghis('smirk',(-.2,.2,fn(-.2,.2)),.05,pose='fists');flag('genghis',(1.35,.8,fn(1.35,.8)-.1),4.0,1.9,seed=1,rz=.1)
    brokenflag('napoleon',(-2.6,-.4),(1.15,.35,.5),fn);brokenflag('alexander',(2.9,-.9),(1.25,-.3,-.6),fn);brokenflag('napoleon',(-3.4,1.4),(.35,-.5,.2),fn);brokenflag('alexander',(3.6,1.2),(-.3,.42,0),fn)
    S_=soldier('genghis')
    for x,y,r in((-2.1,1.9,.4),(2.4,2.1,-.3),(-3.9,2.8,.7),(4.1,2.6,-.6),(-1.1,3.0,.1),(.9,3.2,-.1)):inst(S_,(x,y,fn(x,y)),r,1.3)
    c=cannon(None,(-1.9,-1.6,fn(-1.9,-1.6)-.1),.9,1.2);c.rotation_euler=(.1,.45,.9);area((-6,-6,4),(0,0,1.5),4,300,'#ffe2b8');camera((.4,-6.4,.75),(.3,0,1.9),lens=30,fstop=5,focus=(-.2,0,1.6))
def night(**k):return dict(top='#0b1a33',hor='#2a4568',clouds=.35,strength=.55,sun=(.35,.55,.62),power=1.5,suncol='#a9c6ff',cloudcol='#3a5274',**k)
def s09():
    terrain(m=groundmat('gN','#3c5a35','#5a7044','#5a5040',dirt=.56));mountains(R=80,arc=(.1,pi-.1),n=20,h=(12,26));grass((0,1,0),12,7,8000,height=.13);c=conifer('c1');ring(c,60,17,45,(.05,pi-.05),s=(1.2,2.0))
    for i in range(9):b=i-4;inst(bush() if i==0 else bpy.data.collections['bush'],(b*1.7,1.0+.25*math.sin(i*2),0),i,1.0)
    N_=soldier('napoleon',march=1);lan=mat('lamp','#ffab4a',emit=5)
    # Napoleon's column in front, heading left
    napoleon('smirk',(-2.0,-1.7,0),-.72,pose='point')
    for i in range(3):cannon(None,(.6+i*2.3,-1.35,0),-pi/2,1.25,elev=.05)
    for i in range(9):inst(N_,(-.35+i*.86,-2.55-.1*(i%2),0),-pi/2,1.3)
    for x in(-2.55,1.7,4.6):
        y=-2.15;cyl(DARK(),.02,.02,1.9,(x,y,.95),seg=8,bevel=0);ball(lan,.11,(x,y,1.95),seg=14);l=bpy.data.lights.new('l','POINT');l.energy=75;l.color=(1,.62,.28);l.shadow_soft_size=.15;o=bpy.data.objects.new('l',l);o.location=(x,y-.15,1.95);link(o)
    # Genghis's riders behind the hedge, heading right
    mounted(genghis,'smirk','genghis',(2.6,4.0,.1),1.02,pose='fists');G_=rider('genghis',1)
    for i in range(10):inst(G_,(.3-i*1.15,4.3+.9*(i%3),.1),1.45,1.4)
    area((3,-1,5),(1,4.5,1.6),5,140,'#bcd2ff');area((-5,-7,3),(-1.5,-1.5,1.2),4,70,'#ffd9a8');camera((.3,-9.2,2.35),(.3,1,1.55),lens=34,fstop=5.6,focus=(-1.5,-1.6,1.4))
def s10():
    gm=groundmat('gB','#a08a3e','#c2a650','#8a6a42',dirt=.6);terrain(m=gm);mountains(R=95,arc=(.2,pi-.2),n=18,h=(9,20),col='#8b7a6a',snow=.2);grass((0,0,0),11,6,8000,height=.16,cols=('#b89a45','#d2b85f','#94813a'))
    ger(2.0,loc=(2.7,6.2,0),rz=-.2,big=True);ger(1.0,'#b3522a',(-3.6,8.6,0),.2);ger(1.05,'#d9a23c',(8.2,8.0,0),-.5);ger(.9,'#2f7fc4',(-7.4,10,0),.3);flag('napoleon',(5.4,2.9,0),4.4,2.2,seed=1,rz=.1);flag('napoleon',(-.8,4.0,0),3.4,1.6,seed=3,rz=.1)
    napoleon('smirk',(2.5,1.1,0),-.35,pose='waistcoat');cannon(None,(4.4,.6,0),-.5,1.35);S_=soldier('napoleon')
    for x,y in((.9,2.7),(1.75,3.0),(3.8,2.9),(5.3,2.0)):inst(S_,(x,y,0),-.4,1.3)
    mounted(alexander,'sad','alexander',(-2.4,-.4,0),.98,run=0,pose='spear');A=rider('alexander',0)
    for x,y in((-5.0,.6),(-6.6,1.9),(-5.6,2.9)):inst(A,(x,y,0),1.35,1.4)
    area((-3,-7,4),(-1,0,1.8),5,260,'#ffd9b0');camera((-.4,-8.6,1.6),(-.2,1,1.95),lens=32,fstop=5.6,focus=(-1.5,-.2,2.2))
def s11():
    HZ.update(near=30,far=190);fn=summit();valley();mountains(R=140,arc=(.1,pi-.1),n=24,h=(14,34),center=(0,0));S_=soldier('suntzu');rnd=random.Random(5)
    suntzu('smirk',(0,-.2,fn(0,-.2)+.02),.1,pose='sleeves');tableprop((1.5,-1.0,fn(1.5,-1)-.02),1.1,.8,.5);teapot((1.4,-1.0,fn(1.5,-1)+.52),.4,.8);cup((1.8,-1.15,fn(1.5,-1)+.52));cup((1.15,-1.2,fn(1.5,-1)+.52))
    n=0
    for r in range(5):
        for i in range(26):
            a=.12+(pi-.24)*i/25+rnd.uniform(-.03,.03);d=2.1+r*.95+rnd.uniform(-.1,.1);x,y=d*math.cos(a),d*math.sin(a)*.95+.2
            if (i%(5-r if r<4 else 1)!=0 and r<3) or n>=60:continue
            inst(S_,(x,y,fn(x,y)),rnd.uniform(-.25,.25),1.25);n+=1
    for i in range(6):x=-5+i*2;flag('suntzu',(x,3.4,fn(x,3.4)),3.6,1.5,seed=i,vertical=True)
    print('troops',n);area((-6,-6,4),(0,0,1.5),4,260,'#ffe8c8');camera((.3,-6.6,1.7),(.2,0,1.55),lens=30,fstop=5.6,focus=(0,-.2,1.5))
def s12():
    world_dark();fl=mat('floorw','#3a1f10',rough=.4,coat=.4,vary=.4,bscale=1.2);box(fl,(24,24,.1),(0,2,-.05),bevel=0);sc=mat('shoji','#e8d5a8',rough=.9,emit=.22);wd=mat('lacqd','#3b1512',rough=.35,coat=.6)
    for i in range(-5,6):
        box(sc,(1.55,.03,3.4),(i*1.7,4.0,1.8),bevel=0);box(wd,(.12,.12,4),(i*1.7+.85,3.95,2),bevel=.01)
        for k in range(1,4):box(wd,(1.6,.05,.05),(i*1.7,3.96,.1+k*.85),bevel=0)
    box(wd,(20,.2,.3),(0,3.95,3.7),bevel=.02);tableprop((.2,-1.05,0),3.6,1.3,.78);T=.82
    suntzu('watch',(-.15,.25,0),.05,crane=False,pose='sleeves')
    pp=mat('paper','#f4efe2',rough=.7);ink=mat('ink','#1c2440',rough=.8);o=box(pp,(.62,.44,.012),(-.15,-1.2,T+.01),(0,0,.06),bevel=0);
    for i in range(7):box(ink,(.48-.09*(i%3),.014,.004),(-.16,-1.05-.045*i,T+.02),(0,0,.06),bevel=0)
    seal=mat('wax','#b3202a',rough=.3,coat=.6);cyl(seal,.045,.05,.02,(.07,-1.38,T+.025));
    paper_crane(None,(.62,-1.28,T+.10),(0,0,-.5),1.25);paper_crane(None,(1.25,-.6,1.75),(0,.2,-.9),1.2);paper_crane(None,(-1.7,-.2,2.35),(0,-.2,.8),1.1);teapot((-1.15,-1.05,T),.5,.85);cup((-.72,-1.25,T))
    for i,(k,x) in enumerate((('napoleon',1.05),('alexander',1.38),('genghis',1.70))):inst(soldier(k,False),(x,-1.15+.12*i,T),-.4,.34)
    for x,y,z in((-1.45,-1.2,T),(.95,-.72,T)):
        cyl(mat('wax2','#efe3c4',rough=.5,sss=.3),.05,.05,.26,(x,y,z+.13),seg=20);tube(mat('fire#ffcf7a','#ffcf7a',emit=22),[(x,y,z+.27),(x,y,z+.33),(x,y,z+.40)],.022,taper=[.7,1,.02]);l=bpy.data.lights.new('l','POINT');l.energy=48;l.color=(1,.6,.26);l.shadow_soft_size=.06;q=bpy.data.objects.new('l',l);q.location=(x,y,z+.42);link(q)
    area((3,-3,4),(0,0,1.4),2.5,60,'#7fb0ff');area((-3.5,-3.5,2.6),(-.2,0,1.5),2,55,'#ffcf98');area((0,2.8,3.4),(0,0,1.7),2,70,'#ffb46a');camera((.2,-4.6,1.95),(.1,0,1.38),lens=32,fstop=3.2,focus=(-.15,-.1,1.7))
def world_dark():
    w=bpy.context.scene.world;b=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND')
    for l in list(b.inputs[0].links):w.node_tree.links.remove(l)
    b.inputs[0].default_value=srgb('#18233a');b.inputs[1].default_value=.25
    for o in list(bpy.data.objects):
        if o.type=='LIGHT':bpy.data.objects.remove(o,do_unlink=True)
def snowground():return groundmat('gS','#7a8a72','#a6ab92','#8a7a62',dirt=.6,snow=.75)
WIN=dict(top='#7f9fbd',hor='#dfe7ee',clouds=.8,strength=1.0,suncol='#fff1dc')
def s13():
    HZ.update(near=20,far=110,color='#dbe4ec');terrain(m=snowground());mountains(R=80,arc=(.2,pi-.2),n=18,h=(16,32),snow=1);c=conifer('cs',snow=True);ring(c,40,20,55,(.05,pi-.05),s=(1.2,2.0),avoid=lambda x,y:x>0 and y<26)
    th=-.92;q=Matrix.Rotation(th,2);gx,gy=5.0,4.6;sc_=1.42;o=Vector((gx,gy))-q@Vector((0,-5.6*sc_));inst(castle_suntzu(),(o.x,o.y,-.05),th,sc_);S_=soldier('suntzu')
    for i in range(15):
        x=-7+i*1.0
        if abs(x)<2.6:continue
        p=o+q@Vector((x,-5.55*sc_));inst(S_,(p.x,p.y,1.76*sc_),th,1.3)
    mounted(alexander,'angry','alexander',(-1.55,-.7,.12),1.12,pose='sword');A=rider('alexander',1);rnd=random.Random(8)
    for x,y in((-4.4,.9),(-3.2,2.6),(-6.0,2.4),(-5.0,4.4),(-7.6,4.2),(-7.2,.6),(-9.4,2.2)):inst(A,(x,y,.08),1.3+rnd.uniform(-.1,.1),1.42)
    ar=mat('arrow','#6b3c1d',rough=.6);fl=mat('fletchr','#b3261e',rough=.8)
    for i in range(26):
        x,y=rnd.uniform(-7,4),rnd.uniform(-2.4,4);between(ar,(x,y,-.02),(x+.30,y+.10,.55),.014,.014,seg=6,bevel=0);box(fl,(.12,.012,.07),(x+.28,y+.09,.5),(0,-1.0,0),bevel=0)
    for i in range(30):
        x=rnd.uniform(-2.2,4.4);y=rnd.uniform(-.6,4);z=2.9+.28*(x+2)+rnd.uniform(0,1.1);between(ar,(x,y,z),(x+.52,y+.12,z+.17),.014,.014,seg=6,bevel=0)
    area((-2,-8,4),(-1.5,0,2),5,200,'#ffeeda');cam=camera((.1,-7.9,1.55),(.35,1,2.55),lens=31,fstop=5.6,focus=(-1.55,-.9,2.4));snowfall(cam,700,near=3)
def s14():
    HZ.update(near=16,far=85,color='#d3dfea');terrain(m=snowground());mountains(R=80,arc=(.2,pi-.2),n=18,h=(12,26),snow=1);c=conifer('cs',snow=True);ring(c,46,16,55,(.05,pi-.05),s=(1.2,2.1));inst(CASTLE['suntzu'](),(9,30,0),-.2,1.3)
    inst(horse('alexander',0),(1.25,.9,0),1.05,1.5);P=hatprop('alexander',(-.95,-.75,-.14),(-.22,.26,.35),1.0);e=empty('sw',(.55,-1.0,.78),(pi,.12,.3));xiphos(e);flag('alexander',(-2.6,1.6,-.1),2.7,1.5,seed=2).rotation_euler=(.1,-.28,.1)
    rnd=random.Random(3);sn=mat('snowp','#eef3f8',rough=.7,sss=.2)
    for x,y,r in((-.95,-.7,.62),(.55,-1.0,.35),(-2.6,1.6,.5),(1.3,1,1.3)):ball(sn,r,(x,y,-r*.24),(1.25,1,.30))
    cam=camera((-.1,-5.6,.95),(.1,0,1.12),lens=36,fstop=3.2,focus=(-.4,-.6,.6));snowfall(cam,700,near=2.4,r=.014)
def s15():
    HZ.update(near=9,far=55,color='#c3d1de',mx=.86);terrain(m=snowground());c=conifer('cs',snow=True);ring(c,60,12,50,(.05,pi-.05),s=(1.3,2.2));mountains(R=70,arc=(.2,pi-.2),n=14,h=(12,26),snow=1)
    napoleon('sad',(-.9,-.6,0),-.35,pose='cross');
    for i in range(2):cannon(None,(1.5+i*2.4,.9+i*1.2,-.03),-.65,1.4,elev=.05)
    N_=soldier('napoleon',march=1)
    for i in range(12):x=-2.8-.5*(i//2)*1.5+(i%2)*.9;y=1.0+(i//2)*1.15;inst(N_,(x,y,0),-.35,1.3)
    for i in range(6):inst(N_,(.4+.9*i,2.2+.75*i,0),-.5,1.3)
    sn=mat('snowp','#eef3f8',rough=.7,sss=.2);ball(sn,.33,(-.9,-.58,2.50),(1.15,.75,.18));
    for s in(-1,1):ball(sn,.13,(-.9+s*.34,-.6-s*.12,1.43),(1.1,1,.4))
    area((-4,-5,3),(-.9,-.6,1.4),4,170,'#ffe0c0');cam=camera((.1,-6.0,1.15),(.15,0,1.62),lens=32,fstop=4,focus=(-.9,-.7,1.6));snowfall(cam,1500,near=2.6,r=.016)
def s16():
    HZ.update(near=60,far=260);fn=summit();z0=-9.5;valley(z0,avoid=lambda x,y:abs(x-13)<24 and y<72,flat=(14.5,56));mountains(R=170,arc=(.1,pi-.1),n=24,h=(18,40),center=(0,0))
    CX,CY,a,k=14.5,56,-.22,2.0;inst(castle_napoleon(),(CX,CY,z0-.05),a,k);S_=soldier('suntzu');q=Matrix.Rotation(a,2);
    for r in range(8):
        for i in range(10):p=q@Vector(((i-4.5)*1.75,-13.6-r*1.7));inst(S_,(CX+p.x,CY+p.y,z0),a+pi,2.5)
    for i in(-1,1):p=q@Vector((i*10.5,-15));flag('suntzu',(CX+p.x,CY+p.y,z0+.5),9,5,seed=i,vertical=True)
    for i in(-1,1):p=q@Vector((i*3.2,-9.6));flag('suntzu',(CX+p.x,CY+p.y,z0+6.6),6,4,seed=i,vertical=True)
    napoleon('shock',(-1.25,-.2,fn(-1.25,-.2)),.75,pose='glass');flag('napoleon',(-2.7,.9,fn(-2.7,.9)-.1),4.0,2.0,seed=1,rz=.1);N_=soldier('napoleon')
    for x,y,r in((-3.6,-.2,.5),(-4.2,1.0,.4),(-3.3,2.1,.6),(-1.4,2.3,.9)):inst(N_,(x,y,fn(x,y)),r,1.3)
    c=cannon(None,(.35,-1.5,fn(.35,-1.5)-.05),1.9,1.1);area((-6,-5,4),(-1,0,1.5),4,280,'#ffe2b8');camera((-.8,-6.2,3.0),(1.0,3,1.35),lens=30,fstop=11,focus=(-1.2,-.2,1.7))
def s17():
    HZ.update(near=26,far=150,color='#f0c9a0');terrain(m=groundmat('gA','#5a7434','#8a9450','#7f6f4c',dirt=.6));goldhill((9.5,46,-.3),R=15,Hh=15);mountains(R=110,arc=(.2,pi-.2),n=20,col='#7a6f7f',snow=.3);grass((0,2,0),11,8,9000,height=.11,avoid=[(0,-.3,2.0)]);bamboo([(-6.4,3.2,1.05),(-7.6,5,1.15),(-5.8,6,1),(7.6,3.0,1.05),(8.8,4.6,1.1)])
    tableprop((0,-.65,0),3.5,1.15,.70);T=.74;suntzu('happy',(0,.45,0),0,pose='sleeves',crane=False);paper_crane(None,(1.5,-.2,2.55),(0,.15,-.6),1.2);teapot((.33,-.72,T),.5,.85);cup((-.12,-.95,T))
    wd=mat('stool','#6b3a1c',rough=.4,coat=.5)
    for k,x,y,r in(('genghis',-2.55,-.55,.35),('alexander',-1.15,-2.2,.1),('napoleon',2.55,-.55,-.35)):
        cyl(wd,.36,.30,.58,(x,y,.29),seg=28);torus(GOLD(),.35,.018,(x,y,.55),seg=36,ms=8)
        z={'genghis':.44,'alexander':.40,'napoleon':.66}[k];hatprop(k,(x,y,z),(0,0,r),.95)
    for x,y in((-1.35,-.75),(-.65,-1.08),(1.35,-.75)):cup((x,y,T),False)
    area((-5,-5,3.5),(0,0,1.2),4,420,'#ffd3a0');area((5,-6,4),(0,0,1.2),5,200,'#c9d4ff');camera((.3,-7.7,2.05),(.05,0,1.28),lens=36,fstop=5,focus=(0,.2,1.5))
SK=dict(s01=dict(sun=(-.62,-.55,.56),power=4.6),s02=dict(top='#5a93a8',hor='#e4ead9',sun=(-.75,-.35,.42),power=3.8,suncol='#ffe6b8',clouds=.8),s03=dict(top='#5577a0',hor='#f7c88c',sun=(.85,-.30,.22),power=4.6,suncol='#ffb066',clouds=.9,cloudcol='#ffd9b0'),s04=dict(sun=(-.35,-.6,.8),power=5.2,suncol='#fff3da',clouds=.5,top='#2568b8'),s05=dict(sun=(.7,-.5,.5),power=4.2,clouds=.85),
 s06=dict(sun=(-.6,-.35,.75),power=4.0,strength=.55),s07=dict(sun=(.5,-.6,.5),power=4.6),s08=dict(top='#46689a',hor='#f2c79a',sun=(-.7,-.5,.35),power=4.2,suncol='#ffc68a',cloudcol='#ffe0c0'),s09=night(),s10=dict(top='#6b83a8',hor='#f3cfa2',sun=(-.7,-.5,.40),power=4.2,suncol='#ffd09a',cloudcol='#ffe6cc'),s11=dict(sun=(-.6,-.5,.6),power=4.4),s12=dict(),s13=dict(sun=(.45,-.55,.75),power=4.0,**WIN),s14=dict(sun=(-.7,.35,.30),power=2.6,**{**WIN,'suncol':'#ffd2a8','top':'#8fa3bd','hor':'#ecdcd2'}),s15=dict(sun=(-.5,-.5,.5),power=1.6,**{**WIN,'top':'#8597ab','hor':'#c3d1de'}),s16=dict(sun=(-.6,-.55,.55),power=4.4),s17=dict(top='#4a5f94',hor='#ffc07a',sun=(-.80,-.30,.24),power=4.4,suncol='#ffb36b',clouds=.9,cloudcol='#ffcfa0'))
EX=dict(s09=.95,s12=.55,s14=.1,s15=.25)
if __name__=='__main__':
    n,W,Hh,sm,d=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]),sys.argv[5];t=time.time();base(W,Hh,sm,f'{d}/{n}.png',exp=EX.get(n,.12),**SK[n]);globals()[n]();b=time.time()-t;bpy.ops.render.render(write_still=True);print(n,'build',round(b),'render',round(time.time()-t-b))
