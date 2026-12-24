"""sets s13 to s17"""
import sys
from anim import *
from setA import pack,crane_go
from setB import Dust,shake
_sm0=scenes.summit
def _summit(*a):
    f=_sm0(*a);scenes.summit_fn=f;return f
scenes.summit=_summit
def bymat(*p):
    return [o for o in live() if o.type in('MESH','CURVE') and o.data.materials and o.data.materials[0] and o.data.materials[0].name.startswith(p)]
def flakes():return [o for o in bpy.data.objects if o.type=='MESH' and o.data.materials and o.data.materials[0] and o.data.materials[0].name.startswith('flake')]
def tops(p):return [o for o in bpy.data.objects if o.parent is None and o.name.startswith(p)]
def path(t,P0,rz,sp):p=Vector((*P0,0))+Matrix.Rotation(rz,3,'Z')@Vector((0,-sp*t,0));p.z=H(p.x,p.y);return p
def gait8(t,cps,o=0):return 2*pi*(int(((t*cps+o)%1)*8)%8)/8
def set13():
    vis(flakes(),False);M=MNT['alexander'];A=M.king;M.h=H;CA=Crowd('rd_alexander',H);CS=Crowd('sol_suntzu');AR=bymat('arrow','fletchr');ground=[o for o in AR if o.location.z<1.2];fly=[o for o in AR if o.location.z>=1.2];G=Vector((5.0,4.6,0));th=-.92;nrm=Vector((math.sin(th),-math.cos(th),0));side=Vector((-nrm.y,nrm.x,0));CR=math.pi+th-pi*0;RZ=math.atan2(-nrm.x,nrm.y)
    SN=Snow((0,0,-1),(22,22,10),2600,.028);DU=Dust(40,'#f1f5f8');D2=Dust(40,'#f1f5f8',seed=6);kings.napoleon('smirk',(-50,-50,0),0,pose='point');N=RIGS['napoleon'];i0=len(CANNONS)
    CP=[]
    for i in range(4):p=G+nrm*7.6+side*(i-1.5)*2.0;CP.append(p);kings.cannon(None,(p.x,p.y,-.03),RZ,1.4)
    CN=CANNONS[i0:];BM=[Boom(c,20,1.0,seed=i+3) for i,c in enumerate(CN)];CO=[o for c in CN for o in tree_(c['e'])];i0=len(INSTS)
    for i in range(12):inst(soldier('napoleon'),(0,0,-50),RZ,1.3)
    NS=INSTS[i0:];ar=mat('arrow2','#6b3c1d',rough=.6);fl=mat('fletch2','#b3261e',rough=.8);tip2=mat('arrowtip2','#c9d2da',metal=1,rough=.3);rr=random.Random(4);FA=[]
    for i in range(22):e=empty('fa',(0,0,-50));between(ar,(-.34,0,0),(.34,0,0),.018,.018,e,seg=6,bevel=0);between(tip2,(.33,0,0),(.50,0,0),.055,.002,e,seg=4,bevel=0);box(fl,(.18,.016,.13),(-.29,0,0),parent=e,bevel=0);box(fl,(.18,.13,.016),(-.29,0,0),parent=e,bevel=0);FA.append((e,rr.uniform(-1,1),rr.uniform(-1,1),rr.uniform(0,1.5)))
    def on(t,a=0,ca=0,n=0,snow=1,c=(0,0,-1),gr=0):
        M.show(a);CA.show(ca);N.show(n);vis(CO,n);vis([d['e'] for d in NS],n);vis(ground,gr);vis(fly,False);SN.show(snow);SN.at(t,c=c);CS.idle(t,amp=1.3)
        if not n:[b.at(-9) for b in BM]
        DU.trail(0,(0,0,0),0,on=False);D2.trail(0,(0,0,0),0,on=False)
        for e,*_ in FA:e.location.z=-50
        AL.location=AL0
    AL=next(o for o in bpy.data.objects if o.type=='LIGHT' and o.data.type=='AREA');AL0=AL.location.copy()
    def shoot(t,a,b,spread=2.5,dur=.9):
        """arrows fly from a to b"""
        a,b=Vector(a),Vector(b)
        for e,u,v,dl in FA:
            q=((t+dl)%1.5)/dur
            if q>=1.15:continue
            q=min(q,1);o=Vector((u*spread,v*spread,0));p=lambda k:a.lerp(b,k)+o*(.5+.5*k)+Vector((0,0,1.6*4*k*(1-k)*.5))
            P,Q=p(q),p(min(1.02,q+.02));d=(Q-P) if q<1 else (p(1)-p(.97));e.location=P;e.rotation_euler=d.to_track_quat('X','Z').to_euler()
    def king(t,ex='angry',up=True):
        A.idle(t,ex=ex);A.T.rotation_euler=(.18,.03*math.sin(4*t),.05*math.sin(5*t));A.head(-.12,0,.10*math.sin(1.7*t));A.wind(t,.13,back=.85);A.arm(1,(.42,-.45,1.0),hint=(1,.2,-.4));A.arm(-1,(-.46,-.22,1.90+.05*math.sin(6*t)) if up else (-.44,-.34,1.2),rot=(0,.2*math.sin(5*t),0),hint=(-1,.2,-.4))
    def wall(t,D,T):
        on(t,c=(5,4.6,-1));c=G+nrm*8.2+side*(-1.2);look((c.x,c.y,1.5),(G.x+side.x*.6,G.y+side.y*.6,3.05),31,8,G)
        for i,d in enumerate(CS.L):
            if i%4==1:CS.set(d,(0,0,0),(.10+.08*math.sin(wv(4)*t),0,.9*math.sin(wv(4)*t+i)))
    PK=pack(7,4,1.7,2.4,3)
    def charge(t,D,T):
        rz=1.72;P0=(-19.5,-3.6);sp=4.1;p=path(t,P0,rz,sp);on(t,1,1,c=(p.x,p.y+8.5,-1));M.ride(t,p,rz);king(t);CA.follow(t,'alexander',P0,rz,sp,PK);DU.trail(t,p,rz,1.2);D2.trail(t+.2,p+Vector((-2.6,.8,0)),rz,1.2);AL.location=p+Vector((0,-6,4));look((p.x+2.3,p.y-6.2,1.35),(p.x-.35,p.y,2.15),30,5.6,p+Vector((0,-.2,2.4)));shake(t%.45,0,.018)
    def front(t,D,T):
        rz=.30;P0=(-12.5,15.5);sp=4.8;p=path(t,P0,rz,sp);on(t,1,1,c=(p.x,p.y+7.5,-1));M.ride(t,p,rz,cps=2.4);king(t);A.face('angry',mouth='t3' if (t*2)%1<.6 else 't2');CA.follow(t,'alexander',P0,rz,sp,[(-1.8,1.6),(1.8,1.6),(-3.4,2.8),(3.4,2.8),(-.9,3.8),(1.1,4.2),(-2.6,5)]);DU.trail(t,p,rz,1.2)
        f=Vector((math.sin(rz),-math.cos(rz),0));k=lerp(7.4,4.3,t/D);c=p+f*k+Vector((-.5,0,0));shoot(t,c+Vector((1.5,-1,3.6)),p-f*4+Vector((0,0,.2)),3.2,.8);AL.location=c+Vector((-2,-1,3));look((c.x,c.y,1.35),(p.x+.1,p.y,2.25),30,4,p+Vector((0,0,2.5)));shake(t%.4,0,.02)
    def ready(t,D,T):
        q='q13b';u=t-T[q];on(t,1,1,c=(-1.5,8.5,-1),gr=0);M.ride(t,(-1.55,-.7,0),.80,'paw' if (t%4.2)<2.6 else 'stand',.8);A.speak(t,q,T[q],'angry',up=(.50,-.46,1.42));A.wind(t,.10,back=.4)
        k=max(pulse(u,.1,2.6,.3),pulse(u,8.2,11,.35));A.arm(-1,vl((-.46,-.40,1.05),(-.46,-.16,1.92+.04*math.sin(7*t)),k),hint=(-1,.2,-.4))
        if 5.4<u<7.0:A.face('sad');A.head(.08,.05,.1)
        if u>8.3:A.face('happy' if int(t*3)%2 else 'angry',mouth='t3')
        for i,d in enumerate(CA.L):CA.set(d,(0,0,0),(0,0,.05*math.sin(2*t+i)),riderc('alexander','paw' if i%2 else 'stand',int((t*.8+i*.3)%1*8) if i%2 else 0))
        look((-.35,-5.6,2.35),(-.95,0,2.75),35,4,(-1.5,-.9,3.0))
    def crash(t,D,T):
        rz=RZ;P0=G+nrm*(15.0)-side*.4;P0=(P0.x,P0.y);sp=5.4;p=path(t,P0,rz,sp);on(t,1,1,c=(5,4.6,-1));M.ride(t,p,rz,cps=2.6);king(t);CA.follow(t,'alexander',P0,rz,sp,[(-2.3,.5),(2.3,.7),(-4.3,1.3),(4.3,1.1),(-6.3,2.0),(6.3,2.2),(-8.2,2.6)],cps=2.6);DU.trail(t,p,rz,1.3);shoot(t,G+Vector((0,0,3.8)),p+Vector((0,0,.2)),3.2,.7);c=p+nrm*5.9+side*.7;look((c.x,c.y,2.2),(p.x-nrm.x*3,p.y-nrm.y*3,2.35),29,5.6,p+Vector((0,0,2.4)));shake(t%.38,0,.03)
    def guns(t,D,T):
        on(t,n=1,c=(2,2,-1));mv=2.6*(1-sm(t/2.2));f=-nrm;fire_=(2.7,3.0,3.3,3.6)
        for i,b in enumerate(BM):b.at(t-fire_[i] if t<4.7 else t-(4.8+.10*i),move=-mv if t<2.6 else 0);wheels(b.c,-mv/(.33*1.4))
        for i,d in enumerate(NS):
            j=i%4;k=i//4;p=CP[j]+nrm*(1.5+.8*k+mv+(.3 if k else 0))+side*((-.5,.5,0)[k]);ph=t*1.3+i*.3;w=t<2.2;d['e'].location=(p.x,p.y,H(p.x,p.y)+(.03*abs(math.sin(2*pi*ph)) if w else .10*abs(math.sin(4*t+i))*(t>4.7)));d['e'].rotation_euler=(.12 if w and k<2 else .02,0,RZ+.08*math.sin(3*t+i));d['e'].instance_collection=soldier('napoleon',gait=gait8(t,1.3,i*.3)) if w else soldier('napoleon')
        n0=CP[3]+nrm*1.0+side*1.25;N.loc=Vector((n0.x,n0.y,0));N.rz=RZ-.55;N.idle(t,ex='angry');k=pulse(t,.3,5.8,.3);N.arm(-1,vl(N.A[-1]['ha'],(-.50,-.62,1.62+.05*math.sin(9*t)),k),hint=(-1,.2,-.5));N.head(-.05,0,.3)
        for u0,q in((2.95,-1.2),(3.5,1.5),(5.0,.2)):
            if 0<t-u0<1.5:DU.burst(t-u0,G+nrm*.6+side*q+Vector((0,0,1.7)),1.5)
        c=G+nrm*15.4+side*1.0;look((c.x,c.y,3.4),(G.x,G.y,1.75),26,8,CP[1]);[shake(t,x,.06) for x in(*fire_,4.8)]
    return dict(wall=(wall,None),charge=(charge,None),front=(front,None),ready=(ready,None),crash=(crash,None),guns=(guns,None))
