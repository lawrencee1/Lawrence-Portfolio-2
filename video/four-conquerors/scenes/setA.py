"""sets s01 to s06"""
import sys
from anim import *
import anim
from kings import FACE
K_=lambda k:RIGS[k]
def set01():
    S,G,A,N=[RIGS[k] for k in('suntzu','genghis','alexander','napoleon')];Q=(S,G,A,N)
    def quirk(K,u,t):
        """each king's signature move, u = seconds since his cue"""
        k=pulse(u,0,2.3,.4)
        if K is S:K.arm(-1,vl(K.A[-1]['ha'],(-.16,-.50,1.24),k));K.head(.16*k,0,-.10*k);K.arm(1,vl(K.A[1]['ha'],(.22,-.50,1.42+.05*math.sin(5*u)),k),hint=(1,.2,-.6))
        if K is G:K.arm(-1,K.A[-1]['ha']+Vector((0,-.05,.26*k*abs(math.sin(3.4*u)))));K.arm(1,vl(K.A[1]['ha'],(.62,-.40,1.30),k),hint=(1,.3,-.6));K.head(-.10*k,0,.15*math.sin(2*u)*k)
        if K is A:K.arm(-1,vl(K.A[-1]['ha'],(-.50,-.15,1.86),k),rot=(0,.5*k*math.sin(5*u),0));K.arm(1,vl(K.A[1]['ha'],(.52,.02,.86),k),hint=(1,.6,-.2));K.head(-.14*k,.06*k,0)
        if K is N:K.arm(1,vl(K.A[1]['ha'],(.40,-.40,1.62),k),hint=(1,.1,-.5));K.head(-.08*k,-.06*k,-.10*k);K.T.rotation_euler.x-=.05*k
    def wake(t,D,T):
        for i,K in enumerate(Q):
            u=t-(1.0+.75*i);K.idle(t,seed=i*1.3);k=sm(u/.35);b=.10*math.exp(-4*max(0,u))*math.sin(12*u) if u>0 else 0
            K.head(lerp(.42,0,k)+b,0,0);K.T.rotation_euler=(lerp(.10,0,k)-b*.4,0,0);on=0 if u<0 else(.4 if u<.09 else 0 if u<.17 else 1);K.face(None,on=on)
            if u>1.2:
                K.idle(t,seed=i*1.3)
                if t>5:quirk(K,t-5.0-.5*i,t)
        k=sm(t/D);look(vl((0,-13.2,2.7),(0,-9.2,1.45),k),(0,0,1.75),lerp(33,36,k),5.6,(0,-.2,1.6))
    def pan(t,D,T):
        x=lerp(-3.7,3.55,sm(t/D)*.5+.5*t/D)
        for i,K in enumerate(Q):
            K.idle(t,seed=i*1.3);cue=.2+2.2*i;quirk(K,t-cue,t);K.H.rotation_euler.z+=max(-.5,min(.5,(x-K.loc.x)*.22))-K.rz
        look((x,-3.75,1.72),(x*.97,0,1.62),35,3.5,(x,-.25,1.7))
    def look_(t,D,T):
        tg={0:(.55,.5,.15,0),1:(.6,-.45,.4,0),2:(-.6,.5,-.55,0),3:(-.6,-.35,-.5,0)};ex={0:'watch',1:'angry',2:'smirk',3:'watch'}
        for i,K in enumerate(Q):
            K.idle(t,seed=i*1.3);a,b,c,d=tg[i];z=0
            for t1,v in((.3+.1*i,a),(2.0+.15*i,b),(3.6-.1*i,c),(5.2,d)):z=lerp(z,v,ease(t,t1,t1+.35))
            K.head(.04,0,z);K.T.rotation_euler.z=z*.25
            if 1<t<5:K.face(ex[i])
            if t>5.3:u=t-5.3;K.face('angry' if K is not S else 'smirk');K.T.rotation_euler.x=.08*sm(u/.3)
        move(t,D,(1.5,-8.6,1.15),(0,-9.4,1.5),(.3,0,1.75),(0,0,1.75),35,36,5.6,(0,-.2,1.6))
    return dict(wake=(wake,None),pan=(pan,None),look=(look_,None))
