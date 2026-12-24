"""Rigs, crowds and a shot runner on top of the still scenes. usage: anim.py s05 [shot,shot|all] [final|prev] [step]"""
import sys,os,math,random,json,time,subprocess
import kit
from mathutils import Vector,Matrix,Euler,Quaternion
import numpy as np
FPS=12;REC=[];_link0=kit.link
def _link(o,parent=None,coll=None):
    r=_link0(o,parent,coll);REC.append(o);return r
kit.link=_link;kit.SMALL[0]=True
CLOTHS=[];_c0=kit.cloth
def _cloth(*a,**k):o=_c0(*a,**k);CLOTHS.append(o);return o
kit.cloth=_cloth
SCREENS=[];_s0=kit.screen
def _screen(*a,**k):o=_s0(*a,**k);SCREENS.append(o);return o
kit.screen=_screen
ARMS=[];_a0=kit.arm
def _arm(parent,sh,el,ha,*a,**k):
    i0=len(REC);h=_a0(parent,sh,el,ha,*a,**k);ARMS.append(dict(i0=i0,i1=len(REC),R=parent,sh=Vector(sh),el=Vector(el),ha=Vector(ha),objs=[o for o in REC[i0:] if o.parent==parent],hand=h));return h
kit.arm=_arm
INSTS=[];_i0=kit.inst
def _inst(c,loc=(0,0,0),rot=0,scale=1,parent=None):
    e=_i0(c,loc,rot,scale,parent);INSTS.append(dict(e=e,c=c.name,loc=Vector(loc),rot=rot if not hasattr(rot,'__len__') else rot[2],scale=scale));return e
kit.inst=_inst
import kings
from kit import *
LEGS=[];_lg0=kings.legs
def _legs(parent,joint,thigh,shin,foot,trim,x=.17,top=.62,wide=1,toe=0):
    i0=len(REC);_lg0(parent,joint,thigh,shin,foot,trim,x,top,wide,toe)
    if not kings.RIDE[0]:
        ob=[o for o in REC[i0:] if o.parent==parent];LEGS.append(dict(x=x,top=top,wide=wide,objs=[ob[:6],ob[6:12]]))
kings.legs=_legs
CANNONS=[];_cn0=kings.cannon
def _cannon(parent=None,loc=(0,0,0),rz=0,scale=1,**k):
    i0=len(REC);e=_cn0(parent,loc,rz,scale,**k);CANNONS.append(dict(e=e,loc=Vector(loc),rz=rz,scale=scale,parent=parent,wh=[o for o in REC[i0:] if o.name.startswith('wh')]));return e
kings.cannon=_cannon
def T_(v):return Matrix.Translation(Vector(v))
def sm(x):x=max(0,min(1,x));return x*x*(3-2*x)
def ease(t,a,b):return sm((t-a)/max(1e-6,b-a))
def lerp(a,b,k):return a+(b-a)*k
def vl(a,b,k):return Vector(a).lerp(Vector(b),k)
LP=[6.0]
def wv(p):return 2*pi*max(1,round(LP[0]/p))/LP[0]
def vis(objs,on=True):
    for o in objs:
        if o.hide_render==bool(on):o.hide_render=not on
def live():
    L=[]
    for o in REC:
        try:o.name;L.append(o)
        except ReferenceError:pass
    return L
def tree_(o):return [o]+list(o.children_recursive)
def pulse(t,a,b,f=.25):return ease(t,a,a+f)*(1-ease(t,b-f,b))
def newe(name,parent=None):
    e=bpy.data.objects.new(name,None);_link0(e,parent);return e
