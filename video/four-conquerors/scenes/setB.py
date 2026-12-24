"""sets s07 to s12"""
import sys
from anim import *
from setA import pack,crane_go
slope=scenes.slope
def arrows_():return [o for o in live() if o.type in('MESH','CURVE') and o.data and o.data.materials and o.data.materials[0] and o.data.materials[0].name.startswith(('arrow','fletchr'))]
class Dust:
    """tan puffs thrown up by hooves and hits"""
    def __init__(s,n=40,col='#a8966c',seed=2):
        r=random.Random(seed);m=mat('dust'+col,col,rough=1);s.b=[]
        for i in range(n):
            bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=2,radius=1);o_=Vector((r.uniform(0,50),0,0))
            for v in bm.verts:v.co*=1+.30*noise.fractal(v.co*1.3+o_,1.0,2.1,3)
            s.b.append((from_bm(bm,m,smooth=180),Vector((r.gauss(0,1),r.gauss(0,.6),r.uniform(.1,1.0))),r.uniform(.05,.15),r.uniform(0,.35)))
    def burst(s,tau,p,k=1.3):
        for o,d,r,dl in s.b:
            u=tau-dl
            if u<=0 or u>1.6:o.scale=(0,0,0);continue
            g=1-math.exp(-4*u);o.location=Vector(p)+d*g*k+Vector((0,0,.3*u));o.scale=(r*k*(.4+1.2*g)*(1-sm((u-.5)/1.1)),)*3
    def trail(s,t,p,rz,k=1,on=True):
        q=Matrix.Rotation(rz,3,'Z')
        for i,(o,d,r,dl) in enumerate(s.b):
            u=((t*1.5+i/len(s.b))%1)
            if not on:o.scale=(0,0,0);continue
            o.location=Vector(p)+q@Vector((d.x*.7,1.0+3.2*u,.10+.5*u*d.z));o.scale=(r*k*(.3+1.3*u)*(1-u)**.7,)*3
def shake(t,t0,a=.09):
    u=t-t0
    if u<0 or u>1:return
    o=bpy.context.scene.camera;k=a*math.exp(-5*u);o.location.x+=k*math.sin(47*u);o.location.z+=k*math.sin(39*u)