def crane_go(e,t,a,b,t0,t1,s=1.2,flap=11,rz0=0,rz1=0,arc=.5):
    """paper crane flight from a to b"""
    k=ease(t,t0,t1);p=vl(a,b,k)+Vector((0,0,arc*math.sin(pi*k)+.05*math.sin(7*t)*(1-k)));e.location=p;d=Vector(b)-Vector(a);yaw=math.atan2(d.x,-d.y);f=1 if k<.98 else .12;e.rotation_euler=(0,.18*math.sin(3*t)*(1-k),lerp(yaw,rz1,ease(t,t1-.4,t1)));e.scale=(s,s,s*(1+.95*f*math.sin(flap*t)));return k
def set02():
    S=RIGS['suntzu'];CR=[o for o in bpy.data.objects if o.name.startswith('crane') and o.parent is None][:3];S_=soldier('suntzu')
    for i in range(16):inst(S_,(0,0,-50),0,1.3)
    C=Crowd('sol_suntzu',H);n0=len(REC)
    # bean sprouts
    gr=mat('sprout','#6fae3a',rough=.5,coat=.2);SP=[]
    for i in range(7):
        x=-3.0+.42*i;e=empty('spr',(x,-1.15-.12*(i%2),H(x,-1.2)),(0,0,i*1.1));tube(gr,[(0,0,0),(.02,0,.12),(-.01,0,.22)],.016,e,taper=[1,.9,.7])
        for s in(-1,1):ball(gr,.075,(s*.075,0,.235),(1,.55,.22),e,seg=16)
        SP.append(e)
    kin=[o for e in SP for o in tree_(e)];pn=len(REC);scenes.teapot((0,0,0),0,.8);pot=next(o for o in REC[pn:] if o.name.startswith('pot'));PT=tree_(pot);wt=ball(mat('water','#9fd4e8',rough=.05,coat=1,emit=.2),1,(0,0,0),seg=10)
    R=S.w
    def hide(beans=False,crowd=False,cr=True):
        vis(kin,beans);vis(PT,beans);vis([wt],False);C.show(crowd);[vis(tree_(c),cr) for c in CR]
    def fly(t,D,T):
        hide();S.idle(t);g=ease(t,2.4,3.4);S.arm(1,vl(S.A[1]['ha'],(.42,-.46,1.34),g),hint=(1,.2,-.6));hand=R((.42,-.47,1.52));crane_go(CR[0],t,(4.6,2.5,3.9),hand,.3,4.0,1.15,rz1=.5,arc=.4)
        crane_go(CR[1],t,(6,3,4.4),(1.9,.8,2.9),.9,6.5,1.1,arc=.3);crane_go(CR[2],t,(-6,5,4.2),(2.9,2.6,3.6),.2,6.8,1.1,arc=.5)
        S.head(-.05*g,0,lerp(.35,.18,ease(t,1,3.6)));
        if t>1.3:S.face('watch',look=(.6,-.2) if t<3.8 else(.3,.1),**({'eye':'closed','lid':0} if S.blink(t,.5) else {}))
        if t>4.8:S.face('smirk',look=(.4,.1))
        move(t,D,(.9,-7.4,1.35),(.1,-5.9,1.35),(.45,0,1.85),(-.2,0,1.75),33,34,4,(-1.5,-.2,1.6))
    def read(t,D,T):
        hide();S.idle(t);g=ease(t,1.6,2.5);u=pulse(t,.3,1.9,.4);S.arm(1,vl((.42,-.46,1.34),(.60,-.36,1.30),g)+Vector((0,0,.05*math.sin(3*t))),hint=(1,.2,-.6));CR[0].location=R(S.arm(1,vl((.42,-.46,1.34),(.60,-.36,1.30),g)+Vector((0,0,.03*math.sin(3*t))),hint=(1,.2,-.6))+Vector((0,-.02,.18)));CR[0].rotation_euler=(.12*math.sin(9*t)*u,0,.9);CR[0].scale=(1.15,1.15,1.15*(1+.5*u*math.sin(14*t)))
        S.arm(-1,vl(S.A[-1]['ha'],(-.13,-.52,1.32+.02*math.sin(2*t)),g),rot=(.1,.0,.25*g));S.head(.10*g+.05*u,0,.30*u-.10*g);CR[1].location=(1.9+.2*math.sin(t),1.4,2.9+.1*math.sin(2*t));CR[1].scale=(1.1,1.1,1.1*(1+.9*math.sin(10*t)))
        S.face('watch',look=(.7,0) if t<1.8 else(-.35+.5*((t*1.1)%1),.5));
        if t>4.4:S.face('smirk',look=(-.2,.45));S.T.rotation_euler.x=.03*abs(math.sin(9*t))
        if S.blink(t,.7):S.face('watch',eye='closed',lid=0)
        look((-.75,-3.7,1.72),(-1.02,0,1.62),42,3.5,(-1.5,-.3,1.7))
    def march(t,D,T):
        hide(crowd=True,cr=False);S.show(False)
        for i,d in enumerate(C.L):
            ph=(t)%1;x=-7+1.0*(i//2)*1.35+1.35*2*t/3;y=5.6+.95*(i%2);d['e'].location=(x,y,H(x,y)+.03*abs(math.sin(2*pi*ph)));d['e'].rotation_euler=(.03,0,pi/2);d['e'].instance_collection=soldier('suntzu',gait=2*pi*(int(ph*8)%8)/8)
        flags(t);look((-1.6,-1.6,1.15),(1.1,11,3.3),30,5.6,(0,6,1))
    def talk(t,D,T):
        hide(cr=True);S.show(True);S.speak(t,'q02a',T['q02a'],'smirk',up=(.50,-.46,1.38),look=(0,0));CR[0].location=(1.7+.25*math.sin(.9*t),1.2,2.7+.12*math.sin(1.7*t));CR[0].scale=(1.1,1.1,1.1*(1+.9*math.sin(10*t)));g=pulse(t,6.3,9.6,.5);S.arm(-1,vl(S.A[-1]['ha'],(-.16,-.52,1.24),g));look((-.55,-3.5,1.62),(-.95,0,1.55),38,3.2,(-1.5,-.3,1.7))
    def beans(t,D,T):
        hide(True,cr=False);S.show(True);S.idle(t);S.body(rz=-.2,lean=(.30,0,0));h=S.arm(1,(.36,-.62,1.10+.03*math.sin(4*t)),hint=(1,.2,-.6));p=S.R.location+Matrix.Rotation(S.rz-.2,3,'Z')@(Vector((0,0,.2))+Euler((.30,0,0)).to_matrix()@(h-Vector((0,0,.2))));pot.location=p+Vector((-.02,-.05,-.42));pot.rotation_euler=(0,.55+.05*math.sin(5*t),-1.35);S.head(.22,0,.05);S.face('happy')
        for i,e in enumerate(SP):k=sm((t-.15-.12*i)/.5);e.scale=(1.6*k*(1+.25*math.sin(9*t)*math.exp(-3*t)),)*3;e.rotation_euler.y=.10*math.sin(3*t+i)
        look((-1.7,-4.1,.55),(-1.6,-.2,1.02),32,4,(-1.6,-1,1))
    def still(t,D,T):
        hide(True,cr=False);S.show(True);vis(PT,False);S.idle(t,sway=.3);S.face('calm')
        for i,e in enumerate(SP):e.scale=(2.2+.5*math.sin(i*2.3),)*2+(3.6+1.1*math.sin(i*1.7),);e.rotation_euler.y=.05*math.sin(2*t+i)
        look((-1.5,-5.6,1.2),(-1.5,0,1.25),36,4,(-1.5,-.3,1.5))
    return dict(fly=(fly,None),read=(read,(.12,0,.98,1)),march=(march,None),talk=(talk,(.10,0,.88,1)),beans=(beans,None),still=(still,None))
def pack(n,seed=1,dx=1.7,dy=2.1,w=3):
    r=random.Random(seed);return [((i%w-(w-1)/2)*dx+r.uniform(-.3,.3)+(.6 if (i//w)%2 else 0),2.6+(i//w)*dy+r.uniform(-.4,.4)) for i in range(n)]
def set03():
    G=RIGS['genghis']
    for i in range(9):inst(riderc('genghis'),(0,0,-50),0,1.42)
    C=Crowd('rd_genghis',H);mounted(kings.genghis,'angry','genghis',(0,30,0),-pi/2,pose='fists');M=MNT['genghis'];M.h=H;GM=M.king;HS=Crowd('horse_genghis',H);HN=Crowd('horse_napoleon',H)
    def base_(t,main=True,pk=False,m=False):
        G.show(main);C.show(pk);M.show(m);HS.show(not m);HN.show(not m);flags(t)
        for i,d in enumerate(HS.L+HN.L):d['e'].instance_collection=horsec('genghis' if d in HS.L else 'napoleon','paw',int((t*.9+i*.4)*8)%8)
    def wide(t,D,T):
        base_(t,True,True);G.idle(t);C.follow(t,'genghis',(13.5-0*t,4.6),-pi/2,6.2,pack(9,2,1.2,2.6,2));k=pulse(t,3.9,6.9,.35);G.arm(-1,G.A[-1]['ha']+Vector((0,-.05,.28*k*abs(math.sin(3.3*(t-3.9))))));G.arm(1,vl(G.A[1]['ha'],(.50,-.45,1.34),k),hint=(1,.3,-.6));G.head(-.06,0,lerp(.45,-.35,ease(t,.6,3.2))*(1-ease(t,3.5,4)));move(t,D,(-.8,-7.4,1.0),(-.1,-6.0,1.05),(-.2,0,1.75),(.1,0,1.72),32,34,4.5,(1.4,-.2,1.6))
    def bow_(t,D,T):
        base_(t);G.idle(t,ex='smirk');k=pulse(t,1.6,4.0,.6);G.T.rotation_euler=(.38*k,0,0);G.head(.12*k,0,.12*math.sin(1.4*t)*(1-k));G.arm(1,vl((.60,-.45,1.20),(.10,-.52,1.06),k),hint=(1,.2,-.5));look((.85,-3.7,1.65),(1.12,0,1.55),40,3.5,(1.4,-.2,1.7))
    def ride(t,D,T):
        base_(t,False,True,True);x=15-6.0*t;C.follow(t,'genghis',(15.5,5.0),-pi/2,6.0,pack(9,5,1.5,2.3,2));M.ride(t,(x,4.3,0),-pi/2,'run');GM.idle(t,ex='angry');GM.T.rotation_euler=(.16,0,.05*math.sin(5*t));GM.arm(1,(.62,-.30,1.55+.15*math.sin(6*t)),hint=(1,.2,-.5));GM.head(-.05,0,.25);GM.wind(t,.10,back=.75);look((x-1.4,-2.1,1.55+H(x-1.4,-2.1)*.6),(x+.7,4.6,2.15),30,5.6,(x,4.4,2.5))
    def lean(t,D,T):
        base_(t);G.idle(t,ex='watch');z=0
        for t1,v in((.2,.45),(1.2,-.45),(2.2,0)):z=lerp(z,v,ease(t,t1,t1+.4))
        k=ease(t,2.6,3.4);G.T.rotation_euler=(.26*k,0,z*.2);G.head(.02-.16*k,.05*math.sin(2*t),z+.18*k);G.arm(1,vl(G.A[1]['ha'],(.22,-.62,1.50+.06*math.sin(9*t)*k),k),hint=(1,.2,-.6));G.face('watch' if t<2.7 else 'angry',mouth='flat',**({'eye':'closed','lid':0} if G.blink(t,.2) else {}));look((1.0,-3.1,1.72),(1.18,0,1.62),42,3,(1.4,-.3,1.7))
    def talk(t,D,T):
        base_(t);L=G.speak(t,'q03a',T['q03a'],'smirk',up=(.52,-.50,1.36));G.arm(-1,G.A[-1]['ha']+Vector((0,-.04,.10*L)));k=pulse(t,2.0,3.4,.3);G.T.rotation_euler.x+=.16*k;look((.35,-3.9,1.55),(.98,0,1.56),36,3.5,(1.4,-.2,1.7))
    return dict(wide=(wide,None),bow=(bow_,None),ride=(ride,None),lean=(lean,None),talk=(talk,None))
def textobj(txt,size,loc,rot,m,parent=None,ext=.012):
    c=bpy.data.curves.new('tx','FONT');c.body=txt;c.size=size;c.extrude=ext;c.align_x='CENTER';c.align_y='CENTER';c.font=bpy.data.fonts.load('WORKDIR/audio/fonts/8vIU7ww63mVu7gtR-kwKxNvkNOjw-jHgTYo.ttf',check_existing=True);c.materials.append(m);o=bpy.data.objects.new('tx',c);kit.link(o,parent);o.location=loc;o.rotation_euler=rot;return o
def set04():
    A=RIGS['alexander'];HS=Crowd('horse_alexander');h=HS.L[0];sg=empty('sign',(-.15,-.75,0),(0,0,-.12));wd=mat('signw','#8a5a2c',rough=.6,vary=.3);box(wd,(1.25,.05,.36),(0,0,.98),parent=sg,bevel=.02);cyl(wd,.035,.035,1.1,(0,.04,.5),parent=sg,seg=12);textobj('ALEXANDRIA',.165,(0,-.035,.98),(pi/2,0,0),mat('signt','#2a1330',rough=.5),sg);SG=tree_(sg)
    kings.RIDE[0]=True;kings.alexander('sad',(.1,-.55,-.02),-.1,pose='point');kings.RIDE[0]=False;A2=RIGS['alexander'];RIGS['alexander']=A;st=empty('seat',(.1,-.45,0));box(wd,(.75,.6,.52),(0,0,.26),parent=st,bevel=.02);ST=tree_(st)
    def base_(t,a=1,sign=0,sit=0,paw=0):
        A.show(a);A2.show(sit);vis(ST,sit);vis(SG,sign);flags(t);h['e'].instance_collection=horsec('alexander','paw',int(paw*8)%8) if paw else horsec('alexander','paw',0);h['e'].rotation_euler.x=.015*math.sin(2*t)
    def wide(t,D,T):
        base_(t,paw=(t*.9)%1+.001 if t>2 else 0);A.idle(t);k=pulse(t,2.2,6.6,.35);A.arm(-1,vl((-.56,-.25,1.05),(-.50,-.18,1.90),ease(t,1.6,2.1)),rot=(0,.35*math.sin(4*t)*k,0),hint=(-1,.3,-.5));A.arm(1,vl(A.A[1]['ha'],(.50,.05,.84),k),hint=(1,.7,-.1));A.head(-.12*k,.05*k,.15*math.sin(1.1*t));A.wind(t,.09,back=.25);move(t,D,(1.1,-7.6,1.0),(-.1,-6.2,1.1),(.45,0,1.8),(.1,0,1.8),32,34,4.5,(-1.35,-.2,1.6))
    def sign(t,D,T):
        base_(t,sign=1,paw=(t*.9)%1+.001);A.idle(t,ex='happy');z=1.6*max(0,1-t/.35)**2;sg.location.z=z;sg.rotation_euler=(0,.12*math.sin(16*(t-.35))*math.exp(-5*max(0,t-.35)) if t>.35 else 0,-.12);k=ease(t,.2,.6);A.arm(1,vl((.45,-.35,1.6),(.62,-.52,1.12+.05*abs(math.sin(7*t))),k),hint=(1,.2,-.5));A.head(.05,.10*math.sin(2.5*t),.25);A.arm(-1,rot=(0,.2*math.sin(3*t),0));look((-.35,-4.1,1.45),(-.72,0,1.42),36,4,(-.8,-.5,1.4))
    def worry(t,D,T):
        base_(t,paw=(t*.6)%1+.001 if t<2 else 0);k=ease(t,1.2,2.0);A.idle(t,ex='calm' if t<1.5 else 'sad');A.arm(-1,vl(A.A[-1]['ha'],(-.52,-.30,1.02),k),rot=(.7*k,0,0));A.arm(1,vl(A.A[1]['ha'],(.06,-.42,1.20),ease(t,2.0,2.6)),hint=(1,.1,-.6));A.T.rotation_euler=(.10*k,0,0);A.head(.22*k*(1-ease(t,4.6,5.2)),.06*k,.10*math.sin(1.2*t));u=ease(t,5.0,5.6)
        if t>5.1:A.face('shock');A.head(-.05,0,.25*math.sin(5*(t-5))*(1-ease(t,6,6.8)));A.T.rotation_euler=(-.06*u,0,0)
        look((-.85,-3.5,1.72),(-1.0,0,1.60),42,3.2,(-1.35,-.3,1.7))
    def talk(t,D,T):
        u=t-T['q04a'];base_(t,paw=((u-4.4)*1.5)%1+.001 if u>4.4 and u<7.6 else ((t*.5)%1+.001 if u>8 else 0));A.speak(t,'q04a',T['q04a'],'calm',up=(.56,-.44,1.45));A.arm(-1,vl((-.56,-.28,1.10),(-.50,-.20,1.82),pulse(t,1.5,4.2,.4)),rot=(0,.25*math.sin(3*t),0),hint=(-1,.3,-.5));z=.5*pulse(u,4.4,7.4,.4);A.H.rotation_euler.z+=z;A.arm(1,vl((.56,-.35,1.35),(.62,.10,1.50),pulse(u,4.4,8.8,.5)),hint=(1,.2,-.6));look((.25,-5.0,1.45),(-.10,.3,1.60),34,4,(-1.0,0,1.7))
    def sulk(t,D,T):
        base_(t,0,0,1);A2.speak(t,'q12b',T['q12b'],'sad',up=(.42,-.50,1.10),amp=.7);A2.arm(-1,(-.13,-.36,1.42),hint=(-.8,-.5,-.6));A2.T.rotation_euler.x=.14;A2.H.rotation_euler=(.10+.05*math.sin(2*t),.20,-.12);look((-.5,-4.5,1.35),(-.05,0,1.50),35,3.5,(.1,-.7,1.6))
    return dict(wide=(wide,None),sign=(sign,None),worry=(worry,None),talk=(talk,None),sulk=(sulk,None))
def set05():
    N=RIGS['napoleon'];C=[c for c in CANNONS if c['parent'] is None][0];C['loc']=Vector((3.7,2.3,0));C['rz']=-1.62;B=Boom(C);SN=Snow((.9,-1.2,0),(3,2.2,3.2),140,.022);sc=empty('case',(2.15,-.35,0),(0,0,-.3));box(mat('casel','#6b3c1d',rough=.5,coat=.3,vary=.3),(.62,.24,.42),(0,0,.21),parent=sc,bevel=.04);box(GOLD(),(.10,.26,.06),(0,0,.30),parent=sc,bevel=.01);tube(mat('casel','#6b3c1d'),[(-.10,0,.42),(-.08,0,.50),(.08,0,.50),(.10,0,.42)],.018,sc);n0=len(REC);bread((0,0,0),1.5,.95);bb=REC[n0];CS=tree_(sc);BB=tree_(bb)
    def base_(t,case=0,snow=0,b=-9):vis(CS,case);vis(BB,case);SN.show(snow);flags(t);B.at(b)
    def boom(t,D,T):
        u=t-2.9;base_(t,b=u);N.idle(t);k=math.exp(-3*max(0,u))*(u>0);N.head(.05*k*math.sin(30*u),.07*k*math.sin(25*u),-.02);N.T.rotation_euler.y+=.03*k*math.sin(28*u);N.wind(t,.04);g=pulse(t,4.2,6.7,.4);N.arm(1,vl(N.A[1]['ha'],(.48,-.44,1.40+.04*math.sin(6*t)),g),hint=(1,.2,-.6))
        if u>.9:N.face('smirk',look=(0,0))
        elif u>-1:N.face('calm')
        s_=.05*k;move(t,D,(-.9,-7.2,1.05),(.1,-6.0,1.15),(-.15,0,1.75),(.45,0,1.7),32,34,4.5,(1.25,-.2,1.6));o=bpy.context.scene.camera;o.location.x+=s_*math.sin(40*u);o.location.z+=s_*math.sin(33*u)
    def count(t,D,T):
        base_(t);dx=-3.95;N.idle(t);k=ease(t,1.2,1.6);n=int(max(0,t-1.5)/.42);u=(max(0,t-1.5)%.42)/.42;tg=[(.72,-.80),(.92,-.62),(1.10,-.50),(.78,-.55),(1.0,-.40),(1.2,-.35),(.95,-.70),(1.1,-.6)][n%8];dn=.12*math.sin(pi*u)*(t>1.5)
        w=1-ease(t,.0,1.0);N.body(dx=dx-1.2*w,dy=-.1,dz=N.walk(2*pi*1.4*t,.40*(w>0)),lean=(.10*k,0,0),rz=.95+.4*w);N.arm(1,vl((.5,-.3,1.0),(tg[0]*.62,tg[1],1.12-dn),k),hint=(1,.3,-.5));N.head(.16*k+.12*math.sin(pi*u)*k,0,.10*k);N.face('watch',look=(.4,.5),**({'mouth':'t1'} if u<.45 and t>1.5 else {}))
        if t>4.2:
            z=ease(t,4.2,4.62);q=pulse(t,4.62,5.12,.2);N.head(.16*(1-z)+.17*q,0,lerp(.10,-.45,z));N.arm(1,vl((tg[0]*.62,tg[1],1.12-dn),(.42,-.5,1.45+.05*math.sin(9*(t-4.6))*(t>4.6)),z),hint=(1,.25,-.55));N.T.rotation_euler.x=.10*(1-z)+.04*q
            if t>4.4:N.face('smirk',look=(0,.1))
        look((-1.0,-4.3,1.45),(-1.95,0,1.22),34,4,(-2,-.3,1.4))
    def josie(t,D,T):
        base_(t,snow=t>4.6);SN.at(t-4.6-1.6 if t<9 else 0,n=2);N.idle(t,ex='calm');k=pulse(t,.4,4.4,.5);N.arm(1,vl(N.A[1]['ha'],(.10,-.46,1.22+.02*math.sin(6*t)),k),hint=(1,.1,-.6));N.head(-.04*k,.10*k*math.sin(1.8*t),.12*k);u=ease(t,6.0,6.35)
        if 1.0<t<3.6:N.face('happy')
        if t>4.7:N.face('watch',look=(.1,-.7));N.head(-.20*(1-u)+.14*u,.05,.05)
        if t>6.0:N.face('sad')
        look((.75,-3.6,1.70),(1.02,0,1.62),42,3.2,(1.25,-.3,1.7))
    def talk(t,D,T):base_(t);N.speak(t,'q05a',T['q05a'],'smirk',up=(.54,-.46,1.42),look=(0,0));look((.45,-4.0,1.60),(.95,0,1.58),37,3.5,(1.25,-.2,1.7))
    def pace(t,D,T):
        base_(t);q='q12a';u=t-T[q];per=6.0;ph=(t%per)/per;leg=0 if ph<.5 else 1;f=(ph*2)%1;mv=sm((f-.0)/.80);turn=ease(f,.80,1.0);xa,xb=2.0,-.05;x=lerp(xa,xb,mv) if leg==0 else lerp(xb,xa,mv);y0=-.6;dirz=(-1.15 if leg==0 else 1.15);rz=lerp(dirz,-dirz,turn);N.idle(t);l=N.talk(t,q,'watch' if u<6.8 else 'sad' if u>9.2 else 'calm',T[q]);w=1 if f<.80 else .5;dz=N.walk(2*pi*1.25*t,.38*w);N.R.location=Vector((x,y0,dz));N.R.rotation_euler=(0,0,rz);L=loud(q,u);N.T.rotation_euler=(.06+.04*L,.03*math.sin(2*pi*1.25*t),0);N.head(.08*L,0,-rz*.55);N.arm(1,vl((.40,.32,.90),(.52,-.44,1.40+.18*L),pulse(u,3.0,6.2,.4)+pulse(u,7.0,11,.5)),hint=(1,.3,-.5));look((.75,-5.7,1.45),(.80,0,1.45),36,5,(.8,-.6,1.5))
    def bye(t,D,T):
        q='q17b';u=t-T[q];base_(t,case=1);N.speak(t,q,T[q],'sad' if u<4.6 else 'calm',up=(.50,-.46,1.32),amp=.85);k=pulse(u,7.4,9.9,.35);g=ease(u,-.3,.1);bb.location=N.w((-.42,-.42,1.02));bb.rotation_euler=(0,.3,N.rz+1.3)
        if k>0:
            N.arm(1,vl((.5,-.44,1.3),(.44,-.30,2.02),k),hint=(1,.2,-.4));N.head(.16*k*math.sin(pi*min(1,max(0,(u-8)/1.2))),0,0)
            if u>8.2:N.face('smirk',look=(0,0))
        look((.55,-4.1,1.55),(1.12,0,1.45),36,3.5,(1.25,-.2,1.7))
    return dict(boom=(boom,None),count=(count,(.05,0,.90,.98)),josie=(josie,None),talk=(talk,(.15,0,.98,1)),pace=(pace,None),bye=(bye,(.15,0,.98,1)))
def set06():
    COR={'suntzu':(21,21),'genghis':(-21,21),'alexander':(-21,-19),'napoleon':(21,-19)};CA={}
    for k,(x,y) in COR.items():CA[k]=next(d for d in INSTS if abs(d['loc'].x-x)<.01 and abs(d['loc'].y-y)<.01)
    TR={}
    for k,(x,y) in COR.items():
        i0=len(INSTS);cx,cy=x*.60,y*.60
        for i in range(25):inst(soldier(k),(cx+(i%5-2)*1.25,cy+(i//5-2)*1.25,.55),0,1.15)
        TR[k]=INSTS[i0:]
    G=GOLD();coins=[cyl(G,.75,.75,.16,(0,0,-40),seg=28) for i in range(16)];rnd=random.Random(4);cv=[(rnd.uniform(0,6.28),rnd.uniform(3,8),rnd.uniform(0,.9),rnd.uniform(4,7)) for _ in coins];pp=mat('paper','#f4efe2',rough=.7);wx=mat('wax','#b3202a',rough=.3,coat=.6);LT=[]
    for i in range(4):e=empty('let',(0,0,-40));box(pp,(3.4,2.3,.14),parent=e,bevel=.03);cyl(wx,.42,.46,.16,(0,0,.12),parent=e);LT.append(e)
    cr=kings.paper_crane(None,(0,0,-40),(0,0,0),7);SN=Snow((0,-4,0),(80,80,26),1100,.11)
    def troops(t,on=1):
        vis(coins,on)
        for j,k in enumerate(TR):
            for i,d in enumerate(TR[k]):
                k_=sm((t-1.6-.35*j-.02*i)/.3) if on else 1;d['e'].scale=(1.15*k_*(1+.2*math.sin(12*t)*math.exp(-3*max(0,t-2))),)*3;d['e'].location=d['loc']+Vector((0,0,.10*abs(math.sin(3*t+i*.8))));d['e'].rotation_euler=(0,0,math.atan2(-d['loc'].x,d['loc'].y))
    def orbit(t,D,T):
        SN.show(False);troops(t)
        for j,k in enumerate(COR):
            u=t-(.55+.32*j);s=0 if u<0 else 1-math.exp(-7*u)*math.cos(13*u);CA[k]['e'].scale=(CA[k]['scale']*max(.001,s),)*3
        for c,(a,d,dl,h) in zip(coins,cv):
            u=((t-4.6-dl)%2.1)/1.3 if t>4.6+dl else -1
            c.location=(d*u*math.cos(a),d*u*math.sin(a),8+h*4*u*(1-u)) if 0<=u<=1 else(0,0,-40);c.rotation_euler=(6*u,4*u+a,0)
        a=lerp(-.55,.12,sm(t/D));r=lerp(66,60,t/D);look((r*math.sin(a),-r*math.cos(a),lerp(60,50,t/D)),(0,-3,0),34.5)
    def gate(t,D,T):
        troops(9,0);SN.show(t>2.8);SN.at(t,n=2)
        for d in CA.values():d['e'].scale=(d['scale'],)*3
        for i,d in enumerate(TR['alexander']):q=2*pi*(i/25)+.25*t;p=Vector(COR['alexander'])+Vector((10*math.cos(q),10*math.sin(q)));d['e'].location=(p.x,p.y,.3);d['e'].rotation_euler=(0,0,q+pi);d['e'].instance_collection=soldier('alexander',gait=2*pi*(int(t*8+i)%8)/8)
        move(t,D,(-46,-40,17),(-31,-46,12),(-19,-17,4),(-16,-14,4.5),33,33)
    def post(t,D,T):
        troops(9,0);SN.show(False);CS=[(COR[a],COR[b]) for a,b in(('napoleon','alexander'),('alexander','suntzu'),('genghis','napoleon'),('napoleon','genghis'))]
        for i,(e,(a,b)) in enumerate(zip(LT,CS)):
            u=(t-.2-.75*i)/3.0;q=vl((*a,9),(*b,9),sm(u));e.location=q+Vector((0,0,9*math.sin(pi*sm(u)))) if 0<u<1 else(0,0,-40);d=Vector(b)-Vector(a);e.rotation_euler=(.35*math.sin(5*t+i),.3*math.sin(4*t),math.atan2(d.y,d.x)+.3*math.sin(3*t))
        u=(t-5.6)/2.9;a,b=(-10,-4,15),(19,20,10);cr.location=vl(a,b,sm(u))+Vector((0,0,5*math.sin(pi*sm(u)))) if u>0 else(0,0,-40);cr.rotation_euler=(0,.2*math.sin(4*t),math.atan2(29,-24)+.0);cr.scale=(7,7,7*(1+.9*math.sin(9*t)));LT[0].location=vl((-10,-4,13),(19,20,8),sm(u))+Vector((0,0,5*math.sin(pi*sm(u)))) if u>0 else LT[0].location
        move(t,D,(-10,-58,46),(9,-55,40),(0,-2,3),(4,2,3),33,35)
    return dict(orbit=(orbit,None),gate=(gate,None),post=(post,None))
if __name__=='__main__':
    n=sys.argv[1];start(n);run(n,globals()['set'+n[1:]]())