RIGS={}
class King:
    def __init__(s,k,R,ex,objs,arms,legs,cloths,scr):
        s.all=list(objs);s.k=k;s.R=R;s.ex=ex;s.loc=R.location.copy();s.rz=R.rotation_euler.z;s.scr=scr[0];s.fm={};s.zT=.2 if k=='suntzu' else .62
        s.T=newe('T',R);s.T.location=(0,0,s.zT);TR=T_((0,0,s.zT));done=set();s.P={};s.A={}
        direct=[o for o in objs if o.parent==R and o!=s.T]
        def piv(n,p):
            e=newe(n,s.T);e.matrix_parent_inverse=TR.inverted();e.matrix_basis=T_(p);return e
        def att(o,P,p):o.parent=P;o.matrix_parent_inverse=T_(p).inverted();done.add(o.name)
        for a in arms:
            sd=-1 if a['sh'].x<0 else 1;U=piv('U',a['sh']);F=piv('F',a['el']);H=piv('H',a['ha']);ob=a['objs']
            att(ob[0],U,a['sh']);att(ob[1],U,a['sh'])
            for o in ob[2:-1]:att(o,F,a['el'])
            att(ob[-1],H,a['ha'])
            if k=='suntzu':
                pre=[o for o in objs if o.name not in done and o in REC[max(0,a['i0']-8):a['i0']] and o.parent==R][-4:]
                att(pre[0],F,a['el']);att(pre[1],F,a['el']);att(pre[2],U,a['sh']);att(pre[3],F,a['el'])
            L1=(a['el']-a['sh']).length;L2=(a['ha']-a['el']).length;u=(a['ha']-a['sh']).normalized();o_=a['el']-a['sh'];hint=o_-u*o_.dot(u)
            s.A[sd]=dict(U=U,F=F,H=H,S=a['sh'],L1=L1,L2=L2,d1=(a['el']-a['sh']).normalized(),d2=(a['ha']-a['el']).normalized(),ha=a['ha'],hint=hint if hint.length>.02 else Vector((sd*.8,.35,-.9)),i1=a['i1'])
        for o in direct:
            if o.name.split('.')[0] in('scroll','sulde','bow','sw','sar','spy') and -1 in s.A:att(o,s.A[-1]['H'],s.A[-1]['ha']);s.P[o.name.split('.')[0]]=o
        if k=='napoleon' and arms and arms[0]['el'].z>1.02 and arms[0]['ha'].x>-.15:   # hand in waistcoat
            for o in [o for o in REC[arms[0]['i1']:arms[0]['i1']+3] if o.parent==R][:2]:att(o,s.A[-1]['H'],s.A[-1]['ha'])
        s.G={}
        for lg in legs:
            for sd,ob in zip((-1,1),lg['objs']):
                hp=Vector((sd*lg['x'],0,lg['top']));kn=Vector((sd*lg['x']*lg['wide'],-.01,.36));h=newe('hip',R);h.matrix_basis=T_(hp);n=newe('kne',R);n.matrix_basis=T_(kn)
                for o in ob[:2]:att(o,h,hp)
                for o in ob[2:]:att(o,n,kn)
                s.G[sd]=(h,n,hp,kn)
        s.H=next(o for o in direct if o.name.startswith('head'))
        for o in direct:
            if o.name not in done:att(o,s.T,(0,0,s.zT))
        s.cape=[]
        for c in cloths:
            n=len(c.data.vertices);co=np.empty(n*3);c.data.vertices.foreach_get('co',co);s.cape.append((c,co.reshape(-1,3).copy()))
    # ---- posing
    def arm(s,sd,h=None,hint=None,rot=(0,0,0)):
        a=s.A[sd];h=Vector(h) if h is not None else a['ha'];S=a['S'];L1,L2=a['L1'],a['L2'];d=h-S;D=max(abs(L1-L2)+.01,min(d.length,(L1+L2)*.997));u=d.normalized()
        x=(L1*L1-L2*L2+D*D)/(2*D);y=math.sqrt(max(0,L1*L1-x*x));p=Vector(hint) if hint else a['hint'];p=p-u*p.dot(u);p=p.normalized() if p.length>1e-4 else Vector((0,0,-1));E=S+u*x+p*y;H=S+u*D
        q1=a['d1'].rotation_difference(E-S);q2=a['d2'].rotation_difference(H-E)
        a['U'].matrix_basis=T_(S)@q1.to_matrix().to_4x4();a['F'].matrix_basis=T_(E)@q2.to_matrix().to_4x4();a['H'].matrix_basis=T_(H)@q2.to_matrix().to_4x4()@Euler(rot).to_matrix().to_4x4();return H
    def leg(s,sd,th,kn):
        if sd not in s.G:return
        h,n,hp,k0=s.G[sd];h.matrix_basis=T_(hp)@Matrix.Rotation(th,4,'X');p=hp+Matrix.Rotation(th,3,'X')@(k0-hp);n.matrix_basis=T_(p)@Matrix.Rotation(th+kn,4,'X')
    def body(s,dx=0,dy=0,dz=0,lean=(0,0,0),rz=0):
        """move in the king's own frame"""
        s.R.location=s.loc+Matrix.Rotation(s.rz,3,'Z')@Vector((dx,dy,dz));s.R.rotation_euler=(0,0,s.rz+rz);s.T.rotation_euler=lean
    def head(s,nod=0,tilt=0,turn=0):s.H.rotation_euler=(nod,tilt,turn)
    def walk(s,ph,amp=.45):
        for sd in(-1,1):
            p=ph+(0 if sd<0 else pi);s.leg(sd,-amp*math.sin(p),1.5*amp*max(0,math.cos(p)))
        return -.045*amp/.45*math.sin(ph)**2+.02
    def wind(s,t,amt=.05,back=0,sp=5,seed=0):
        for c,co in s.cape:
            q1,q2=wv(1.25),wv(1.6);z=-co[:,2];h=z.max();k=np.clip(z/h,0,1);n=co.copy();n[:,1]+=back*k**1.5+amt*k**1.2*np.sin(q1*t-z*4+co[:,0]*3+seed);n[:,2]+=back*.45*k**2;n[:,0]+=amt*.5*k*np.sin(q2*t+z*3+seed)
            c.data.vertices.foreach_set('co',n.ravel());c.data.update()
    def face(s,ex=None,on=1,**kw):
        d=dict(kings.FACE[s.k][ex or s.ex]);d.update(kw);key=json.dumps([ex,d,round(on,1)],sort_keys=True)
        if key not in s.fm:
            n=f'{s.k}_{abs(hash(key))%10**10}_{os.getpid()}';m=kings.face_mat(n,face_tex(n,kings.FC[s.k],**d),strength=3.2*on);m.cycles.emission_sampling='NONE';s.fm[key]=m
        s.scr.data.materials[0]=s.fm[key]
    def idle(s,t,seed=0,ex=None,sway=1,**fk):
        """breathing, weight shift, blinks: the base every shot builds on (all cycles fit LP seconds so shots can loop)"""
        w,w2,w3=wv(3),wv(6),wv(8);s.body(dz=.014*math.sin(w*t+seed),lean=(.014*math.sin(w*t+seed),.022*sway*math.sin(w2*t+seed),0));s.head(.03*math.sin(w*t+seed+1),.035*sway*math.sin(w2*t+seed+.5),.07*sway*math.sin(w3*t+seed))
        for sd in s.A:s.arm(sd,s.A[sd]['ha']+Vector((0,0,.014*math.sin(w*t+seed+.6))))
        for sd in s.G:s.leg(sd,0,0)
        s.wind(t,.045,seed=seed);s.face(ex,**({**fk,**({'eye':'closed','lid':0} if s.blink(t,seed) else {})}))
    def speak(s,t,q,t0,ex=None,up=(.55,-.42,1.42),hand=1,amp=1,turn=0,sway=1,both=False,on=(.0,.0),**fk):
        """talk with gestures driven by the loudness of the recorded line"""
        s.idle(t,ex=ex,sway=sway);l=s.talk(t,q,ex=ex,t0=t0,**fk);u=t-t0;dur=len(env(q))/12;L=loud(q,u) if 0<=u<dur else 0;k=ease(u,-.1,.5)*(1-ease(u,dur-.5,dur+.2))
        s.T.rotation_euler=(.05*L*amp+.02,.05*amp*math.sin(.95*t)*k,.10*amp*math.sin(.7*t+.6)*k);s.head(.13*L*amp-.03,.08*amp*math.sin(1.3*t)*k,turn+.16*amp*math.sin(.8*t+1)*k)
        for sd in((hand,-hand) if both else (hand,)):
            g=k*(.5+.5*sm(.5+.9*math.sin(1.05*t+(0 if sd>0 else 1.6))));a=s.A[sd]['ha'];p=Vector((sd*up[0],up[1],up[2]))+Vector((sd*.13*math.sin(2.1*t),-.09*math.sin(1.7*t+sd),.20*L+.07*math.sin(2.7*t+sd)-.05))
            s.arm(sd,a.lerp(p,g),hint=(sd,.3,-.7),rot=(-.35*L*g,0,sd*.4*math.sin(2.1*t)*g))
        return L
    def w(s,p):return s.loc+Matrix.Rotation(s.rz,3,'Z')@Vector(p)
    def show(s,on=True):vis(s.all,on)
    def blink(s,t,seed=0):return ((t+seed*1.7)%3.0)<.13
    def talk(s,t,q,ex=None,t0=0,**fk):
        """lip shapes from the recorded line q, t0 = when the line starts in this shot"""
        l=level(q,t-t0);m={0:{},1:{'mouth':'t1'},2:{'mouth':'t2'},3:{'mouth':'t3'}}[l];s.face(ex,**{**fk,**m,**({'eye':'closed','lid':0} if s.blink(t,.4) else {})});return l