def set07():
    A,G=MNT['alexander'],MNT['genghis'];ak,gk=A.king,G.king;A.h=G.h=slope;CA=Crowd('rd_alexander',slope);CG=Crowd('rd_genghis',slope);AR=arrows_();vis(AR,False);DU=Dust();i0=len(CANNONS)
    for i,(x,y) in enumerate(((-.1,1.7),(2.0,2.2),(4.1,2.7))):kings.cannon(None,(x,y,slope(x,y)-.02),-1.42,1.45)
    CN=CANNONS[i0:];BM=[Boom(c,20,1.0,seed=i+3) for i,c in enumerate(CN)];kings.napoleon('smirk',(-1.9,-.4,slope(-1.9,-.4)),.25,pose='point');N=RIGS['napoleon'];SN=soldier('napoleon');n0=len(INSTS)
    for x,y in((.7,2.9),(1.3,.9),(2.9,3.6),(3.4,1.4),(4.9,4.0),(5.4,2.0),(-4.0,2.6),(-5.0,3.2)):inst(SN,(x,y,slope(x,y)),-.8,1.3)
    CS=Crowd('sol_napoleon',slope);CO=[o for c in CN for o in tree_(c['e'])]
    def on(a=0,g=0,ca=0,cg=0,n=0):
        A.show(a);G.show(g);CA.show(ca);CG.show(cg);N.show(n);vis(CO,n);CS.show(n)
        if not n:[b.at(-9) for b in BM]
        DU.trail(0,(0,0,0),0,on=False)
    def pt(t,P0,rz,sp):p=Vector((*P0,0))+Matrix.Rotation(rz,3,'Z')@Vector((0,-sp*t,0));p.z=slope(p.x,p.y);return p
    def rideking(K,t,ex,arm=True):
        K.idle(t,ex=ex);K.T.rotation_euler=(.15,.03*math.sin(4*t),.05*math.sin(5*t));K.head(-.10,0,.12*math.sin(1.7*t));K.wind(t,.12,back=.8)
    def race(t,D,T):
        on(0,1,0,1);rz=1.72;p=pt(t,(-13,1.0),rz,5.2);G.ride(t,p,rz);rideking(gk,t,'angry');gk.arm(1,(.60,-.42,1.50+.12*math.sin(6*t)),hint=(1,.2,-.5));CG.follow(t,'genghis',(-13,1.0),rz,5.2,pack(9,3,1.6,2.3,3));DU.trail(t,p,rz,1.1);c=pt(t,(-13,1.0),rz,5.2)+Vector((3.4,-5.6,1.5));look(c,p+Vector((-.7,0,2.35)),30,5.6,p+Vector((0,0,2.5)))
    PA=[(x+2.4,y+.3) for x,y in pack(8,4,1.6,2.2,3)];PG=[(x-2.4,y+.3) for x,y in pack(9,6,1.6,2.2,3)]
    def clash(t,D,T):
        on(1,1,1,1);hit=2.45;sp=3.0;ra,rg=1.45,-1.45;pa=pt(min(t,hit)-hit,(-1.25,.3),ra,sp);pg=pt(min(t,hit)-hit,(1.6,.5),rg,sp);u=t-hit
        if u<=0:A.ride(t,pa,ra);G.ride(t,pg,rg)
        else:
            k=sm(u/.35)*(1-sm((u-1.1)/.5));A.ride(t,pa+Vector((.5*sm(u/1.5),0,0)),ra,'run' if u<.2 or u>1.7 else 'paw',2.2 if u<1.7 else 1.2,pitch=.42*k);b=sm(u/.5);G.ride(t,pg+Vector((.8*b+5.5*max(0,u-.8),.6*b+.8*max(0,u-.8),0)),lerp(rg,1.6,sm((u-.25)/.7)),'run',2.4)
        rideking(ak,t,'angry');ak.arm(-1,(-.46,-.30,1.80) if u<0 else vl((-.40,-.62,1.35),(-.46,-.20,1.92),sm((u-.15)/.5)),hint=(-1,.2,-.4));rideking(gk,t,'angry' if u<0 else 'shock');gk.T.rotation_euler.x=.15 if u<0 else -.25*math.exp(-2*u)+.2
        CA.follow(min(t,hit+.3)-hit,'alexander',(-1.25,.3),ra,sp,PA) if u<.3 else CA.idle(t,amp=1.5) if False else CA.follow(hit+.3-hit+.02*(t-hit),'alexander',(-1.25,.3),ra,sp,PA,mode='walk')
        if u<.8:CG.follow(min(t,hit)-hit,'genghis',(1.6,.5),rg,sp,PG)
        else:CG.follow((u-.8),'genghis',(1.6+1.0,1.1),1.6,4.8,[(-x,-y) for x,y in PG])
        DU.burst(u,(.2,-.3,slope(.2,-.3)+.6),1.7) if u>0 else DU.trail(t,pa,ra,1.0);move(t,D,(.4,-9.4,1.9),(.6,-7.8,2.1),(.4,1,2.9),(.4,1,2.95),30,32,5.6,(0,.2,2.8));shake(t,hit,.16)
    def guns(t,D,T):
        on(n=1);N.idle(t,ex='smirk');k=pulse(t,.2,4.6,.3);N.arm(-1,vl((-.52,-.40,1.2),(-.55,-.62,1.62),k)+Vector((0,0,.04*math.sin(8*t))),hint=(-1,.2,-.5));N.head(-.05,0,.2*math.sin(1.1*t))
        for i,b in enumerate(BM):b.at(t-(.75+.75*i) if t<3.3 else t-(3.45+.12*i))
        CS.cheer(t,.8);N.face('angry' if t<3.3 else 'smirk');move(t,D,(-1.0,-7.0,1.7),(-.6,-6.2,1.75),(.4,.5,2.35),(.3,.5,2.3),31,31,6,(-.5,0,2.3));[shake(t,.75+.75*i,.07) for i in range(3)];shake(t,3.45,.10)
    def hurt(t,D,T):
        on(1,0,1);rz=-1.35;p=pt(t,(3.6,.2),rz,1.05);A.ride(t,p,rz,'walk',1.0);ak.idle(t,ex='sad');ak.T.rotation_euler=(.34+.03*math.sin(2*pi*t),.10,0);ak.head(.28+.04*math.sin(2*pi*t),.12,.25);ak.arm(-1,(-.44,-.05,.80),rot=(2.3,0,0),hint=(-1,.3,-.3));ak.arm(1,(.08,-.40,1.12),hint=(1,.1,-.6));CA.follow(t,'alexander',(3.6,.2),rz,1.05,[(x*.9+.4,y+.3) for x,y in pack(5,8,1.7,2.4,2)],'walk',1.0)
        for d in CA.L[5:]:vis([d['e']],False)
        look((p.x-.3,-7.0,p.z+1.8),(p.x+.7,0,p.z+2.05),32,5.6,(p.x,0,p.z+2.5))
    def talk(t,D,T):
        on(n=1);N.speak(t,'q07a',T['q07a'],'smirk',up=(.52,-.46,1.42));N.arm(-1,vl(N.A[-1]['ha'],(-.50,-.34,.98),.9),hint=(-1,.3,-.4));u=t-T['q07a']
        for i,b in enumerate(BM):b.at(u-6.0-.2*i if u>5.5 else -9)
        if u>7.4:N.face('smirk',look=(0,0));N.head(-.10,.08,.1)
        z=slope(-1.9,-.4);look((-1.9,-4.5,z+1.65),(-1.45,0,z+1.55),35,3.5,(-1.9,-.6,z+1.7));shake(u,6.0,.03)
    def lead(t,D,T):
        on(1,0,1);rz=1.15;P0=(-13,5.0);p=pt(t,P0,rz,5.0);A.ride(t,p,rz);rideking(ak,t,'calm' if t<2.6 else 'angry');ak.arm(-1,vl((-.44,-.34,1.35),(-.46,-.16,1.92),ease(t,.4,1.0)),rot=(0,.25*math.sin(5*t),0),hint=(-1,.2,-.4));ak.arm(1,(.40,-.45,1.0));CA.follow(t,'alexander',P0,rz,5.0,pack(8,9,1.7,2.3,3));DU.trail(t,p,rz,1.1);c=p+Vector((3.0,-5.0,-.0));c.z=slope(c.x,c.y)+1.5;look(c,p+Vector((-.8,.2,2.2)),30,5.6,p+Vector((0,0,2.6)))
    def home(t,D,T):
        on(0,0,1);rz=-pi/2+.12
        for i,d in enumerate(CA.L):
            ph=(t*1.0+(i%2)*.5)%1;s_=-6.6+2.3*i-2*2.3*t/4;x=s_;y=1.2+.35*math.sin(i%2*pi)-.12*s_;vis([d['e']],True);d['e'].location=(x,y,slope(x,y)+.06+.025*math.sin(2*pi*ph));d['e'].rotation_euler=(.10+.03*math.sin(2*pi*ph),0,rz);d['e'].instance_collection=riderc('alexander','walk',int(ph*8)%8)
        look((-.6,-6.4,2.0),(.2,1,2.5),32,5.6,(0,.6,2.4))
    return dict(race=(race,None),clash=(clash,None),guns=(guns,None),hurt=(hurt,None),talk=(talk,None),lead=(lead,None),home=(home,None))