def hcol(i,nod,n=8):return horsec('alexander','stand',i,n,nod=nod)
def set14():
    vis(flakes(),False);HS=next(d for d in INSTS if abs(d['loc'].x-1.25)<.01 and abs(d['loc'].y-.9)<.01);HP=tree_(tops('hp')[0]);SW=tree_(tops('sw')[0]);FL=tree_(tops('flag')[-1]);MB=bymat('snowp');SN=Snow((0,2.2,-1),(13,9,7),1100,.018);WS=[x for g_ in ()for x in g_]
    kings.alexander('calm',(.30,-.45,0),.15);A=RIGS['alexander'];kings.suntzu('calm',(.55,-.25,0),-.10,pose='sleeves',crane=False);S=RIGS['suntzu'];cr=kings.paper_crane(None,(0,0,-50),(0,0,0),1.2);CRT=tree_(cr);ln=set(o.name for o in bpy.data.objects);area((-3,-5,3),(0,0,1.4),4,150,'#ffe6cc');AL=next(o for o in bpy.data.objects if o.name not in ln);br=empty('hb',(0,0,-50));box(mat('stool','#6b3a1c',rough=.4),(.20,.09,.05),(0,0,0),parent=br,bevel=.01);box(mat('bris','#e8d9b5',rough=.9),(.18,.08,.05),(0,0,-.045),parent=br,bevel=.004);BT=tree_(br);DN=Dust(16,'#f1f5f8')
    gp=next(o for o in A.A[-1]['H'].children_recursive if o.type=='MESH' and o.data.materials and o.data.materials[0].name.startswith('grip'));WS=tree_(gp.parent)
    e0=HS['e'];L0,R0=HS['loc'].copy(),HS['rot']
    def horse_(p,rz,coll,z=0):e0.location=(p[0],p[1],H(p[0],p[1])+z);e0.rotation_euler=(0,0,rz);e0.instance_collection=coll
    def on(t,a=0,s=0,rel=1,crane=0,brush=0):
        A.show(a);S.show(s);vis(HP+SW+FL+MB,rel);vis(CRT,crane);vis(BT,brush);SN.at(t);flags(t);DN.trail(0,(0,0,0),0,on=False);bpy.context.scene.camera.data.dof.use_dof=True
        if rel:vis([o for o in MB if o.location.x>1],False)
    def nodl(t,per,base,amp):j=int((t/per)%1*12)%12;return hcol(200+int(base*100)*20+j,base+amp*math.sin(2*pi*j/12))
    def brush(t,D,T):
        on(t,a=1,rel=0,crane=1,brush=1);vis(WS,False);horse_((1.45,.55),1.15,nodl(t,2.4,.10,.10));A.idle(t,ex='calm');st=1-ease(t,5.2,5.5);s=.5+.5*math.sin(5.2*t);h=A.arm(1,vl((.52,-.30,1.1),(.66,.12,1.12+.42*s),st),hint=(1,-.3,-.6));bpy.context.view_layer.update();p=A.A[1]['H'].matrix_world.translation;br.location=p+Vector((.06,.06,-.02));br.rotation_euler=(1.3,0,-.4);g=.5+.5*math.sin(1.9*t);A.arm(-1,vl(A.A[-1]['ha'],(-.52,-.40,1.18+.12*math.sin(4*t)),g*st),hint=(-1,.2,-.6))
        A.head(-.04+.05*math.sin(6*t)*st,.10*math.sin(1.7*t),lerp(-.40,.55,st));A.T.rotation_euler=(0,.05*(s-.5),.18*st)
        m=('t1','t2','t3','t2','t1')[int(t*8)%5];A.face('happy' if t<5.2 else 'watch',**({'mouth':m} if t<5.2 and (t%2.6)<1.9 else {}))
        crane_go(cr,t,(-4.2,-1.2,3.4),(-.95,-1.0,1.78),3.6,5.3,1.1,arc=.3)
        if t>5.3:cr.location=(-.95,-1.0,1.78+.03*math.sin(6*t));cr.scale=(1.1,1.1,1.1*(1+.8*math.sin(16*t)))
        if t>6.1:A.face('shock');A.head(-.1,.08*math.sin(24*t),-.45);A.body(dz=.05*abs(math.sin(16*t)))
        look((-.1,-5.1,1.65),(.62,0,1.50),33,3.5,(.3,-.7,1.7))
    def alone(t,D,T):on(t);horse_(L0,R0,nodl(t,4,.42,.12));look((-.1,-5.6,.95),(.1,0,1.12),36,3.2,(-.4,-.6,.6))
    def helmet(t,D,T):
        on(t);k=ease(t,.6,2.6);horse_((1.05,.10),-1.35,hcol(400+int(k*10),.35+.62*k));move(t,D,(-1.15,-3.4,.62),(-.95,-2.7,.60),(-.45,0,.62),(-.62,0,.50),36,38,2.4,(-.9,-.8,.4))
    def leave(t,D,T):
        on(t);p=Vector((1.0,.6,0))+Vector((.80,.60,0))*.95*t;rz=math.atan2(.80,-.60);horse_(p,rz,horsec('alexander','walk',int(t*1.05%1*8)));look((-.45,-4.4,.80),(.25,1,1.0),33,4,(-.4,-.7,.6))
    def sun(t,D,T):
        on(t,s=1);vis(SW,False);horse_((6,9),2.0,horsec('alexander','walk',int(t*.9%1*8)));q='q14a';u=t-T[q];S.speak(t,q,T[q],'watch' if u<5.6 else 'smirk',up=(.44,-.48,1.18),amp=.8);d=pulse(u,-2,.6,.4)+pulse(u,2.6,5.0,.5);S.head(.12*d,0,lerp(0,-.35,d));look((-.25,-4.9,1.25),(.0,0,1.25),34,4,(.4,-.6,1.5))
        if u>7:S.face('calm',eye='closed') if False else S.H.rotation_euler.__setitem__(0,.22*ease(u,7,7.8))
    def last(t,D,T):
        on(t,a=1,rel=0);q='q14b';e0.location=(0,0,-60);A.speak(t,q,T[q],'sad',up=(.42,-.40,1.0),amp=.6);u=t-T[q]
        A.arm(-1,(-.62,-.10,.80),hint=(-1,-.2,-.3));A.arm(1,vl((.62,-.10,.80),(.30,-.62,1.45),pulse(u,.2,4.0,.6)),hint=(1,-.2,-.3));A.head(-.04+.02*math.sin(2*t),.03*math.sin(1.1*t),.05*math.sin(.9*t));A.R.location=(0,-1.5,.30);A.R.rotation_euler=(-pi/2,0,.05);off=4.75
        if t>off:
            f=0 if t>off+.45 else (1 if int(t*12)%2 else .25);A.face('sad',on=f)
            if t>off+.45:A.scr.data.materials[0]=DK
            A.arm(1,vl((.30,-.62,1.45),(.62,-.08,.80),ease(t,off-.4,off+.4)),hint=(1,-.2,-.3))
        SN.at(t,c=(0,0,-1.5));look((.18,-.45-.02*t,3.7-.05*t),(.02,.02,0),35,3.2,(0,.1,.75))
    DK=mat('dead','#050506',rough=.10,coat=1);kings_=None
    def sz(f):
        def g(t,D,T):AL.location=(-3,-5,3);f(t,D,T)
        return g
    return {k:(sz(f),b) for k,f,b in(('brush',brush,None),('alone',alone,None),('helmet',helmet,None),('leave',leave,None),('sun',sun,(.08,0,.92,1)),('last',last,None))}