ENV={}
def env(q):
    if q not in ENV:
        A='WORKDIR/audio/raw/';b=subprocess.run(['ffmpeg','-v','error','-i',A+q+'.mp3','-ac','1','-ar','12000','-f','s16le','-'],capture_output=True).stdout;x=np.frombuffer(b,'<i2').astype(float)
        n=len(x)//1000;r=np.sqrt((x[:n*1000].reshape(n,1000)**2).mean(1));ENV[q]=r/np.percentile(r,92)
    return ENV[q]
def level(q,t):
    e=env(q);i=int(round(t*12))
    if i<0 or i>=len(e):return 0
    v=e[i];return 0 if v<.10 else 1 if v<.38 else 2 if v<.80 else 3
def loud(q,t,w=3):
    e=env(q);i=int(t*12);a=e[max(0,i-w):max(0,i+w+1)];return float(a.mean()) if len(a) else 0
def wrap(k,f):
    def g(ex='calm',*a,**kw):
        n=[len(x) for x in(REC,ARMS,LEGS,CLOTHS,SCREENS)];R=f(ex,*a,**kw);RIGS[k]=King(k,R,ex,REC[n[0]:],ARMS[n[1]:],LEGS[n[2]:],CLOTHS[n[3]:],SCREENS[n[4]:]);return R
    return g