def set08():
    fn=scenes.summit.last if hasattr(scenes.summit,'last') else None;G=RIGS['genghis'];gz=G.loc.z;P=(-.2,.2,gz);kings.alexander('angry',P,.05,pose='sword');A=RIGS['alexander'];kings.napoleon('smirk',P,.05,pose='point');N=RIGS['napoleon'];KK=dict(genghis=G,alexander=A,napoleon=N)
    F={'genghis':next(o for o in bpy.data.objects if o.name.startswith('flag') and abs(o.location.x-1.35)<.01)};fz=F['genghis'].location.copy()
    for k in('alexander','napoleon'):F[k]=assets.flag(k,tuple(fz),4.0,1.9,seed=1,rz=.1)
    FT={k:tree_(f) for k,f in F.items()};CS=Crowd('sol_genghis');SN=Snow((0,-1,-1),(9,7,6),700,.02);cr=kings.paper_crane(None,(0,0,-50),(0,0,0),1.3);CRT=tree_(cr);AR=[];ar=mat('arrow','#6b3c1d',rough=.6);ATM=mat('arrowtip','#c9d2da',metal=1,rough=.3);AFM=mat('arrowfl','#b3261e',rough=.8);r=random.Random(3)
    for i in range(10):e=empty('arw',(0,0,-50));between(ar,(-.34,0,0),(.34,0,0),.018,.018,e,seg=6,bevel=0);between(ATM,(.33,0,0),(.50,0,0),.055,.002,e,seg=4,bevel=0);box(AFM,(.18,.016,.13),(-.29,0,0),parent=e,bevel=0);box(AFM,(.18,.13,.016),(-.29,0,0),parent=e,bevel=0);AR.append((e,r.uniform(-1.4,1.6),r.uniform(.7,3.0),r.uniform(0,1.6)))
    def on(k=None,flag_=None,cs=None,snow=0,crane=0,arr=0):
        for q,K in KK.items():K.show(q==k)
        for q in FT:vis(FT[q],q==flag_)
        CS.show(bool(cs));SN.show(snow);vis(CRT,crane);flags(CUR_T[0])
        for d in CS.L:
            if cs:d['e'].instance_collection=soldier(cs)
        if not arr:
            for a in AR:a[0].location.z=-50
    CUR_T=[0]
    def triumph(k,u,t):
        """jump in, slam the flag, roar"""
        K=KK[k];K.idle(t,ex='angry' if u<1.0 else 'smirk');h=1-sm(u/.30);b=math.exp(-6*max(0,u-.3))*math.sin(16*max(0,u-.3));K.body(dx=-1.7*h,dz=1.1*math.sin(pi*min(1,u/.30)) if u<.3 else 0,lean=(.16*b,.10*h,0));f=F[k];f.location=fz+Vector((0,0,2.2*(1-sm((u-.12)/.22))));f.rotation_euler=(0,.16*math.exp(-4*max(0,u-.34))*math.sin(18*max(0,u-.34)) if u>.34 else 0,.1)
        g=sm((u-.35)/.3);a=.06*math.sin(9*t)
        if k=='genghis':K.arm(-1,vl(K.A[-1]['ha'],(-.62,-.25,1.72+a),g),hint=(-1,.2,-.4));K.arm(1,vl(K.A[1]['ha'],(.62,-.25,1.72-a),g),hint=(1,.2,-.4))
        elif k=='alexander':K.arm(-1,vl(K.A[-1]['ha'],(-.48,-.12,1.92+a),g),hint=(-1,.2,-.4));K.arm(1,vl(K.A[1]['ha'],(.62,-.2,1.55-a),g),hint=(1,.2,-.4))
        else:K.arm(-1,vl((-.5,-.4,1.1),(-.40,-.56,1.74+a),g),hint=(-1,.2,-.4));K.arm(1,vl(K.A[1]['ha'],(.50,-.40,1.2),g),hint=(1,.2,-.5))
        K.head(-.16*g+.2*b,0,0);K.wind(t,.12,back=.2)
    def swap(t,D,T):
        CUR_T[0]=t;s,t0=[x for x in(('napoleon',-.35),('genghis',1.55),('alexander',3.75),('genghis',5.75),) if x[1]<=t][-1];on(s,s,s);u=t-t0;triumph(s,u,t);CS.cheer(t,1);z=.35*math.exp(-3*u);look((.4+.1*math.sin(t0*3),-6.3+z,.8),(.35,0,1.95),30,5,(-.2,0,1.6));shake(t,t0+.32,.10)
    def hold(t,D,T):
        CUR_T[0]=t;on('genghis','genghis','genghis');G.idle(t,ex='happy' if t>1.6 else 'angry');k=.5+.5*math.sin(7.5*t);F['genghis'].location=fz;F['genghis'].rotation_euler=(0,0,.1);G.arm(-1,(-.60,-.26,1.45+.26*k),hint=(-1,.2,-.4));G.arm(1,(.60,-.26,1.45+.26*(1-k)),hint=(1,.2,-.4));p=2*pi*1.2*t;G.body(dz=G.walk(p,.42),lean=(-.06+.05*math.sin(15*t)*(t>1.6),0,.12*math.sin(3.7*t)));G.head(-.12,.08*math.sin(3.7*t),0);G.wind(t,.10,back=.2);CS.cheer(t,1.2);move(t,D,(.5,-6.4,.8),(.2,-4.7,1.0),(.3,0,1.9),(.0,0,1.75),30,32,5,(-.2,0,1.6))
    def low(t,D,T):
        CUR_T[0]=t;on('genghis','genghis','genghis');F['genghis'].location=fz;G.idle(t,ex='watch');G.arm(-1,(-.50,-.28,.82),hint=(-1,.3,-.3));G.head(.16+.03*math.sin(2*t),0,lerp(.7,-.6,sm(t/D)));CS.idle(t,amp=1.5);move(t,D,(-3.3,-5.0,.85),(3.1,-5.0,1.0),(-1.6,.6,1.25),(1.2,.6,1.4),29,29,5,None,ez=True);bpy.context.scene.camera.data.dof.focus_distance=4.9
    def alex(t,D,T):
        CUR_T[0]=t;on('alexander','alexander','alexander',snow=1,arr=1);SN.at(t);u=t-.6;A.idle(t,ex='angry')
        if t<1.9:triumph('alexander',t+.1,t)
        else:
            F['alexander'].location=fz;w=t-1.9;sw=(w*1.15)%1;A.arm(-1,vl((-.46,-.05,1.90),(-.10,-.66,1.10),sm(sw/.28)*(1-sm((sw-.45)/.4))),rot=(1.1*sm(sw/.28)*(1-sm((sw-.45)/.4)),0,0),hint=(-1,.2,-.4));A.arm(1,(.58,-.25,1.2+.1*math.sin(5*t)),hint=(1,.3,-.5));sd=1 if int(w*1.15)%2 else -1;A.body(dx=.18*sd*math.sin(pi*sw),dz=A.walk(2*pi*1.15*t,.28),lean=(.12*sm(sw/.28)*(1-sm((sw-.45)/.4)),0,.45*sd*math.sin(pi*sw)));A.head(-.05,0,.2*sd);A.face('angry',**({'mouth':'t3'} if sw<.4 else {}));A.wind(t,.13,back=.35)
            for e,z0,y,dl in AR:
                q=((w*1.1+dl)%1.6)/1.0;e.location=(lerp(6.5,-6.5,q),-1.0+.5*z0,gz+y+.5*math.sin(pi*min(1,q))) if q<1 else(0,0,-50);e.rotation_euler=(0,.12*(q-.5),pi+.05)
        CS.cheer(t,.7);move(t,D,(.7,-6.4,.8),(-.1,-5.4,1.0),(.3,0,1.9),(.1,0,1.8),30,31,5,(-.2,0,1.6))
    def empty_(t,D,T):
        CUR_T[0]=t;on(None,'alexander',None,snow=1,crane=1);SN.at(t);F['alexander'].location=fz;F['alexander'].rotation_euler=(.05,.42+.03*math.sin(2.4*t),.1);k=crane_go(cr,t,(-4.5,2,4.4),(-.35,-.6,gz+.22),.1,1.7,1.5,rz1=0,arc=.3)
        if t>1.8:cr.rotation_euler=(0,0,.75*math.sin(3.2*(t-1.8)));cr.scale=(1.5,1.5,1.6)
        look((.2,-5.4,.9),(.2,0,1.25),32,5,(-.3,-.6,.9))
    return dict(swap=(swap,None),hold=(hold,None),low=(low,None),alex=(alex,None),empty=(empty_,None))