def set15():
    vis(flakes(),False);N=RIGS['napoleon'];CS=Crowd('sol_napoleon');P0=Vector((-.9,-.6,0));SP=bymat('snowp');SN=Snow((0,1.6,-1),(14,9,7),1500,.018);SF=Snow((0,-1.4,-1),(9,5,6),700,.013,seed=5);C0=[c for c in CANNONS]
    for o in SP:
        w=o.matrix_world.translation if False else o.location.copy();par=N.H if w.z>2 else N.T
        bpy.context.view_layer.update();m=par.matrix_world.inverted()@o.matrix_world.copy();o.parent=par;o.matrix_parent_inverse=Matrix();o.matrix_basis=m
    FR=[assets.fire(None,(.9,-.1,.02),.8)];FT=[o for o in tree_(FR[0])];FTm=[o for o in FT if o.type!='LIGHT'];lg=mat('barkl','#4a2f1c',rough=.9);LG=[cyl(lg,.06,.06,.8,(.9+.12*math.cos(a),-.1+.12*math.sin(a),.07),(pi/2-.12,0,a),seg=10) for a in(0,1.05,2.1)]
    def on(t,snow=1,pile=1,fire=0):
        SN.at(t);SF.at(t,n=max(1,round(LP[0]*1.3/6)));SN.show(snow);SF.show(snow>1);vis(SP,pile);vis(FT+LG,fire);CS.show(True);N.R.rotation_euler=(0,0,N.rz)
        for o in FTm:o.scale=(1,1,1)
        FR[0].scale=(.8+.05*math.sin(wv(.4)*t),)*2+(.8+.14*math.sin(wv(.5)*t)+.08*math.sin(wv(.31)*t),)
    def shiver(t,a=1):return .035*a*math.sin(wv(.125)*t)
    def stroll(t,D,T):
        on(t,1,0);x=lerp(2.6,-2.9,t/D);cps=1.25;ph=2*pi*cps*t;N.idle(t,ex='smirk' if t<2.4 else 'happy');dz=N.walk(ph,.42);N.R.location=(x,-1.1,dz);N.R.rotation_euler=(0,0,-1.0);N.T.rotation_euler=(-.06,.06*math.sin(ph),.05*math.sin(ph));N.head(-.10,.05*math.sin(ph),.35*math.sin(.9*t)+.2);N.arm(-1,(-.50,-.05+.30*math.sin(ph),.92),hint=(-1,.3,-.4));g=pulse(t,2.2,4.0,.35);N.arm(1,vl((.50,-.05-.30*math.sin(ph),.92),(.44,-.26,2.0),g),hint=(1,.2,-.4))
        for i,d in enumerate(CS.L):
            c=x+1.6+.85*(i//2);d['e'].location=(c,.3+.8*(i%2),.03*abs(math.sin(ph+i)));d['e'].rotation_euler=(.08,.05*math.sin(ph+i),-pi/2);d['e'].instance_collection=soldier('napoleon',gait=gait8(t,cps,i*.13))
        for c in C0:c['e'].location=(c['loc'].x,c['loc'].y+2.2,c['loc'].z)
        look((-.4,-6.6,1.35),(-.1,0,1.45),33,4,(x,-1.2,1.6))
    def camp(t,D,T):
        on(t,2,1,1);N.loc,N.rz=Vector((-.75,-.15,0)),.55;N.idle(t,ex='sad',sway=.3);s=shiver(t);N.body(dx=s,lean=(.12,s*.6,0));N.head(.08,s,.10);N.arm(-1,(-.24,-.55+s,1.12),hint=(-1,.2,-.6));N.arm(1,(.24,-.55-s,1.12),hint=(1,.2,-.6));N.R.rotation_euler=(0,0,.75)
        for i,d in enumerate(CS.L):
            a=.25+(pi-.5)*(i%9)/8 if i<9 else .35+(pi-.7)*(i-9)/8;r=1.75 if i<9 else 2.75;x,y=.9+r*math.cos(a)*1.1,-.1+r*math.sin(a);
            if i in(8,):x-=.3
            d['e'].location=(x+shiver(t+i*.03,.9),y,.05*abs(math.sin(wv(1)*t+i)));d['e'].rotation_euler=(.12,shiver(t+i*.05,1.3),math.atan2(.9-x,y+.1));d['e'].instance_collection=soldier('napoleon')
        for c in C0:c['e'].location=(c['loc'].x+3.0,c['loc'].y+3,c['loc'].z)
        look((.2,-6.0,1.7),(.35,0,1.30),32,4,(0,-.3,1.3))
    def march(t,D,T):
        on(t,2,1);N.loc,N.rz=P0.copy(),0;cps=1.05;sp=.85;ph=2*pi*cps*t;y=4.6-sp*t;N.idle(t,ex='angry' if t>3 else 'sad');dz=N.walk(ph,.40);N.R.location=(-.2,y-1.2,dz);N.R.rotation_euler=(0,0,.05);N.T.rotation_euler=(.16,.04*math.sin(ph),0);N.head(.05,shiver(t),.12*math.sin(.8*t));N.arm(-1,(-.24,-.50,1.10),hint=(-1,.2,-.6));N.arm(1,(.24,-.50,1.10),hint=(1,.2,-.6))
        if t>7.2:N.arm(-1,vl((-.24,-.50,1.10),(-.52,-.55,1.55),ease(t,7.2,7.6)),hint=(-1,.2,-.6))
        for i,d in enumerate(CS.L):
            c,r=i%6,i//6;x=-3.1+1.24*c;d['e'].location=(x-.2+(.35 if r%2 else 0),y+.9+1.25*r,.03*abs(math.sin(ph+i)));d['e'].rotation_euler=(.12,.04*math.sin(ph+i),0);d['e'].instance_collection=soldier('napoleon',gait=gait8(t,cps,.1*r+.02*c))
        for i,c in enumerate(C0):c['e'].location=((-2.9,2.6)[i%2],y+5.4,c['loc'].z);c['e'].rotation_euler=(0,0,0);wheels(c,sp*t/(.33*1.4))
        look((.5,y-6.6,1.35+.2*t/D),(.05,y,1.55),32,4,(-.2,y-1.4,1.6))
    def talk(t,D,T):
        on(t,2,1);N.loc,N.rz=P0.copy(),-.10;q='q15a';u=t-T[q];N.speak(t,q,T[q],'sad',up=(.48,-.46,1.38),amp=.9);s=shiver(t);N.T.rotation_euler.y+=s*.7;N.H.rotation_euler.y+=s*1.2;N.R.location.x+=s*.4;N.arm(-1,(-.12,-.50+s,1.12),hint=(-1,.2,-.6))
        if u>9:N.head(.24*pulse(u,9,10.4,.3),s,0)
        cps=1.0;ph=2*pi*cps*t
        for i,d in enumerate(CS.L):
            x=8.0-.8*t+.95*(i//2)-1.5;d['e'].location=(x,1.5+.9*(i%2),.03*abs(math.sin(ph+i)));d['e'].rotation_euler=(.14,.04*math.sin(ph+i),-pi/2);d['e'].instance_collection=soldier('napoleon',gait=gait8(t,cps,i*.13))
        for i,c in enumerate(C0):c['e'].location=(8.5-.8*t+2.6*i+7,3.2,c['loc'].z);c['e'].rotation_euler=(0,0,-pi/2);wheels(c,.8*t/(.33*1.4))
        look((-.55,-4.9,1.5),(-.40,0,1.62),35,3.4,(-.9,-.9,1.7))
    return dict(stroll=(stroll,None),camp=(camp,None),march=(march,None),talk=(talk,None))
def set16():
    N=RIGS['napoleon'];fn=scenes.summit_fn;JS=[d for d in INSTS if d['c'].startswith('bk_sol_suntzu')];NS=[d for d in INSTS if d['c'].startswith('bk_sol_napoleon')];fg=[o for o in bpy.data.objects if o.name.startswith('flag') and o.parent is None];FN=next(o for o in fg if abs(o.location.x+2.7)<.01);WL=[o for o in fg if o.location.y>20 and abs((o.location-Vector((14.5,56,0))).xy.length)<11.5];WT=[x for o in WL for x in tree_(o)];CX,CY,a=14.5,56,-.22;q=Matrix.Rotation(a,3,'Z');fz=FN.location.copy();FJ=assets.flag('suntzu',tuple(fz),4.0,2.0,seed=3,rz=.1)
    i0=len(INSTS)
    for i in range(6):inst(soldier('suntzu'),(0,0,-50),0,1.3)
    GD=INSTS[i0:];i0=len(INSTS)
    for i in range(6):inst(soldier('napoleon'),(0,0,-50),0,1.3)
    XS=INSTS[i0:];DU=Dust(24);N0=Vector((-1.25,-.2,fn(-1.25,-.2)))
    def vally(t,adv):
        for i,d in enumerate(JS):
            p=d['loc']-q@Vector((0,adv,0));w=adv>.05;d['e'].location=p+Vector((0,0,.10*abs(math.sin(2*pi*t*1.1+i)) if w else .16*abs(math.sin(2.6*t+i*1.7))));d['e'].rotation_euler=(.04,.03*math.sin(2*pi*t+i),d['rot']+(0 if w else .18*math.sin(1.6*t+i)));d['e'].instance_collection=soldier('suntzu',gait=gait8(t,1.1,.02*(i%10))) if w else soldier('suntzu')
    def on(n=1,gd=0,ns=1,jf=0,nf=1,wf=1,cn=1):
        N.show(n);vis([d['e'] for d in GD],gd);vis([d['e'] for d in NS+XS],ns);vis(tree_(FJ),jf);vis(tree_(FN),nf);vis(WT,wf);FN.location=fz;FN.rotation_euler=(0,0,.1);DU.trail(0,(0,0,0),0,on=False)
        for c in CANNONS:vis(tree_(c['e']),cn)
    def down(t,D,T):
        on(0,0,0,1,0,0,0);flags(t);vally(t,max(0,8.6-1.12*t));vis([x for o in bpy.data.objects if o.name.startswith('flag') and o.parent is None and o.location.y>20 and any(m and m.name.startswith('fl#1f7a5a') for c in o.children if c.type=='MESH' for m in c.data.materials) for x in tree_(o)],False);c=Vector((CX,CY,0))+q@Vector((-9,-37,0));look((c.x+.25*t,c.y+.55*t,2.4-.15*t),(CX-1.0,CY-6,-7.4),33,16,(CX,CY-12,-8))
    def plant(t,D,T):
        on(1,1,1,1,t>5.6,0,0);flags(t);vally(t,0);k=sm(t/2.8);x=lerp(-6.4,-2.6,k);y=lerp(-2.2,-1.0,k);N.loc=Vector((x,y,fn(x,y)));N.rz=lerp(1.35,.9,ease(t,2.4,3.0)) if t<4.7 else lerp(.9,.15,ease(t,4.7,5.4));N.idle(t,ex='angry' if t<5.9 else 'happy');w=t<2.8
        if w:N.body(dz=N.walk(2*pi*1.6*t,.42),lean=(.12,0,0))
        gk=ease(t,.3,.9)*(1-ease(t,5.0,5.5));N.arm(1,vl(N.A[1]['ha'],(.42,-.62,1.60+.05*math.sin(9*t)),gk),hint=(1,.2,-.5));N.arm(-1,(-.46,-.22,.85),hint=(-1,.3,-.4))
        if t>5.6:g=ease(t,5.6,6.0);N.arm(1,vl(N.A[1]['ha'],(.56,-.28,1.86+.06*math.sin(9*t)),g),hint=(1,.2,-.4));N.arm(-1,vl(N.A[-1]['ha'],(-.56,-.28,1.86-.06*math.sin(9*t)),g),hint=(-1,.2,-.4));N.head(-.15*g,0,0)
        for i,d in enumerate(GD):
            u=t-(2.7+.28*i);f=sm(u/.4);gx,gy=-.5+.95*(i%3)+.4*(i//3),-.9+1.3*(i//3);x_=gx+1.3*f;d['e'].location=(x_,gy+.2*f,fn(x_,gy)+.12*f+.4*math.sin(pi*min(1,max(0,u/.4))));d['e'].rotation_euler=(0 if u<0 else -1.5*f,0,-pi/2+.2+(.2*math.sin(5*t+i) if u<0 else 0))
        for i,d in enumerate(NS+XS):
            tx,ty=((-4.5,-1.45,-.65,.15,.95)[i] if i<5 else -4.1+.95*(i-5)),(-1.9 if i<5 else 1.7)+.25*(i%2);kk=sm((t-.2-.06*i)/2.9);x_,y_=tx-4.6*(1-kk),ty-.6*(1-kk);mv=0<kk<1;hop=0 if t<5.8 else .17*abs(math.sin(5*t+i*1.7));d['e'].location=(x_,y_,fn(x_,y_)+hop+(.05*abs(math.sin(9*t+i)) if mv else 0));d['e'].rotation_euler=(.10 if mv else 0,0,1.45 if t<4.6 else .2*math.sin(i));d['e'].instance_collection=soldier('napoleon',gait=gait8(t,1.6,i*.2)) if mv else soldier('napoleon')
        jf=ease(t,4.6,5.3);FJ.location=fz;FJ.rotation_euler=(0,1.5*jf**2,.1)
        if t>5.5:vis(tree_(FJ),0)
        z=ease(t,5.6,5.9);FN.location=fz+Vector((0,0,2.4*(1-z)));DU.burst(t-2.75 if t<3.6 else t-3.65,(.2,-.6,fn(.2,-.6)+.4),1.2);look((-1.1+.3*sm(t/D),-8.2+.9*sm(t/D),2.3),(-1.3,0,1.75),32,8,(-1.6,-.8,1.6));shake(t,5.88,.08)
    def glass(t,D,T):
        on();flags(t);vally(t,0);N.loc,N.rz=N0,.75;k=ease(t,.5,1.2);N.idle(t,ex='happy' if t<1.0 else 'smirk');R1=N.A[-1]['ha'].copy();N.arm(-1,vl(R1+Vector((.05,.05,-.55)),R1,k));N.arm(1,vl((.46,-.20,.85),(.50,-.30,1.0),k),hint=(1,.3,-.4));N.head(-.05,-.05*k,.10*k);look((.15,-4.6,2.0),(-.75,0,1.75),36,4,(-1.2,-.7,2.0))
        for i,d in enumerate(NS+XS[:0]):d['e'].location=d['loc']+Vector((0,0,.12*abs(math.sin(4.5*t+i))));d['e'].rotation_euler=(0,0,d['rot'])
        vis([d['e'] for d in XS],False)
    def view(t,D,T):
        on(0);flags(t);vally(t,0);c=Vector((.6,-1.0,3.4));g=Vector((CX,CY,-9.5))+q@Vector((0,-14,2.2));w=ease(t,.9,2.0);p=(g+Vector((-13,5,9))).lerp(g,w)+Vector((.35*math.sin(1.7*t),0,.30*math.sin(2.3*t)));look(c,p,lerp(105,120,sm(t/D)),16,g)
        for d in NS+XS:d['e'].location.z=-50
        for i,d in enumerate(JS):
            if i%10 in(4,5) and i<20 and t>2.6:d['e'].rotation_euler=(0,.25*math.sin(8*t+i),d['rot']+pi+.1*math.sin(3*t));d['e'].location=d['loc']+Vector((0,0,.5*abs(math.sin(6*t+i))))
    def face(t,D,T):
        on();flags(t);vally(t,0);N.loc,N.rz=N0,.35;N.idle(t,ex='shock');R1=N.A[-1]['ha'].copy();N.arm(-1,vl(R1,R1+Vector((-.10,-.05,-.55)),ease(t,.15,.5)));N.arm(1,vl((.50,-.30,1.0),(.40,-.42,1.40),ease(t,.3,.6)),hint=(1,.3,-.4));N.head(-.05,.03*math.sin(30*t)*(t>.5),0);k=sm(t/D);look((-.6+.0*k,-4.0+.7*k,2.05),(-1.0,0,1.95),38,3.5,(-1.2,-.7,2.0))
        for i,d in enumerate(NS):d['e'].location=d['loc'];d['e'].rotation_euler=(0,0,d['rot'])
        vis([d['e'] for d in XS],False)
    return dict(down=(down,None),plant=(plant,None),glass=(glass,None),view=(view,None),face=(face,None))
def set17():
    S=RIGS['suntzu'];T_=.74;vis(bymat('celadon','tea'),False);old=tree_(tops('pot')[0]);vis(old,False);cr=tops('crane')[0];n0=set(o.name for o in bpy.data.objects);X=(-.72,-.26,.20,.66);YC=-.52;CU=[]
    for i,x in enumerate(X):e=empty('mc',(x,YC,T_));n=set(bpy.data.objects.keys());scenes.cup((0,0,0),False,1);[setattr(bpy.data.objects[k],'parent',e) for k in bpy.data.objects.keys() if k not in n];tea=cyl(mat('tea','#8a5a1e',rough=.08,coat=1),.1,.1,.004,(0,0,.1),parent=e,bevel=0,seg=28);CU.append((e,tea))
    n=set(bpy.data.objects.keys());scenes.teapot((0,0,0),0,.80);pot=next(bpy.data.objects[k] for k in bpy.data.objects.keys() if k not in n and k.startswith('pot'));stm=cyl(mat('teas','#a8691f',rough=.1,coat=1),.011,.011,1,(0,0,0),bevel=0,seg=12);st=mat('steam','#ffffff',rough=1,emit=.15);SM=[ball(st,1,(0,0,-50),seg=12) for _ in range(12)];i0=len(INSTS)
    for i in range(5):inst(soldier('suntzu'),(0,0,-50),0,1.25)
    FV=INSTS[i0:];hx={'genghis':(-2.55,-.55),'alexander':(-1.15,-2.2),'napoleon':(2.55,-.55)}
    def base_(t,five=0,filled=1,potp=(.95,-.70)):
        S.R.location=S.loc;vis([d['e'] for d in FV],five);stm.location.z=-50;pot.location=(potp[0],potp[1],T_);pot.rotation_euler=(0,0,.5)
        for i,(e,tea) in enumerate(CU):e.location=(X[i],YC,T_);e.rotation_euler=(0,0,0);vis([tea],filled>i if filled!=1 else True)
        for i,o in enumerate(SM):
            j=i%4;u=(t*.45+i/12)%1;o.location=Vector((X[j]+.03*math.sin(5*u+i),YC,T_+.14+.42*u));o.scale=((.012+.024*u)*(1-u)*(1 if filled==1 or filled>j else 0),)*3
        cr.location=(1.5+.2*math.sin(1.1*t),-.2,2.55+.10*math.sin(2*t));cr.scale=(1.2,1.2,1.2*(1+.9*math.sin(9*t)));cr.rotation_euler=(0,.15*math.sin(1.1*t),-.6)
    def hold(cx=0,z=1.18,y=-.52,hand=1,i=2):
        h=S.arm(hand,(hand*.34+cx,y,z),hint=(hand,.2,-.6));e=CU[i][0];e.location=S.loc+Vector(h)+Vector((0,-.07,-.02));return h
    def win(t,D,T):
        base_(t);S.idle(t,ex='happy');k=ease(t,.1,.7);hold(.05*k,lerp(1.10,1.72,k)+.03*math.sin(6*t));S.head(-.10*k,.05*math.sin(3*t),0);S.body(dz=.05*abs(math.sin(5*t))*k);S.arm(-1,vl(S.A[-1]['ha'],(-.50,-.42,1.45+.05*math.sin(6*t)),k),hint=(-1,.2,-.6));move(t,D,(.15,-5.0,1.7),(.05,-4.0,1.65),(.03,0,1.50),(.03,0,1.52),35,36,4,(0,.1,1.6))
    def hats(t,D,T):
        base_(t);S.idle(t,ex='calm');S.head(.05,0,lerp(.5,-.5,sm(t/D)));tops_=[(2.55,-.75,1.32),(-1.15,-2.42,1.36),(-2.55,-.80,1.34)];seg=[(0,.9,(3.6,-2.8,2.7),tops_[0]),(2.5,3.4,tops_[0],tops_[1]),(5.6,6.4,tops_[1],tops_[2])];cur=seg[0]
        for s in seg:
            if t>=s[0]:cur=s
        a,b=Vector(cur[2]),Vector(cur[3]);k=sm((t-cur[0])/(cur[1]-cur[0]));cr.location=a.lerp(b,k)+Vector((0,0,.55*math.sin(pi*k)));cr.scale=(1.3,1.3,1.3*(1+(.9*math.sin(20*t) if 0<k<1 else .12*math.sin(3*t))));cr.rotation_euler=(0,0,.4*math.sin(2*t) if k>=1 else(-1.0 if b.x<a.x else 1.0))
        cams=[(0,(1.55,-3.7,1.45),(2.15,0,.95)),(2.2,(1.45,-3.8,1.45),(2.05,0,.95)),(3.5,(-1.75,-5.4,1.45),(-1.05,-1.5,.92)),(5.3,(-1.85,-5.3,1.45),(-1.10,-1.5,.92)),(6.6,(-1.55,-3.9,1.45),(-2.15,0,.95)),(9.2,(-1.50,-3.7,1.45),(-2.10,0,.95))];c,q=cams[-1][1:]
        for (t0,a0,b0),(t1,a1,b1) in zip(cams,cams[1:]):
            if t0<=t<t1:c,q=vl(a0,a1,sm((t-t0)/(t1-t0))),vl(b0,b1,sm((t-t0)/(t1-t0)));break
        look(c,q,34,4,b)
    def nod(t,D,T):
        base_(t);S.idle(t,ex='calm');k=pulse(t,2.4,4.6,.5);hold(-.26*k,lerp(1.14,1.52,k),y=-.52+.02*k);S.head(.18*pulse(t,.4,1.0,.25)+.18*pulse(t,1.3,1.9,.25)-.08*k,0,0);S.face('happy' if .3<t<2.0 or t>4.0 else 'calm');look((-.35,-3.9,1.62),(-.02,0,1.46),36,3.4,(0,0,1.6))
    def wide(t,D,T):
        base_(t,five=1);S.idle(t,ex='calm');z=0
        for a,v in((.6,.6),(1.8,-.6),(3.0,0)):z=lerp(z,v,ease(t,a,a+.5))
        S.head(.02,0,z);S.face('watch' if .5<t<3.2 else 'sad' if t<4.6 else 'calm');hold(0,1.12)
        for i,d in enumerate(FV):
            k=ease(t,3.1+.12*i,4.3+.12*i);x=(-2.0,-1.1,1.1,2.0,3.0)[i];x_=lerp(x+(-4.6 if i<2 else 4.6),x,k);mv=0<k<1;d['e'].location=(x_,1.6+.3*(i%2),(.04 if mv else .10)*abs(math.sin((9 if mv else 5)*t+i))*(1 if mv or k>=1 else 0));d['e'].rotation_euler=(0,0,(pi/2 if i<2 else -pi/2) if k<.95 else 0);d['e'].instance_collection=soldier('suntzu',gait=gait8(t,1.6,i*.2)) if mv else soldier('suntzu')
        move(t,D,(.2,-6.0,1.9),(.3,-8.4,2.3),(.05,0,1.35),(.05,0,1.25),35,34,5,(0,.2,1.5))
    def pour(t,D,T):
        q='q17a';u=t-T[q];ts=(.7,2.4,4.1,5.8);fil=sum(t>a+.75 for a in ts);base_(t,filled=fil if fil else 0);l=S.talk(t,q,ex='calm',t0=T[q]);xs=[x+.34 for x in X];x=xs[0]
        for a,b,ta in zip(xs,xs[1:],ts[1:]):x=lerp(x,b,ease(t,ta-.75,ta-.1))
        k=0
        for a in ts:k=max(k,pulse(t,a,a+1.05,.22))
        S.idle(t,ex='calm');S.talk(t,q,ex='calm' if u<4.4 else 'smirk',t0=T[q]);L=loud(q,u);S.body(dx=(x-.36)*.92,lean=(.10,.02*math.sin(2*t),0));S.head(.12+.10*L-.10*pulse(u,2.3,4.0,.4),.04*math.sin(1.3*t),-.12-.25*pulse(u,4.3,7.5,.5)*0);h=S.arm(1,(x-(x-.36)*.92,-.72,1.30+.03*math.sin(3*t)),hint=(1,.2,-.6));S.arm(-1,vl(S.A[-1]['ha'],(-.36,-.46,1.10+.14*L),.8),hint=(-1,.2,-.6))
        hw=S.loc+Vector((((x-.36)*.92),0,0))+h;pot.rotation_euler=(0,.62*k-.0,pi);pot.location=(hw.x-.02,YC,hw.z-.42);bpy.context.view_layer.update();tip=pot.matrix_world@Vector((.34,0,.27));i=min(3,max(0,sum(t>=a-.4 for a in ts)-1))
        if k>.75:b=Vector((X[i],YC,T_+.08));a=Vector((lerp(tip.x,X[i],.6),YC,tip.z));a.x=tip.x;d=b-a;stm.location=(a+b)/2;stm.scale=(1,1,d.length);stm.rotation_euler=d.to_track_quat('Z','Y').to_euler()
        look((-.35,-4.7,2.0),(-.02,0,1.25),34,4,(0,-.3,1.3))
    return dict(win=(win,None),hats=(hats,None),nod=(nod,None),wide=(wide,None),pour=(pour,None))
if __name__=='__main__':
    n=sys.argv[1];start(n);run(n,globals()['set'+n[1:]]())