for _k in('suntzu','genghis','alexander','napoleon'):setattr(kings,_k,wrap(_k,getattr(kings,_k)))
import assets
# ---------------- baked crowds
BK={}
def bake(objs,name,deform=None,keep=False):
    """evaluate objects and join them into one mesh in its own collection"""
    sc=bpy.context.scene;tmp=bpy.data.collections.new('tmp');sc.collection.children.link(tmp)
    allo=set()
    def add(o):
        if o.name in allo:return
        allo.add(o.name);tmp.objects.link(o)
        if o.parent:add(o.parent)
    for o in objs:add(o)
    bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();bm=bmesh.new();mats=[];idx={}
    for o in objs:
        if o.type not in('MESH','CURVE'):continue
        ev=o.evaluated_get(dg);me=bpy.data.meshes.new_from_object(ev,depsgraph=dg);me.transform(ev.matrix_world);mp=[]
        for m in me.materials:
            if m.name not in idx:idx[m.name]=len(mats);mats.append(m)
            mp.append(idx[m.name])
        n=len(me.polygons);a=np.empty(n,'i');me.polygons.foreach_get('material_index',a);a=np.array(mp or [0])[np.clip(a,0,max(0,len(mp)-1))];me.polygons.foreach_set('material_index',a.astype('i'));bm.from_mesh(me);bpy.data.meshes.remove(me)
    me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free()
    for m in mats:me.materials.append(m)
    if deform:
        n=len(me.vertices);co=np.empty(n*3);me.vertices.foreach_get('co',co);co=deform(co.reshape(-1,3));me.vertices.foreach_set('co',co.ravel())
    sc.collection.children.unlink(tmp);bpy.data.collections.remove(tmp)
    if not keep:
        for o in objs:
            if o.type!='EMPTY':bpy.data.objects.remove(o,do_unlink=True)
    c=bpy.data.collections.new('bk_'+name);c.objects.link(bpy.data.objects.new(name,me));return c
def nodder(a):
    def f(co):
        w=np.clip((-.36-co[:,1])/.3,0,1)*(co[:,2]>.98);y,z=co[:,1]+.42,co[:,2]-1.1;c,s=np.cos(a*w),np.sin(a*w);o=co.copy();o[:,1]=-.42+y*c-z*s;o[:,2]=1.1+y*s+z*c;return o
    return f
_sol0,_horse0=assets.soldier,assets.horse
def soldier(k,weapon=True,march=0,gait=None):
    key=('s',k,weapon,march,None if gait is None else round(gait,2))
    if key not in BK:c=_sol0(k,weapon,march,gait);BK[key]=bake(list(c.all_objects),c.name)
    return BK[key]