def set09():
    N=RIGS['napoleon'];M=MNT['genghis'];G=M.king;CR=Crowd('rd_genghis');vis([d['e'] for d in Crowd('sol_napoleon').L],False);i0=len(INSTS)
    for i in range(18):inst(soldier('napoleon'),(0,-2.5,0),-pi/2,1.3)
    CS=INSTS[i0:]
    for i in range(2):kings.cannon(None,(0,0,-50),-pi/2,1.25,elev=.05)
    CN=CANNONS[-5:];AL=next(o for o in bpy.data.objects if o.type=='LIGHT' and o.data.type=='AREA' and o.location.y>-3);AL0=AL.location.copy()
    def column(t,x0,sp=.6,cps=1.05,yy=0,sy=0):
        AL.location=AL0
        for i,d in enumerate(CS):ph=(t*cps+(i%2)*.0)%1;d['e'].location=(x0+i*.86-sp*t,-2.55-.12*(i%2)+yy+sy,.03*abs(math.sin(2*pi*ph)));d['e'].rotation_euler=(.03,.03*math.sin(2*pi*ph),-pi/2);d['e'].instance_collection=soldier('napoleon',gait=2*pi*(int(ph*8)%8)/8)
        for i,c in enumerate(CN):x=x0+1.0+i*2.3-sp*t;c['e'].location=(x,-1.35+yy,.012*math.sin(9*t+i));wheels(c,sp*t/(.33*1.25))
    def nap(t,x,rz=-1.15,ex='smirk',cps=1.05,up=True,y=-1.75):
        N.idle(t,ex=ex);dz=N.walk(2*pi*cps*t,.40);N.R.location=(x,y,dz);N.R.rotation_euler=(0,0,rz);N.T.rotation_euler=(.05,.03*math.sin(2*pi*cps*t),0);N.arm(-1,(-.55,-.60,1.42+.04*math.sin(3*t)) if up else(-.52,-.2+.2*math.sin(2*pi*cps*t),.90),hint=(-1,.2,-.5));N.arm(1,(.50,.10-.24*math.sin(2*pi*cps*t),.90),hint=(1,.3,-.4))
    def riders(t,x0,sp,y=4.0):
        CR.follow(t,'genghis',(x0,y),1.5,sp,pack(10,5,1.3,2.3,2));p=Vector((x0,y,0))+Matrix.Rotation(1.5,3,'Z')@Vector((0,-sp*t,0));M.ride(t,p,1.5);G.idle(t,ex='smirk');G.T.rotation_euler=(.18,0,-.3);G.head(-.05,0,-.6);G.wind(t,.10,back=.8);G.arm(1,(.55,-.35,1.3+.15*math.sin(6*t)),hint=(1,.2,-.5));return p
    def wide(t,D,T):column(t,1.0);nap(t,.3-.6*t);riders(t,-15,4.2);move(t,D,(-.4,-9.6,2.5),(.5,-8.6,2.2),(-.2,1,1.5),(.3,1,1.6),34,34,5.6,(-1.0,-1.6,1.4))
    def napm(t,D,T):
        column(t,1.0);riders(t,-60,4.2);x=1.2-.6*t-.0;nap(t,x,-.95,'smirk',y=-3.45);N.face('smirk',look=(.4,0) if t<3 else(-.3,.0));N.head(.04*math.sin(4*pi*t),0,.55*pulse(t,1.8,4.4,.4)+.15);look((x-1.2,-7.3,1.65),(x+.62,-3.2,1.50),34,3.5,(x,-3.7,1.7))
    def whl(t,D,T):column(t,-1.2,.75,1.2,sy=1.75);nap(t,-9);riders(t,-60,4.2);look((.6-.75*t*.55,-3.95,.55),(1.1-.75*t*.55,-1.3,.62),30,3,(.8,-1.6,.5))
    def passing(t,D,T):column(t,-2.4);nap(t,-3.2-.6*t);riders(t,-9,4.6,4.6);move(t,D,(-1.0,-8.6,6.0),(1.0,-8.0,5.6),(0,1.6,.6),(.2,1.8,.7),32,32,8,(0,0,1))
    def talkG(t,D,T):
        column(t,30);nap(t,40);q='q09a';u=t-T[q];sp=3.2;x0=-8;p=riders(t,x0,sp,3.2);AL.location.x=p.x+1.6;AL.location.y=p.y-4.2;l=G.talk(t,q,'smirk',T[q]);L=loud(q,u);G.T.rotation_euler=(.12+.05*L,0,-.65);G.head(.10*L-.04,.06*math.sin(2*t),-.30);G.arm(1,(.50,-.52,1.35+.25*L+.06*math.sin(5*t)),hint=(1,.2,-.5));look((p.x+1.3,p.y-4.9,2.45),(p.x-.15,p.y,2.80),35,3.5,(p.x,p.y-.3,3))
    def talkN(t,D,T):
        column(t,1.8,.6);riders(t,-60,4.2);N.R.location=(-1.6,-1.8,0);q='q09b';sl,sr=N.loc.copy(),N.rz;N.loc,N.rz=Vector((-1.6,-3.55,0)),-.15;N.speak(t,q,T[q],'smirk',up=(.50,-.46,1.42));N.arm(-1,(-.50,-.28,.95),hint=(-1,.3,-.4));N.H.rotation_euler.z+=.25*math.sin(1.0*t);N.loc,N.rz=sl,sr;look((-1.75,-7.3,1.6),(-1.15,-3,1.5),36,3.2,(-1.6,-3.8,1.7))
    return dict(wide=(wide,None),nap=(napm,None),wheels=(whl,None),talkG=(talkG,None),talkN=(talkN,None),**{'pass':(passing,None)})