def gal(ph,A=.42,lift=.40,off=(.5,.6,0,.1)):
    g=[]
    for i in range(4):
        p=2*pi*((ph+off[i])%1);y=-A*math.cos(p);l_=max(0,-math.sin(p));z=.10+lift*l_;b=-1 if i<2 else 1;g.append(((y*.42+b*(.07+.16*l_),.50+.22*l_),(y,z)))
    return g
WALK=dict(A=.20,lift=.16,off=(0,.5,.75,.25))
def paw(ph):
    g=[((-.02,.52),(0,.06))]*4;p=2*pi*ph;l_=max(0,math.sin(p));g[1]=((-.16-.12*l_,.60+.10*l_),(-.20+.22*math.cos(p),.16+.26*l_));return g
def horsec(k,mode='run',i=0,n=8,nod=None):
    key=('h',k,mode,i)
    if key not in BK:
        ph=i/n;g={'run':gal(ph),'walk':gal(ph,**WALK),'paw':paw(ph),'stand':None}[mode];nd=nod if nod is not None else {'run':.10*math.sin(2*pi*ph),'walk':.07*math.sin(4*pi*ph),'paw':.18*math.sin(2*pi*ph),'stand':0}[mode]
        c=_horse0(k,1 if mode=='run' else 0,gait=g,tag=f'{mode}{i}');BK[key]=bake(list(c.all_objects),c.name,deform=nodder(nd))
    return BK[key]
def riderc(k,mode='run',i=0,n=8):
    key=('r',k,mode,i)
    if key not in BK:
        h=horsec(k,mode,i,n).objects[0];s=soldier(k).objects[0];a=bpy.data.objects.new('a',h.data);b=bpy.data.objects.new('b',s.data);b.location=(0,.05,.92);BK[key]=bake([a,b],f'rd_{k}_{mode}{i}')
    return BK[key]
assets.soldier=soldier
assets.horse=lambda k,run=0,*a,**kw:horsec(k,'run' if run else 'stand') if kw.get('coll_',True) else _horse0(k,run,*a,**kw)
assets.rider=lambda k,run=1:riderc(k,'run' if run else 'stand')
MNT={}
def mounted(kf,ex,k,loc,rz,run=1,pose=None,col=None,scale=1,hs=1.42,pitch=0):
    R=empty('mnt',loc,(pitch,0,rz),scale=scale);HR=inst(horsec(k,'run' if run else 'stand'),(0,0,0),0,hs,R);INSTS.pop();kings.RIDE[0]=True;r=kf(ex,(0,.06*hs,1.40*hs-.60),0,**(dict(pose=pose) if pose else {}));kings.RIDE[0]=False;r.parent=R
    MNT[k]=Mount(k,R,HR,RIGS[k],loc,rz);return R
class Mount:
    def __init__(s,k,R,HR,king,loc,rz):s.k,s.R,s.HR,s.king,s.loc,s.rz,s.h=k,R,HR,king,Vector(loc),rz,None
    def go(s,t,mode='run',cps=2.2,off=0,fwd=0,side=0,dz=0,amp=1,rz=0):
        ph=(t*cps+off)%1;s.HR.instance_collection=horsec(s.k,mode,int(ph*8)%8) if mode!='stand' else horsec(s.k,'stand');b={'run':.11,'walk':.03}.get(mode,0)*amp;pt={'run':.075,'walk':.02}.get(mode,0)*amp
        return s.put(s.loc+Matrix.Rotation(s.rz,3,'Z')@Vector((side,-fwd,0)),s.rz+rz,ph,b,pt,dz)
    def put(s,p,rz,ph=0,b=0,pt=0,dz=0):
        p=Vector(p);p.z=(s.h(p.x,p.y) if s.h else p.z)+dz+b*math.sin(2*pi*ph);s.R.location=p;s.R.rotation_euler=(pt*math.cos(2*pi*ph),0,rz);return ph
    def ride(s,t,p,rz,mode='run',cps=2.25,dz=.08,pitch=0):
        ph=(t*cps)%1;s.HR.instance_collection=horsec(s.k,mode,int(ph*8)%8) if mode!='stand' else horsec(s.k,'stand');s.put(p,rz,ph,{'run':.11,'walk':.03}.get(mode,0),{'run':.075,'walk':.02}.get(mode,0),dz)
        if pitch:s.R.rotation_euler.x-=pitch
        return ph
    def show(s,on=True):s.king.show(on);vis([s.HR],on)
class Crowd:
    """instances placed by a scene, animated by swapping baked poses"""
    def __init__(s,name,hfn=None):s.L=[d for d in INSTS if d['c'].startswith('bk_'+name)];s.h=hfn
    def set(s,d,off=(0,0,0),rot=(0,0,0),coll=None):
        q=Matrix.Rotation(d['rot'],3,'Z');p=d['loc']+q@Vector(off)
        if s.h:p.z=s.h(p.x,p.y)+off[2]+(d['loc'].z-s.h(d['loc'].x,d['loc'].y))
        d['e'].location=p;d['e'].rotation_euler=(rot[0],rot[1],d['rot']+rot[2])
        if coll:d['e'].instance_collection=coll
    def idle(s,t,k=None,amp=1):
        for i,d in enumerate(s.L):s.set(d,(0,0,.03*amp*abs(math.sin(wv(3)*t+i*1.3))),(.02*amp*math.sin(wv(3.4)*t+i),.045*amp*math.sin(wv(3)*t+i*2.1),.16*amp*math.sin(wv(6)*t+i*1.9)))
    def show(s,on=True):vis([d['e'] for d in s.L],on)
    def follow(s,t,k,P0,rz,speed,off,mode='run',cps=2.25,jig=.1,rot=None):
        """a pack riding or marching behind a moving point"""
        q=Matrix.Rotation(rz,3,'Z');P=Vector((*P0,0)[:3])+q@Vector((0,-speed*t,0))
        for i,(d,o) in enumerate(zip(s.L,off)):
            ph=(t*cps+i*.37)%1;p=P+q@Vector((o[0]+jig*math.sin(1.1*t+i*2),o[1]+jig*2*math.sin(.8*t+i*1.7),0));z=s.h(p.x,p.y) if s.h else P0[2] if len(P0)>2 else 0;foot=mode=='march';b,pt=(.10,.07) if mode=='run' else (.03*abs(math.sin(2*pi*ph))/max(.01,abs(math.sin(2*pi*ph))),.02)
            d['e'].location=(p.x,p.y,z+(.03 if foot else 0)+b*math.sin(2*pi*ph)*(0 if foot else 1));d['e'].rotation_euler=(pt*math.cos(2*pi*ph),0,rz+(rot[i] if rot else 0));d['e'].instance_collection=soldier(k,gait=2*pi*(int(ph*8)%8)/8) if foot else riderc(k,mode,int(ph*8)%8)
    def cheer(s,t,amp=1):
        for i,d in enumerate(s.L):s.set(d,(0,0,.16*amp*abs(math.sin(4.2*t+i*1.7))),(0,.06*math.sin(4.2*t+i),0))
    def march(s,t,k,speed=.9,cps=1.0,stay=False,dz=0):
        for i,d in enumerate(s.L):
            ph=(t*cps+(i%2)*.06)%1;s.set(d,(0,0 if stay else -speed*t,dz+.03*abs(math.sin(2*pi*ph))),(.03,.03*math.sin(2*pi*ph),0),soldier(k,gait=2*pi*(int(ph*8)%8)/8))
    def ride(s,t,k,mode='run',speed=5,cps=2.2,adv=None):
        for i,d in enumerate(s.L):
            ph=(t*cps+i*.37)%1;b,pt=(.10,.07) if mode=='run' else (.025,.02);f=(adv(i,t) if adv else speed*t);s.set(d,(0,-f,b*math.sin(2*pi*ph)),(pt*math.cos(2*pi*ph),0,0),riderc(k,mode,int(ph*8)%8))
FLAGS=[];_f0=assets.flag
def flag(k,loc,h=3,w=1.1,parent=None,seed=0,vertical=False,cols=None,rz=0):
    i0=len(REC);e=_f0(k,loc,h,w,parent,seed,vertical,cols,rz);W=w if not vertical else w*.5
    for o in REC[i0:]:
        if o.type=='MESH' and any(m.type=='SOLIDIFY' for m in o.modifiers):
            n=len(o.data.vertices);co=np.empty(n*3);o.data.vertices.foreach_get('co',co);FLAGS.append((o,co.reshape(-1,3).copy(),W,seed))
    return e