def set10():
    N=RIGS['napoleon'];M=MNT['alexander'];A=M.king;C0=[c for c in CANNONS][0];CS=Crowd('sol_napoleon');CA=Crowd('rd_alexander');kings.cannon(None,(0,0,-50),0,1.35);C1=CANNONS[-1];B=[Boom(C0,24,1.0),Boom(C1,24,1.0,seed=5)]
    FN=[o for o in bpy.data.objects if o.name.startswith('flag') and o.parent is None];FG=[];
    for f,(h,w) in zip(sorted(FN,key=lambda o:-o.location.x),((4.4,2.2),(3.4,1.6))):FG.append((f,assets.flag('genghis',tuple(f.location),h,w,seed=2,rz=.1)))
    i0=len(INSTS)
    for i in range(5):inst(soldier('genghis'),(0,0,-50),0,1.35)
    GS=INSTS[i0:];i0=len(INSTS)
    for i in range(24):inst(soldier('suntzu'),(0,0,-50),0,1.3)
    JS=INSTS[i0:];kings.genghis('sad',(1.0,-.7,0),-.05,pose='fists');G=RIGS['genghis'];DU=Dust(20);bn=empty('bundle',(0,0,0));ball(mat('cloak','#7a4a2a',rough=.8),.26,(0,0,.24),(1.1,.9,.9),bn);ball(mat('cloak','#7a4a2a'),.08,(0,0,.50),parent=bn);BN=tree_(bn)
    def on(n=0,a=0,g=0,gs=0,js=0,cs=0,cn=0,fl='n'):
        N.show(n);M.show(a);CA.show(a);G.show(g);vis(BN,g);vis([d['e'] for d in GS],gs);vis([d['e'] for d in JS],js);CS.show(cs)
        for c in(C0,C1):vis(tree_(c['e']),cn)
        if cn!=2:
            for b in B:b.at(-9)
            if cn==1:C0['e'].location=C0['loc'];C0['e'].rotation_euler=(0,0,C0['rz']);vis(tree_(C1['e']),0)
        for a_,b_ in FG:vis(tree_(a_),fl in('n','both'));vis(tree_(b_),fl in('g','both'))
        DU.trail(0,(0,0,0),0,on=False)
    L0,R0=C0['loc'].copy(),C0['rz']
    def fire(t,D,T):
        on(1,0,0,1,0,1,2,'g');flags(t)
        for c,x,y,r in((C0,2.9,-2.3,pi+.02),(C1,.9,-2.5,pi-.10)):c['loc']=Vector((x,y,0));c['rz']=r
        B[0].at(t-1.0 if t<3.3 else t-3.4);B[1].at(t-1.6 if t<3.6 else t-3.8);N.loc,N.rz=Vector((-1.0,-1.9,0)),pi-.5;N.idle(t,ex='angry');k=pulse(t,.3,5.6,.3);N.arm(1,vl(N.A[1]['ha'],(.58,-.62,1.62+.05*math.sin(9*t)),k),hint=(1,.2,-.5));N.head(-.05,0,.5)
        hits=(1.15,1.25,1.8,3.5,3.95)
        for i,d in enumerate(GS):
            x,y=-.4+1.35*i,2.6+.5*(i%2);u=t-hits[i];f=sm(u/.4);d['e'].location=(x,y+.9*f,.35*math.sin(pi*min(1,max(0,u/.4)))+.12*f);d['e'].rotation_euler=(-1.5*f if u>0 else .03*math.sin(5*t+i),0,.3*math.sin(i)+(0 if u>0 else .15*math.sin(4*t+i)))
        for i,d in enumerate(CS.L):
            sp=1.5;y=-4.0-.5*(i%2)+sp*max(0,t-1.8);ph=(t*1.5+i*.3)%1;d['e'].location=(-2.6+1.9*i,min(y,1.6),.03);d['e'].rotation_euler=(.06,0,pi);d['e'].instance_collection=soldier('napoleon',gait=2*pi*(int(ph*8)%8)/8)
        DU.burst(t-1.05 if t<3.3 else t-3.45,(1.6,3.0,.4),1.5);move(t,D,(.4,-8.2,2.5),(.9,-7.2,2.3),(1.3,2,1.35),(1.5,2,1.35),32,33,7,(1.5,-1,1));shake(t,1.0,.10);shake(t,1.6,.10);shake(t,3.4,.10)
    def reset_():C0['loc'],C0['rz']=L0.copy(),R0;N.loc,N.rz=Vector((2.5,1.1,0)),-.35
    def fall(t,D,T):
        reset_();on(1,0,1,0,0,1,0,'both');flags(t);k=ease(t,.5,1.5);k2=ease(t,1.5,2.4)
        for f,g in FG:g.rotation_euler=(.2*k,1.5*k**2,.1);f.location.z=-5*(1-k2);
        G.idle(t,ex='watch' if t<.8 else 'sad');dr=ease(t,1.0,1.8);G.T.rotation_euler=(.18*dr,0,0);G.head(-.22*pulse(t,.2,1.6,.3)+.22*dr,.10*dr,lerp(.45,-.05,dr));G.arm(1,vl((.52,-.36,1.25),(.40,-.14,.72),dr),hint=(1,.2,-.4));G.arm(-1,vl((-.52,-.36,1.25),(-.40,-.14,.72),dr),hint=(-1,.2,-.4));bn.location=(.2,-1.2,0)
        N.idle(t,ex='smirk');x=lerp(3.4,0,ease(t,2.0,3.6));w=2.0<t<3.6;N.body(dx=x*.9,dz=N.walk(2*pi*1.4*t,.38) if w else 0,rz=-.6*(w));g=ease(t,3.7,4.1);N.arm(1,vl(N.A[1]['ha'],(.42,-.30,2.0),g),hint=(1,.2,-.4));N.head(.18*g,0,-.4)
        for i,d in enumerate(CS.L):CS.set(d,(0,0,.16*abs(math.sin(4.2*t+i*1.7))))
        look((1.2,-5.0,1.55),(1.55,0,1.62),33,4,(1.2,-.6,1.6))
    def late(t,D,T):
        reset_();on(1,1,0,0,0,1,1,'n');[setattr(f,'location',Vector((f.location.x,f.location.y,0))) for f,_ in FG];flags(t);go=sm(t/2.4);x=lerp(-9.5,-2.4,go*.6+.4*min(1,t/2.4));mv=t<2.4;M.ride(t,(x,-.4,0),.98 if not mv else 1.25,'walk' if mv else 'stand',1.8,dz=0,pitch=.18*pulse(t,2.3,3.0,.2))
        A.idle(t,ex='calm' if t<3.3 else 'shock' if t<4.6 else 'sad');k=ease(t,.2,.8)*(1-ease(t,3.6,4.6));A.arm(-1,vl((-.50,-.36,1.02),(-.50,-.34,1.62),k),hint=(-1,.2,-.5));A.arm(1,vl((.40,-.28,.86),(.62,-.1,1.62),k),hint=(1,.2,-.5));z=0
        for t1,v in((2.9,-.5),(3.5,.5),(4.1,0)):z=lerp(z,v,ease(t,t1,t1+.25))
        A.head(.20*ease(t,4.4,5.0),0,z);A.wind(t,.08,back=.35*(1-go))
        for i,d in enumerate(CA.L):CA.set(d,(0,(1-go)*7,0),coll=riderc('alexander','walk' if mv else 'stand',int(((t*1.8+i*.3)%1)*8) if mv else 0))
        N.idle(t,ex='smirk');g=pulse(t,3.6,6.0,.3);N.arm(1,vl(N.A[1]['ha'],(.56,-.30,1.85+.12*math.sin(9*t)),g),hint=(1,.2,-.4));N.head(-.05,.05,.0);N.face('smirk',look=(-.6,-.1));CS.idle(t);move(t,D,(-.9,-9.0,1.7),(-.3,-8.0,1.7),(-.2,1,1.95),(-.1,1,1.95),32,32,5.6,(-1.0,-.2,2.2))
    def jade(t,D,T):
        reset_();on(js=1,fl='x');[vis(tree_(b),0) for _,b in FG]
        for i,d in enumerate(JS):
            ph=(t*1.0)%1;x=-8.5+1.25*(i//2)+1.25*2*t/4*1.0;y=-.5+1.0*(i%2);d['e'].location=(x,y,H(x,y)+.03*abs(math.sin(2*pi*ph)));d['e'].rotation_euler=(.05,.03*math.sin(2*pi*ph),pi/2);d['e'].instance_collection=soldier('suntzu',gait=2*pi*(int(ph*8)%8)/8)
        look((-2.0,-6.6,1.2),(-1.4,2,1.55),34,5.6,(-1.5,-.5,1))
    def talkA(t,D,T):
        reset_();on(1,1,0,0,0,1,1,'n');flags(t);CS.idle(t);N.idle(t,ex='smirk');M.ride(t,(-2.4,-.4,0),.62,'stand',1,dz=0);A.speak(t,'q10a',T['q10a'],'sad',up=(.46,-.46,1.32),amp=.8);A.arm(-1,(-.56,-.30,1.02),rot=(0,-.55,0),hint=(-1,.2,-.5));u=t-T['q10a'];A.H.rotation_euler.x+=.08;A.H.rotation_euler.z-=.25;look((-.95,-4.9,2.75),(-1.95,0,2.75),38,3.2,(-2.3,-.7,2.9))
    def talkG(t,D,T):
        reset_();on(1,0,1,0,0,1,0,'n');flags(t);CS.idle(t);N.idle(t,ex='smirk');G.speak(t,'q10b',T['q10b'],'sad',up=(.48,-.46,1.16),amp=.8);u=t-T['q10b'];k=ease(u,5.2,6.0);G.H.rotation_euler.x+=.22*k;G.arm(-1,(-.44,-.28,.88),hint=(-1,.2,-.4));bn.location=(.15,-1.15,0);look((.55,-4.6,1.5),(1.10,0,1.45),35,3.4,(1.0,-.9,1.6))
    return dict(fire=(fire,None),fall=(fall,None),late=(late,None),jade=(jade,None),talkA=(talkA,None),talkG=(talkG,None))
def set11():
    S=RIGS['suntzu'];CS=Crowd('sol_suntzu');n0=len(REC);tz=S.loc.z;cg=mat('celadon','#9fc7ae');cp=empty('mycup',(0,0,0));n1=len(REC);scenes.cup((0,0,0),True,1.15)
    for o in REC[n1:]:o.parent=cp
    CP=tree_(cp);st=mat('steam','#ffffff',rough=1,emit=.15);SM=[ball(st,1,(0,0,-50),seg=12) for _ in range(10)];tp=next(o for o in bpy.data.objects if o.name.startswith('pot')).location.copy();bw=mat('bowl2','#6b3a1c',rough=.5);bowl=lathe(bw,[(0,.0),(.10,0),(.20,.10),(.185,.10),(.09,.03),(0,.03)],(tp.x+.1,tp.y-.1,tp.z-.02),seg=30)
    rice=[ball(mat('rice','#f6f2e4',rough=.6),.022,(tp.x+.1+.04*math.cos(i*2.1),tp.y-.1+.04*math.sin(i*2.1),tp.z+.03),seg=10) for i in range(4)]
    old=[o for o in live() if o not in CP and o.parent is None and o.type=='MESH' and o.data.materials and o.data.materials[0].name.startswith(('celadon','tea'))];PT=tree_(next(o for o in bpy.data.objects if o.name.startswith('pot')))
    def steam(t,p,on=True):
        for i,o in enumerate(SM):
            u=(t*.5+i/10)%1
            if not on:o.scale=(0,0,0);continue
            o.location=Vector(p)+Vector((.05*math.sin(5*u+i),0,.05+.55*u));o.scale=((.016+.03*u)*(1-u),)*3
    def climb(t,D,T):
        CS.show(True)
        vis([bowl]+rice,False);vis(CP,False);vis(old,True);vis(PT,True);flags(t);steam(t,tp+Vector((.1,0,.3)))
        for i,d in enumerate(CS.L):
            dl=.25+.045*i;k=min(1,max(0,(t-dl)/1.5));v=Vector((d['loc'].x*.35,d['loc'].y*.5+1.2,-1.9))*(1-k);ph=(t*1.5+i*.31)%1;d['e'].location=d['loc']+v+Vector((0,0,.05*abs(math.sin(2*pi*ph))*(k<1)));d['e'].rotation_euler=(0,0,d['rot']);d['e'].instance_collection=soldier('suntzu',gait=2*pi*(int(ph*8)%8)/8) if k<1 else soldier('suntzu')
        S.idle(t,ex='calm');k=ease(t,.2,1.8);S.body(dy=1.5*(1-k),dz=-.55*(1-k)+.02*abs(math.sin(7*t))*(k<1));S.head(0,0,.2*math.sin(1.5*t))
        if t>2.4:S.face('smirk')
        move(t,D,(.7,-7.6,1.6),(.2,-6.4,1.7),(.2,0,1.5),(.2,0,1.55),30,31,5.6,(0,-.2,1.5))
    def hungry(t,D,T):
        S.show(False);vis(old+PT+CP,False);vis([bowl]+rice,True);steam(t,(0,0,0),False);flags(t);c=Vector((tp.x+.1,tp.y-.1,0))
        for i,d in enumerate(CS.L):
            vis([d['e']],i<17)
            if i>=17:continue
            fr=i<8;a=(-.10+(pi+.20)*i/7) if fr else (.12+(pi-.24)*(i-8)/8);r=1.12 if fr else 1.78;x,y=c.x+r*math.cos(a),c.y+r*math.sin(a)*.95;hop=max(0,math.sin(wv(2)*t-i*1.9))**6;d['e'].location=(x,y,tz+.10*hop+(0 if fr else .16));f=math.atan2(-(c.x-x),(c.y-y))+pi;d['e'].rotation_euler=(.16+.05*math.sin(wv(2)*t+i),.05*math.sin(wv(4)*t+i),math.atan2(c.x-x,-(c.y-y))+.18*math.sin(wv(4)*t+i*2));d['e'].instance_collection=soldier('suntzu')
        look((c.x+.25,c.y-3.6,tz+1.75),(c.x,c.y+.25,tz+.62),32,4,(c.x,c.y,tz+.6))
    def talk(t,D,T):
        S.show(True);vis([bowl]+rice,False);vis(old+PT,True);vis(CP,True);CS.show(True);flags(t);CS.idle(t);q='q11a';u=t-T[q];S.speak(t,q,T[q],'smirk',up=(.46,-.48,1.20),look=(0,0),amp=.8);h=S.arm(1,vl((.36,-.50,1.12),(.10,-.50,1.50),pulse(u,4.0,6.6,.4))+Vector((0,0,.03*math.sin(3*t))),hint=(1,.2,-.6));cp.location=S.w(h+Vector((0,-.07,.05)));steam(t,cp.location+Vector((0,0,.12)))
        if u>4.4:S.face('calm')
        look((-.1,-4.1,1.72),(.22,0,1.62),35,3.4,(0,-.5,1.6))
    return dict(climb=(climb,None),hungry=(hungry,None),talk=(talk,None))
def set12():
    S=RIGS['suntzu'];TT=.82;cr=[o for o in bpy.data.objects if o.name.startswith('crane') and o.parent is None][:3];FG=[d for d in INSTS if d['c'].startswith('bk_sol_')];LI=[o for o in bpy.data.objects if o.type=='LIGHT' and o.data.type=='POINT'];FL=[o for o in live() if o.type in('MESH','CURVE') and o.data.materials and o.data.materials[0] and o.data.materials[0].name.startswith('fire')];E0=[l.data.energy for l in LI];br=empty('brush',(0,0,-50));cyl(mat('brw','#7a3f1c',rough=.4,coat=.5),.013,.013,.34,(0,0,.20),parent=br,seg=12,bevel=0);lathe(mat('brh','#1a1512',rough=.7),[(.014,.05),(.02,.02),(.012,-.02),(0,-.05)],parent=br,seg=12);BR=tree_(br);C0=[c.location.copy() for c in cr]
    # forged letter that folds into a crane
    pp=mat('paper','#f4efe2',rough=.7);sh=box(pp,(.42,.30,.010),(0,0,-50),bevel=0)
    def room(t,brush=False,cr2=True):
        for i,(l,e) in enumerate(zip(LI,E0)):l.data.energy=e*(1+.10*math.sin(wv(.5)*t+i*2)+.07*math.sin(wv(.31)*t+i))
        for i,f in enumerate(FL):f.scale=(1,1,1+.05*math.sin(wv(.5)*t+i*2)) if False else (1,1,1)
        vis(BR,brush);sh.location.z=-50;cr[0].location=C0[0];cr[0].scale=(1.25,)*3;cr[0].rotation_euler=(0,0,-.5)
        for i in(1,2):
            a=wv(6)*t+i*3;cr[i].location=C0[i]+Vector((.22*math.sin(a),.10*math.cos(a),.09*math.sin(2*a)));cr[i].scale=(1.15,1.15,1.15*(1+.9*math.sin(wv(.6)*t+i)));cr[i].rotation_euler=(0,.15*math.sin(a),(-.9 if i==1 else .8)+.3*math.cos(a))
        for d in FG:d['e'].location=d['loc'];d['e'].rotation_euler=(0,0,d['rot'])
    def nothing(t,D,T):
        room(t);S.idle(t,ex='calm',sway=.5);S.head(.05+.03*math.sin(wv(4)*t),0,.02);look((.2,-4.7,1.95),(.1,0,1.40),32,3.2,(-.15,-.1,1.7))
    def forge(t,D,T):
        room(t,True);S.idle(t,ex='watch');w=ease(t,.3,.8)*(1-ease(t,3.9,4.3));x=-.28+.22*((t*1.3)%1);y=-.50-.0*t;h=vl((.22,-.48,1.02),(x+.10,-.66+.03*math.sin(17*t),.98+.012*math.sin(23*t)),w);S.T.rotation_euler=(.20*w,0,0);h=S.arm(1,h,hint=(1,.2,-.6));bpy.context.view_layer.update();p=S.A[1]['H'].matrix_world.translation;br.location=p+Vector((-.03,-.05,-.12));br.rotation_euler=(.25,.18*math.sin(17*t),0);S.head(.20*w,0,.05*math.sin(3*t));S.face('watch',look=(-.4+.6*((t*1.3)%1),.6) if w>.5 else(0,.1))
        if t>1.2:
            S.arm(-1,vl(S.A[-1]['ha'],(-.30,-.58,1.02),ease(t,1.2,1.7)),hint=(-1,.2,-.6))
        # flick the crane away with the forged orders
        k=ease(t,4.3,4.7);
        if t>4.2:S.arm(1,vl((.30,-.60,1.08),(.50,-.58,1.42),ease(t,4.6,4.95)),hint=(1,.2,-.6));vis(BR,False);S.T.rotation_euler=(.10,0,.1)
        if t>4.75:crane_go(cr[0],t,C0[0],(3.4,-1.6,3.0),4.75,6.6,1.25,arc=.35);S.head(-.10,0,.45*ease(t,4.9,5.6));S.face('smirk',look=(.6,-.3))
        look((.35,-3.9,1.80),(.12,0,1.38),32,3.0,(-.1,-.3,1.6))
    def chess(t,D,T):
        room(t);S.idle(t,ex='watch');ks=[(FG[0],.4,1.5),(FG[1],1.7,2.7)];S.T.rotation_euler=(.24,0,.28);S.head(.16,0,.18);tgt=None
        for d,a,b in ks:
            k=ease(t,a+.25,b);d['e'].location=d['loc']+Vector((-.34*k,-.10*k,.0));d['e'].rotation_euler=(.10*math.sin(20*t)*(0<k<1),0,d['rot'])
        pts=[(0,(.36,-.50,1.10)),(.55,(.70,-.72,1.02)),(1.5,(.44,-.78,1.02)),(1.75,(.74,-.60,1.12)),(1.95,(.86,-.70,1.02)),(2.7,(.60,-.76,1.02)),(3.4,(.40,-.50,1.10))];h=Vector(pts[-1][1])
        for (a,p),(b,q) in zip(pts,pts[1:]):
            if a<=t<b:h=vl(p,q,sm((t-a)/(b-a)));break
        S.arm(1,h,hint=(1,.2,-.6));S.face('watch' if t<3.3 else 'smirk',look=(.6,.5) if t<3.3 else(.1,.1))
        if t>3.4:S.head(.02,0,0);S.T.rotation_euler=(.10,0,.1)
        look((1.35,-3.75,1.80),(.58,-.6,1.26),33,3.0,(1.0,-1.0,1.0))
    def talker(q,cam,ex='smirk',up=(.44,-.52,1.36),turn=0,extra=None):
        def f(t,D,T):
            room(t);S.speak(t,q,T[q],ex,up=up,turn=turn,look=(0,0),both=q in('q08b','q16a'))
            if extra:extra(t,t-T[q])
            look(*cam)
        return f
    def exC(t,u):
        k=pulse(u,5.0,8.6,.4)
        if u>4.6:cr[0].location=vl(C0[0],S.w((.44,-.60,1.52)),ease(u,4.6,5.2));S.arm(1,vl((.36,-.5,1.1),(.44,-.55,1.34),ease(u,4.4,5.2)),hint=(1,.2,-.6));cr[0].scale=(1.25,1.25,1.25*(1+.7*math.sin(12*t)*(u<5.3 or u>7.9)))
        if u>7.9:cr[0].location=vl(S.w((.44,-.60,1.52)),(2.8,-1.8,2.9),ease(u,7.9,8.9))
    def exD(t,u):
        if u>8.2:S.face('happy');S.head(.10*math.sin(3*(u-8.2)),0,0)
    def exA(t,u):
        k=pulse(u,5.6,9.4,.4);S.arm(-1,vl(S.A[-1]['ha'],(-.44,-.50,1.24+.09*abs(math.sin(5.2*u))),k),hint=(-1,.2,-.6))
    return dict(nothing=(nothing,None),forge=(forge,None),chess=(chess,None),talkA=(talker('q08a',((.45,-3.6,1.80),(.02,0,1.52),36,2.8,(-.1,-.3,1.7)),extra=exA),(.12,0,.92,1)),talkB=(talker('q08b',((-.75,-3.05,1.72),(-.10,0,1.58),40,2.8,(-.15,-.3,1.7))),(.10,0,.95,1)),talkC=(talker('q13a',((.75,-3.7,1.75),(.22,0,1.50),35,2.8,(-.1,-.3,1.7)),extra=exC),(.08,0,1,1)),talkD=(talker('q16a',((.05,-3.3,1.85),(-.10,0,1.58),36,2.8,(-.1,-.3,1.7)),extra=exD),(.10,0,.90,1)))
if __name__=='__main__':
    n=sys.argv[1];start(n);run(n,globals()['set'+n[1:]]())