assets.flag=flag;assets.mounted=mounted
def flags(t,sp=5,amt=.13):
    sp=wv(6.28/sp)
    for o,co,W,seed in FLAGS:
        n=co.copy();u=(co[:,0]-.03)/W;n[:,1]=amt*np.sin(u*7+seed+co[:,2]*1.2-sp*t)*u;o.data.vertices.foreach_set('co',n.ravel());o.data.update()
def flags_loop(t,period,amt=.13,cyc=3):flags(t,2*pi*cyc/period,amt)
class Boom:
    """cannon shot: recoil, flash and a rolling puff of smoke"""
    def __init__(s,c,n=26,size=1,seed=1,col='#d8d4cc'):
        s.c=c;rnd=random.Random(seed);m=mat('smoke'+col,col,rough=1);s.b=[]
        for i in range(n):
            bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=3,radius=1);o_=Vector((rnd.uniform(0,50),0,0))
            for v in bm.verts:v.co*=1+.30*noise.fractal(v.co*1.3+o_,1.0,2.1,3)
            s.b.append((from_bm(bm,m,smooth=180),Vector((rnd.gauss(0,.20),-rnd.uniform(.05,1.7),rnd.gauss(.08,.15))),rnd.uniform(.07,.17)*size,rnd.uniform(0,.10)))
        s.f=ball(mat('flash','#ffc060',emit=40),1,(0,0,0),seg=16);l=bpy.data.lights.new('fl','POINT');l.color=(1,.6,.25);l.shadow_soft_size=.3;s.l=bpy.data.objects.new('fl',l);_link0(s.l)
    def at(s,tau,move=0):
        c=s.c;k=c['scale'];q=Matrix.Rotation(c['rz'],3,'Z');rec=(.32*min(1,max(0,tau)*14)*math.exp(-2.6*max(0,tau))) if tau>=0 else 0;base=c['loc']+q@Vector((0,-move,0));c['e'].location=base+q@Vector((0,rec*k,0));c['e'].rotation_euler=(-.10*rec*3,0,c['rz']);mz=base+q@Vector((0,-.80*k,.52*k))
        for o,d,r,dl in s.b:
            u=tau-dl
            if u<=0 or u>2.4:o.scale=(0,0,0);continue
            g=1-math.exp(-5*u);o.location=mz+q@(d*g*k)+Vector((.12*u,0,.35*u*k));o.scale=(r*k*(.35+1.5*g)*(1-sm((u-1.0)/1.4)),)*3
        fl=0<=tau<.13;s.f.location=mz+q@Vector((0,-.15*k,0));s.f.rotation_euler=(0,0,c['rz']);s.f.scale=(.10*k,.34*k,.10*k) if fl else(0,0,0);s.l.location=mz+q@Vector((0,-.4*k,.2));s.l.data.energy=1300 if fl else 0
class Snow:
    """a box of flakes that falls and wraps, seamless every LP seconds"""
    def __init__(s,c,size,n=900,r=.018,seed=1,drift=.5):
        rnd=random.Random(seed);m=mat('flake','#ffffff',rough=.5,emit=.5);bm=bmesh.new();s.H=size[2];s.o=[];s.dr=drift
        for i in range(n):bmesh.ops.create_icosphere(bm,subdivisions=1,radius=r*rnd.uniform(.5,1.2),matrix=Matrix.Translation((rnd.uniform(-.5,.5)*size[0],rnd.uniform(-.5,.5)*size[1],rnd.uniform(0,size[2]))))
        a=from_bm(bm,m,smooth=180)
        b=bpy.data.objects.new('snow2',a.data);_link0(b);s.o=[a,b];s.c=Vector(c)
    def at(s,t,n=None,c=None):
        n=n or max(1,round(LP[0]*1.1/s.H));f=(t*n/LP[0])%1;C=Vector(c) if c is not None else s.c
        for k,o in enumerate(s.o):o.location=C+Vector((s.dr*math.sin(wv(6)*t),0,s.H*(k-f)))
    def show(s,on=True):vis(s.o,on)
def wheels(c,ang):
    for w in c['wh']:w.rotation_mode='QUATERNION';w.rotation_quaternion=(Matrix.Rotation(pi/2,3,'Y')@Matrix.Rotation(ang,3,'Z')).to_quaternion()
def crane_flap(e,t,sp=9):
    """paper crane: squash the wings to flap"""
    e.scale=(e['s'],e['s'],e['s']*(1+.9*math.sin(sp*t))) if 's' in e else e.scale
import scenes
from scenes import *
# ---------------- runner
def look(loc,target,lens=33,fstop=None,focus=None):
    o=bpy.context.scene.camera;o.location=loc;o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler();o.data.lens=lens
    if fstop:o.data.dof.use_dof=True;o.data.dof.aperture_fstop=fstop
    if focus is not None:o.data.dof.focus_distance=(Vector(focus)-Vector(loc)).length
OUTD='WORKDIR/out/anim'
import plan
def start(n):
    sys.argv[1]=n;scenes.base(1280,720,4,'x.png',exp=scenes.EX.get(n,.12),**scenes.SK[n]);getattr(scenes,n)()
def move(t,D,a,b,at,bt,la=33,lb=None,fstop=None,focus=None,ez=False):
    k=sm(t/D) if ez else t/D;look(vl(a,b,k),vl(at,bt,k),lerp(la,lb or la,k),fstop,focus)
def run(n,fns):
    """fns: name -> (update(t,D,T), crop box or None). argv: set names|all prev|final step"""
    # half:name renders the frames that lie halfway between the normal ones, for real 24 fps in fast shots
    q_=sys.argv[2] if len(sys.argv)>2 else 'all';half=q_.startswith('half:');q_=q_.replace('half:','');want=q_.split(',') if q_!='all' else None;prev=len(sys.argv)>3 and sys.argv[3]=='prev';step=int(sys.argv[4]) if len(sys.argv)>4 else 12
    s=bpy.context.scene;c=s.cycles;c.seed=7;c.max_bounces=4;c.diffuse_bounces=2;c.glossy_bounces=2;s.render.image_settings.file_format='PNG';s.render.image_settings.compression=30;s.render.use_persistent_data=True
    c.debug_bvh_type='DYNAMIC_BVH';c.use_light_tree=False
    c.caustics_reflective=c.caustics_refractive=False
    if n!='s12':c.transparent_max_bounces=2;c.use_fast_gi=True;c.fast_gi_method='REPLACE';c.ao_bounces_render=1
    for m in bpy.data.materials:m.cycles.emission_sampling='NONE'
    if os.environ.get('TH'):s.render.threads_mode='FIXED';s.render.threads=int(os.environ['TH'])
    if prev:s.render.resolution_percentage=40
    for sc_ in plan.P:
        for sh in plan.scene(sc_)['shots']:
            if sh['set']!=n or (want and sh['fn'] not in want):continue
            if sh['fn'] not in fns:print('MISSING',sh['id']);continue
            fn,box=fns[sh['fn']];d=f'{OUTD}/{"prev/" if prev else ""}{sh["id"]}{"h" if half else ""}';os.makedirs(d,exist_ok=True);[os.remove(d+'/'+x) for x in os.listdir(d) if prev];t0=time.time();k=0;LP[0]=sh['loop'] or 6.0;D=sh['dur']
            def one(i,p,bx,sm_):
                c.samples=sm_;s.render.use_border=bool(bx);s.render.use_crop_to_border=bool(bx)
                if bx:s.render.border_min_x,s.render.border_min_y,s.render.border_max_x,s.render.border_max_y=bx
                fn((i+.5*half)/FPS,D,sh['T']);s.camera.data.clip_start=float(os.environ.get('CLIP','.1'));s.render.filepath=p+'.tmp.png';bpy.ops.render.render(write_still=True);os.replace(p+'.tmp.png',p)
            if box and not prev:
                json.dump(dict(box=box),open(d+'/box.json','w'))
                if not os.path.exists(d+'/plate.png'):one(0,d+'/plate.png',None,8)
            N=sh['frames'];L=list(range(0,N,step)) if prev else range(N)
            if prev and step>=N:L=[0]
            for i in L:
                p=f'{d}/f{i:04d}.png'
                if os.path.exists(p) and not prev:continue
                one(i,p,None if prev else box,int(os.environ.get('SPP','2')) if not prev else 2);k+=1
            print(f'>> {sh["id"]}: {k} of {N} frames, {(time.time()-t0)/max(1,k):.1f}s each',flush=True)
