from env import *
PAL=dict(suntzu=('#1f7a5a','#0f4337'),genghis=('#2f7fc4','#173f73'),alexander=('#5a2a92','#d79a3a'),napoleon=('#1b2d5e','#f2ede2'))
EYE=dict(suntzu='#7dffc8',genghis='#ffb040',alexander='#ffe278',napoleon='#96d7ff')
def eyes_s(k,parent,z,y,r=.02,dx=.055):
    g=mat('eye'+k,EYE[k],emit=9)
    for s in(-1,1):ball(g,r,(s*dx,y,z),(1,.5,1.35),parent,seg=12)
def soldier(k,weapon=True,march=0,gait=None):
    """~1.15 tall robot trooper as a collection"""
    old=CUR[0];c=coll(f'sol_{k}_{march}' if gait is None else f'sol_{k}_g{gait:.2f}');CUR[0]=c;A=enamel('s1'+k,PAL[k][0]);Bm=enamel('s2'+k,PAL[k][1]);D=DARK();G=GOLD();St=STEEL();gl=mat('glass','#050608',rough=.1,coat=1);wh=mat('white','#f2ede2',rough=.45,coat=.5)
    m=march
    for s in(-1,1):
        f=(s*.085,-.10*m*s,0.03+(.05 if m*s<0 else 0))
        if gait is not None:g_=gait+(0 if s<0 else pi);f=(s*.085,-.17*math.sin(g_),.03+.11*max(0,math.cos(g_)))
        between(D if k!='napoleon' else wh,(s*.08,0,.36),(f[0],f[1],.10),.045,.05);ball(Bm if k!='alexander' else G,.065,(f[0],f[1]-.02,f[2]),(.9,1.4,.7),seg=16)
    lathe(A,[(.0,.30),(.13,.31),(.165,.40),(.16,.55),(.135,.66),(.05,.71)],seg=24);torus(G if k!='genghis' else mat('leather','#6b3c1d',rough=.55),.166,.014,(0,0,.42),seg=24,ms=6)
    if k=='napoleon':
        for s in(-1,1):tube(wh,[(s*.12,-.10,.66),(0,-.165,.55),(-s*.12,-.11,.44)],.014,smooth=False)
        for s in(-1,1):ball(mat('red2','#b3202a',rough=.5),.05,(s*.15,0,.66),(1.2,1,.5),seg=12)
    if k=='genghis':fur(mat('fur','#7a5130',rough=.85,sheen=.8),.11,.035,(0,0,.70),None,n=70,length=.05,thick=.012)
    if k=='alexander':
        for i in range(9):
            a=2*pi*i/9;box(wh,(.075,.014,.13),(.155*math.cos(a),.155*math.sin(a),.30),(0,0,a+pi/2),bevel=0)
    ball(A,.155,(0,0,.86),(1,.95,.98),seg=28);ball(gl,.125,(0,-.055,.86),(1,.85,.72),seg=24);eyes_s(k,None,.865,-.158)
    for s in(-1,1):ball(D,.045,(s*.17,0,.62),seg=12)
    if k=='suntzu':
        lathe(mat('straw','#c9a25a',rough=.7,vary=.2),[(.25,.93),(.255,.94),(.14,1.03),(0,1.13)],seg=24);torus(mat('silkred','#8d1f1c',rough=.55),.15,.012,(0,0,1.025),seg=20,ms=6)
    elif k=='genghis':
        lathe(St,[(.16,.95),(.12,1.03),(.05,1.10),(.012,1.2)],seg=20);fur(mat('fur','#7a5130',rough=.85,sheen=.8),.145,.03,(0,0,.95),None,n=90,length=.045,thick=.012)
    elif k=='alexander':
        lathe(G,[(.17,.93),(.16,.99),(.10,1.045),(0,1.06)],seg=24)
        for i in range(14):
            a=math.radians(20+i*12);tube(mat('crest','#7a1fb0',rough=.6,sheen=.7),[(0,-.13*math.cos(a),.92+.15*math.sin(a)),(0,-.21*math.cos(a+.1),.92+.24*math.sin(a+.1))],.022,taper=[1,.7],res=2)
    else:
        lathe(mat('felt','#15161c',rough=.75),[(.135,.95),(.13,.96),(.145,1.16),(0,1.17)],seg=24);plate(G,[(0,.05),(.045,0),(0,-.05),(-.045,0)],.012,(0,-.145,1.06),bevel=.003);tube(mat('red2','#b3202a',rough=.5),[(0,-.11,1.15),(0,-.12,1.25)],.022);lathe(mat('felt','#15161c'),[(.13,.955),(.19,.95),(.19,.96),(.13,.965)],(0,-.03,0),arc=(-pi,0),seg=16)
    if weapon:
        wd=mat('ash','#9b6b38',rough=.5,vary=.25)
        if k=='napoleon':
            between(A,(-.17,0,.62),(-.21,-.13,.50),.04,.035);between(A,(.17,0,.62),(.10,-.16,.52),.04,.035);e=empty('mus',(-.17,-.13,.44),(.10,.12,0));box(wd,(.035,.05,.42),(0,0,.16),parent=e,bevel=.008);cyl(St,.011,.011,.62,(0,-.012,.52),parent=e,seg=8,bevel=0);cyl(St,.012,.0,.2,(0,-.012,.92),parent=e,seg=6,bevel=0)
        elif k=='alexander':
            between(A,(-.17,0,.62),(-.22,-.15,.58),.04,.035);sarissa(None,(-.22,-.17,0),(.05,0,0),2.0);sh=empty('sh',(.17,-.17,.52),(0,0,.25));lathe(G,[(.0,.05),(.10,.04),(.18,.0),(.19,-.01)],(0,0,0),(pi/2,0,0),sh,seg=28);star16(mat('white','#f2ede2'),.10,(0,-.052,0),(0,0,0),sh,th=.012)
        elif k=='suntzu':
            between(A,(-.17,0,.62),(-.21,-.15,.58),.045,.05);e=empty('ji',(-.21,-.17,0),(.04,0,0));cyl(mat('silkred','#8d1f1c',rough=.55),.014,.014,1.55,(0,0,.78),parent=e,seg=10,bevel=0);plate(St,[(0,.22),(.03,.06),(.02,0),(-.02,0),(-.03,.06)],.014,(0,0,1.55),parent=e,bevel=.003);plate(St,[(-.02,-.05),(-.16,-.02),(-.13,.04),(-.02,.05)],.012,(0,0,1.5),parent=e,bevel=.003);between(A,(.17,0,.62),(.17,-.15,.5),.045,.04)
        else:
            between(A,(-.17,0,.62),(-.24,-.20,.62),.04,.035);bow(None,(-.25,-.22,.62),(0,0,.2),.55);between(A,(.17,0,.62),(.08,-.17,.62),.04,.035)
    CUR[0]=old;return c
def horse(k,run=0,col=None,barding=None,coll_=True,parent=None,gait=None,tag=''):
    old=CUR[0]
    if coll_:c=coll(f'horse_{k}_{run}{tag}');CUR[0]=c
    P=parent;H_=enamel('h'+k,col or dict(suntzu='#cfc6b2',genghis='#8a5a34',alexander='#1c1b20',napoleon='#d9d4ca')[k],r=.35);D=DARK();G=GOLD();mane=mat('mane'+k,dict(suntzu='#2a2a2a',genghis='#17120e',alexander='#0c0c0e',napoleon='#f3efe6')[k],rough=.6,sheen=.5);Bm=enamel('s1'+k,PAL[k][0])
    ball(H_,.30,(0,-.28,.98),(.95,1.15,1.05),P);ball(H_,.29,(0,.34,.98),(1,1.15,1.08),P);between(H_,(0,-.3,.98),(0,.36,.98),.28,.275,P)
    between(H_,(0,-.46,1.10),(0,-.80,1.58),.20,.13,P);ball(H_,.15,(0,-.81,1.60),parent=P);between(H_,(0,-.80,1.62),(0,-1.12,1.44),.135,.085,P);ball(H_,.095,(0,-1.12,1.44),(1,1,.95),P)
    gl=mat('glass','#050608',rough=.1,coat=1)
    for s in(-1,1):
        ball(gl,.05,(s*.115,-.90,1.60),(.5,1.2,1),P,seg=16);ball(mat('eye'+k,EYE[k],emit=9),.022,(s*.138,-.905,1.605),(.5,1,1.2),P,seg=10)
        cyl(H_,.045,.0,.15,(s*.07,-.74,1.79),(-.1,s*.15,0),P,seg=10,bevel=0);tube(G,[(s*.13,-.86,1.68),(s*.125,-1.0,1.5),(s*.10,-1.08,1.42)],.012,P);tube(mat('leather','#6b3c1d',rough=.55),[(s*.10,-1.06,1.42),(s*.20,-.6,1.25),(s*.10,-.25,1.42)],.012,P)
    rm=random.Random(3)
    for i in range(46):
        t=i/45;x=rm.uniform(-.035,.035);y=-.74+.46*t;z=1.77-.52*t;sd=rm.choice((-1,1))*rm.uniform(.06,.17);l_=rm.uniform(.8,1.25);tube(mane,[(x,y,z-.03),(x+sd*.5,y+.05*l_+.07*run,z+.07*l_),(x+sd*(1-.35*run),y+(.07+.13*run)*l_,z-(.13-.10*run)*l_)],.024,P,taper=[1.1,1,.15],res=2)
    for i in range(26):
        a=rm.uniform(-.07,.07);b=rm.uniform(-.07,.07);q=rm.uniform(.8,1.12);tube(mane,[(a*.4,.62,1.12+b*.3),(a,.78+.10*run,1.13+.05*run+b*.5),(a*1.7,.88+.26*run+b,.82+.20*run+b),(a*1.2,(.86+.42*run),1.12-(.72-.42*run)*q+b*.4)],.03,P,taper=[1,1.2,1,.12],res=2)
    L=[((-.15,-.38),(0,-.40),(0,-.38)),((.15,-.38),(0,-.40),(0,-.38)),((-.15,.42),(0,.46),(0,.42)),((.15,.42),(0,.46),(0,.42))]
    gal=[(-.42,.62,-.62,.42),(-.30,.55,-.30,.22),(.30,.58,.62,.40),(.18,.52,.48,.26)]
    for i,((x,y),_,_) in enumerate(L):
        if gait:
            (ky,kz),(fy,fz)=gait[i];k_=(x,y+ky,kz);f=(x,y+fy,fz)
        elif run:
            ky,kz,fy,fz=gal[i];k_=(x,y+ky*.55,kz+.02);f=(x,y+fy,fz-.10)
        else:k_=(x,y-.02,.52);f=(x,y,.06)
        between(H_,(x,y,.92),k_,.115,.065,P);ball(D,.07,k_,parent=P,seg=16);between(H_,k_,f,.055,.05,P);d=(Vector(f)-Vector(k_)).normalized();between(D,Vector(f)-d*.02,Vector(f)+d*.08,.055,.075,P)
    lathe(Bm,[(.0,.33),(.18,.31),(.30,.10),(.325,-.18),(.315,-.18)],(0,.03,.98),parent=P,scale=(1,1.05,1),seg=28);torus(G,.325,.016,(0,.03,.80),parent=P,scale=(1,1.05,1),seg=36,ms=8)
    ball(mat('leather','#6b3c1d',rough=.55),.2,(0,.05,1.28),(.9,1.25,.35),P);lathe(Bm,[(.21,.0),(.235,.0),(.235,.09),(.21,.09)],(0,-.52,1.13),(-.62,0,0),P,seg=24)
    if coll_:CUR[0]=old;return c
def rider(k,run=1):
    s=soldier(k);h=horse(k,run);old=CUR[0];c=coll(f'rider_{k}_{run}');CUR[0]=c;inst(h);inst(s,(0,.05,.92),0,1.0);CUR[0]=old;return c
def mounted(kf,ex,k,loc,rz,run=1,pose=None,col=None,scale=1,hs=1.42,pitch=0):
    R=empty('mnt',loc,(pitch,0,rz),scale=scale);HR=empty('hr',parent=R,scale=hs);horse(k,run,col,coll_=False,parent=HR)
    RIDE[0]=True;r=kf(ex,(0,.06*hs,1.40*hs-.60),0,**(dict(pose=pose) if pose else {}));RIDE[0]=False;r.parent=R;return R
def hatprop(k,loc,rot=(0,0,0),scale=1):
    r=KINGS[k]();h=next(o for o in r.children_recursive if o.name.startswith('hat'));keep=set(h.children_recursive)|{h};P=empty('hp',loc,rot,scale=scale)
    for o in [r]+list(r.children_recursive):
        if o not in keep:bpy.data.objects.remove(o,do_unlink=True)
    h.parent=P;h.location=(0,0,0);return P
def flag(k,loc,h=3,w=1.1,parent=None,seed=0,vertical=False,cols=None,rz=0):
    e=empty('flag',loc,(0,0,rz),parent=parent);cyl(mat('pole','#5b3820',rough=.6),.03,.03,h,(0,0,h/2),parent=e,seg=10,bevel=0);ball(GOLD(),.07,(0,0,h+.03),parent=e,seg=14)
    cols=cols or {'suntzu':['#1f7a5a'],'genghis':['#2f7fc4'],'alexander':['#5a2a92'],'napoleon':['#23408f','#f2ede2','#b3202a']}[k];n=len(cols);W,Hh=(w,w*.62) if not vertical else (w*.5,w*1.5)
    for q,c in enumerate(cols):
        bm=bmesh.new();nx,nz=12,10;g=[]
        for j in range(nz+1):
            row=[]
            for i in range(nx+1):
                u=(q+i/nx)/n;x=.03+u*W;z=h-.08-j/nz*Hh;y=.10*math.sin(u*7+seed+z*1.2)*u;row.append(bm.verts.new((x,y,z-.10*u*u*W)))
            g.append(row)
        for j in range(nz):
            for i in range(nx):bm.faces.new((g[j][i],g[j][i+1],g[j+1][i+1],g[j+1][i]))
        o=from_bm(bm,mat('fl'+c,c,rough=.7,sheen=.4),e,smooth=180);o.modifiers.new('s','SOLIDIFY').thickness=.012
    if k in('alexander','suntzu','genghis'):cyl(GOLD(),W*.13,W*.13,.05,(.03+W*.5,.02,h-.1-Hh*.45),(pi/2,0,0),e,seg=20,bevel=.004)
    return e
def wallrun(m,a,b,h=1.8,t=.5,parent=None,cren=True,cap=None,cw=.32):
    a,b=Vector((*a,0)),Vector((*b,0));d=b-a;L_=d.length;ang=math.atan2(d.y,d.x);e=empty('wall',(a+b)/2,(0,0,ang),parent);box(m,(L_,t,h),(0,0,h/2),parent=e,bevel=.03);box(cap or m,(L_+.05,t+.14,.12),(0,0,h),parent=e,bevel=.02)
    if cren:
        n=max(2,int(L_/(cw*2)))
        for i in range(n):box(m,(cw,.16,.30),(-L_/2+(i+.5)*L_/n,-t/2+.06,h+.2),parent=e,bevel=.02)
    return e
def tower(m,p,r=.55,h=2.6,parent=None,seg=20,cap=None,cren=True):
    e=empty('tower',(*p,0),parent=parent);lathe(m,[(r*1.18,0),(r,.5),(r*.96,h*.9),(r*1.14,h),(r*1.14,h+.12),(r*.9,h+.12),(0,h+.1)],parent=e,seg=seg)
    if cren:
        for i in range(8):a=2*pi*i/8;box(m,(.24,.16,.28),(r*1.02*math.cos(a),r*1.02*math.sin(a),h+.24),(0,0,a+pi/2),e,bevel=.02)
    return e
def proof(m,w,d,h,z,parent,lift=.35,over=1.0,top=.12,n=14,ridge=None):
    """curved east-asian roof on a square plan"""
    bm=bmesh.new();rows=[];M=48
    for j in range(n+1):
        t=j/n;k=(1-t)**1.0;row=[]
        for i in range(M):
            s=i/M*4;q=int(s);u=s-q;pts=[(-1+2*u,-1),(1,-1+2*u),(1-2*u,1),(-1,1-2*u)][q];c=max(0,abs(2*u-1))**3;f=(top+(1-top)*k);x=pts[0]*w/2*over*f;y=pts[1]*d/2*over*f;row.append(bm.verts.new((x*(1+.05*c*k),y*(1+.05*c*k),z+h*(t**1.7)*.96+h*.04*t+lift*c*k**3)))
        rows.append(row)
    for a,b in zip(rows,rows[1:]):
        for i in range(M):bm.faces.new((a[i],a[(i+1)%M],b[(i+1)%M],b[i]))
    bm.faces.new(rows[-1]);o=from_bm(bm,m,parent,smooth=50);o.modifiers.new('s','SOLIDIFY').thickness=.09
    for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1)):
        P=[]
        for j in range(n+1):
            t=j/n;k=1-t;f=(top+(1-top)*k);P.append((sx*w/2*over*f*(1+.05*k),sy*d/2*over*f*(1+.05*k),z+h*(t**1.7)*.96+h*.04*t+lift*k**3+.05))
        tube(ridge or m,P,.055,parent,taper=[1.1]*(n+1),res=3);ball(GOLD(),.07,P[0],parent=parent,seg=12)
    # tile ribs
    for side in range(4):
        for i in range(-6,7):
            u=i/7;P=[]
            for j in range(0,n+1,2):
                t=j/n;k=1-t;f=(top+(1-top)*k);c=abs(u)**3;xx=u*f*(1+.05*c*k);p=[(xx*w/2,-f*d/2),(f*w/2,xx*d/2),(-xx*w/2,f*d/2),(-f*w/2,-xx*d/2)][side];P.append((p[0]*over,p[1]*over,z+h*(t**1.7)*.96+h*.04*t+lift*c*k**3+.02))
            tube(m,P,.028,parent,res=2)
def castle_suntzu():
    old=CUR[0];c=coll('castle_suntzu');CUR[0]=c;st=hz(mat('stoneA','#8f9489',rough=.9,bump=.8,bscale=7,vary=.35));rd=hz(mat('lacq','#8e2a20',rough=.35,coat=.6));rf=hz(mat('tile','#1d5a49',rough=.35,coat=.5));cr=hz(mat('plaster','#e9e0ca',rough=.8,vary=.12,bscale=4));G=GOLD()
    e=empty('base');lathe(st,[(4.6,0),(4.1,1.1),(4.1,1.15),(0,1.15)],parent=e,seg=4,smooth=20,rot=(0,0,pi/4));
    z=1.15
    for w,h,rw,rh in((4.1,1.25,6.0,1.0),(3.0,1.1,4.6,.95),(2.0,1.0,3.4,1.35)):
        box(cr,(w,w,h),(0,0,z+h/2),parent=e,bevel=.02)
        for i in range(5):
            u=(i/4-.5)*w
            for p in((u,-w/2),(u,w/2),(-w/2,u),(w/2,u)):cyl(rd,.075,.075,h,(p[0]*1.03,p[1]*1.03,z+h/2),parent=e,seg=12,bevel=0)
        for u in(-.26,.26):box(mat('winlit','#ffcf7a',emit=2.2),(w*.2,.05,h*.45),(u*w,-w/2-.005,z+h*.5),parent=e,bevel=0)
        for k in range(4):a=k*pi/2;box(rd,(w*1.06,.09,.1),(-math.sin(a)*w/2*1.03*-1,-math.cos(a)*w/2*1.03,z+h*.93),(0,0,a),e,bevel=0)
        z+=h;proof(rf,rw,rw,rh,z-.12,e);z+=rh*.52
    cyl(G,.05,.02,1.0,(0,0,z+1.1),parent=e,seg=12);ball(G,.15,(0,0,z+.75),parent=e,seg=18);ball(G,.1,(0,0,z+1.0),parent=e,seg=18)
    R_=5.6
    for a,b in(((-R_,-R_),(-1.1,-R_)),((1.1,-R_),(R_,-R_)),((R_,-R_),(R_,R_)),((R_,R_),(-R_,R_)),((-R_,R_),(-R_,-R_))):wallrun(st,a,b,1.7,.55,e)
    g=empty('gate',(0,-R_,0),parent=e)
    for s in(-1,1):box(st,(.8,.9,2.3),(s*1.25,0,1.15),parent=g,bevel=.03);cyl(rd,.1,.1,2.2,(s*.8,-.4,1.1),parent=g,seg=14)
    box(rd,(1.5,.12,1.9),(0,.05,.95),parent=g,bevel=.02);box(cr,(3.0,1.0,.8),(0,0,2.6),parent=g,bevel=.02);proof(rf,4.1,2.2,.95,2.95,g,lift=.3,top=.25)
    for i in range(5):
        for j in range(4):ball(G,.045,(-.5+.25*i,-.03,.4+.38*j),parent=g,seg=10)
    for x,y in((-R_,-R_),(R_,-R_),(R_,R_),(-R_,R_)):
        t=empty('ct',(x,y,0),parent=e);box(st,(1.2,1.2,2.3),(0,0,1.15),parent=t,bevel=.03);box(cr,(1.0,1.0,.6),(0,0,2.55),parent=t,bevel=0);proof(rf,1.9,1.9,.85,2.8,t,lift=.22)
    for s in(-1,1):
        L_=empty('lan',(s*1.55,-R_-.75,2.0),parent=e);ball(mat('lantern','#e8452c',rough=.5,emit=1.6),.2,(0,0,0),(1,1,.85),L_,seg=18);cyl(G,.08,.08,.05,(0,0,.17),parent=L_,seg=12);cyl(G,.08,.08,.05,(0,0,-.17),parent=L_,seg=12);cyl(DARK(),.01,.01,.5,(0,0,.4),parent=L_,seg=6,bevel=0)
    flag('suntzu',(-2.6,-R_,1.7),2.6,1.2,e,0,True);flag('suntzu',(2.6,-R_,1.7),2.6,1.2,e,2,True);CUR[0]=old;return c
def ger(s=1,deco='#2f7fc4',loc=(0,0,0),rz=0,parent=None,big=False):
    e=empty('ger',loc,(0,0,rz),parent,s);f=hz(mat('felt_w','#ece5d6',rough=.95,bump=.5,bscale=10,vary=.14));b=hz(mat('gdeco'+deco,deco,rough=.7,sheen=.3));wd=hz(mat('gwood','#b5521f',rough=.5,vary=.2));G=GOLD();rp=hz(mat('rope','#8a6a42',rough=.9))
    lathe(f,[(1.5,0),(1.54,.1),(1.52,1.05),(1.60,1.12),(1.1,1.50),(.42,1.82),(.36,1.84),(.0,1.84)],parent=e,seg=48)
    for z in(.28,.62,.95):torus(rp,1.54,.022,(0,0,z),parent=e,seg=48,ms=6)
    lathe(b,[(1.545,.72),(1.56,.72),(1.56,.88),(1.545,.88)],parent=e,seg=48);lathe(b,[(1.615,1.10),(1.62,1.13),(1.42,1.285),(1.40,1.27)],parent=e,seg=48)
    for i in range(12):
        a=2*pi*i/12;tube(b,[(1.58*math.cos(a),1.58*math.sin(a),1.15),(1.12*math.cos(a),1.12*math.sin(a),1.515),(.45*math.cos(a),.45*math.sin(a),1.83)],.03,e,res=2)
    torus(wd,.34,.045,(0,0,1.87),parent=e,seg=28,ms=8);
    for i in range(3):a=pi*i/3;between(wd,(.33*math.cos(a),.33*math.sin(a),1.88),(-.33*math.cos(a),-.33*math.sin(a),1.88),.02,parent=e,seg=8,bevel=0)
    box(wd,(.78,.14,1.12),(0,-1.52,.56),parent=e,bevel=.02);box(b,(.56,.05,.92),(0,-1.60,.52),parent=e,bevel=.01);ball(G,.04,(.18,-1.64,.52),parent=e,seg=10)
    if big:
        lathe(G,[(.05,1.88),(.09,2.0),(.03,2.15),(.06,2.25),(0,2.6)],parent=e,seg=16)
        for i in range(12):a=2*pi*(i+.5)/12;ball(G,.05,(1.60*math.cos(a),1.60*math.sin(a),1.12),parent=e,seg=10)
    return e
def castle_genghis():
    old=CUR[0];c=coll('castle_genghis');CUR[0]=c;e=empty('b');wd=hz(mat('log','#7b5330',rough=.85,bump=.6,bscale=12,vary=.35));lathe(hz(mat('mound','#9c8a52',rough=1,bump=.4,vary=.3,bscale=3)),[(3.6,0),(3.0,.5),(0,.55)],(0,.6,0),parent=e,seg=40);ger(1.75,loc=(0,.6,.5),parent=e,big=True)
    for x,y,s in((-3.9,-1.2,.82),(3.9,-1.4,.86),(-3.6,2.6,.9),(3.7,2.6,.8),(0,4.6,.85),(-2.4,-3.4,.62),(2.9,-3.6,.58)):ger(s,('#2f7fc4','#b3522a','#d9a23c')[int(abs(x*7))%3],(x,y,0),rz=math.atan2(-x,-y+3)*.4,parent=e)
    rnd=random.Random(4)
    for i in range(64):
        a=2*pi*i/64
        if abs(((a+pi/2+pi)%(2*pi))-pi)<.22:continue
        h=rnd.uniform(1.0,1.35);cyl(wd,.10,.08,h,(6.1*math.cos(a),6.1*math.sin(a),h/2),(rnd.uniform(-.05,.05),rnd.uniform(-.05,.05),0),e,seg=8,bevel=0);cyl(wd,.08,.0,.22,(6.1*math.cos(a),6.1*math.sin(a),h+.1),parent=e,seg=8,bevel=0)
    for s in(-1,1):flag('genghis',(s*1.55,-6.0,0),3.4,1.3,e,s,rz=.2);
    for i in range(5):a=2*pi*i/5;between(wd,(.5*math.cos(a),-4.4+.5*math.sin(a),0),(-.05*math.cos(a),-4.4-.05*math.sin(a),.5),.06,.05,e,seg=8)
    fire(e,(0,-4.4,.1),.8)
    for x,y,r in((-1.9,-5.0,.6),(4.8,.8,2),(-5.0,.7,-1.2)):inst(horse('genghis',0),(x,y,0),r,.8,e)
    CUR[0]=old;return c
def fire(parent,loc,s=1):
    e=empty('fire',loc,parent=parent,scale=s)
    for i,(r,h,c,em) in enumerate(((.26,.9,'#ff5a14',7),(.17,.72,'#ff9a26',11),(.09,.45,'#ffe08a',16))):
        for k in range(3-i//2):a=k*2.1+i;tube(mat('fire'+c,c,emit=em),[(.1*math.cos(a),.1*math.sin(a),0),(.16*math.cos(a+.5),.16*math.sin(a+.5),h*.4),(.03,0,h*(1-.12*k))],r*.62,e,taper=[.7,1,.02],res=4)
    l=bpy.data.lights.new('f','POINT');l.energy=140*s*s;l.color=(1,.42,.12);l.shadow_soft_size=.3;o=bpy.data.objects.new('f',l);o.location=(0,0,.7);link(o,e);return e
def column(m,p,h,r,parent):
    lathe(m,[(r*1.35,0),(r*1.35,.08),(r*1.05,.14),(r,.18),(r*.84,h-.22),(r*1.25,h-.10),(r*1.25,h)],p,parent=parent,seg=36,wave=(.035,12),smooth=30);box(m,(r*2.8,r*2.8,.1),(p[0],p[1],p[2]+h+.03),parent=parent,bevel=.01)
def castle_alexander():
    old=CUR[0];c=coll('castle_alexander');CUR[0]=c;e=empty('b');mb=hz(mat('marble','#efe7d8',rough=.38,vary=.10,bscale=2.5,coat=.2));st=hz(mat('stoneB','#cbb991',rough=.9,bump=.6,bscale=6,vary=.25));rt=hz(mat('terra','#b4552f',rough=.75,vary=.2));pu=enamel('purple','#5a2a92');G=GOLD()
    lathe(st,[(5.0,0),(4.6,.9),(0,.92)],parent=e,seg=40,wave=(.02,9))
    for i in range(4):box(mb,(6.0-.35*i,4.8-.35*i,.16),(0,.3,.98+.16*i),parent=e,bevel=.015)
    for i in range(9):box(mb,(2.0,.32,.1*(9-i)+.02),(0,-2.35-.30*i,.05*(9-i)),parent=e,bevel=.01)
    z=1.54
    for i in range(6):
        for y in(-1.45,2.05):column(mb,(-2.1+.84*i,y,z),2.2,.17,e)
    for j in range(1,4):
        for x in(-2.1,2.1):column(mb,(x,-1.45+.875*j,z),2.2,.17,e)
    box(mb,(3.0,2.4,2.2),(0,.35,z+1.1),parent=e,bevel=.02);box(mat('door','#3a2050',rough=.4,coat=.5),(.8,.06,1.6),(0,-.87,z+.8),parent=e,bevel=.01)
    box(mb,(4.8,4.1,.3),(0,.3,z+2.48),parent=e,bevel=.015);box(pu,(4.84,4.14,.16),(0,.3,z+2.70),parent=e,bevel=.01)
    for i in range(13):box(G,(.10,.05,.13),(-2.2+.3667*i,-1.78,z+2.70),parent=e,bevel=0)
    o=plate(mb,[(-2.5,0),(2.5,0),(0,1.0)],3.9,(0,.3,z+2.80),parent=e,bevel=.02);plate(rt,[(-2.65,-.02),(0,1.05),(2.65,-.02),(2.65,.12),(0,1.2),(-2.65,.12)],4.3,(0,.3,z+2.80),parent=e,bevel=.02);star16(G,.42,(0,-1.70,z+3.14),(0,0,0),e,th=.05)
    for x,zz in((-2.6,z+2.95),(2.6,z+2.95),(0,z+4.05)):lathe(G,[(.10,0),(.05,.1),(.13,.25),(.05,.42),(0,.6)],(x,-1.75,zz),parent=e,seg=14)
    pts=[(6.2*math.cos(a),6.2*math.sin(a)) for a in[-pi/2+.22+i*(2*pi-.44)/9 for i in range(10)]]
    for a,b in zip(pts,pts[1:]):wallrun(st,a,b,1.6,.5,e,cap=mb)
    for i,p in enumerate(pts):tower(st,p,.62 if i in(0,9) else .5,2.7 if i in(0,9) else 2.2,e,cap=mb)
    for i in(0,9):flag('alexander',(*pts[i],2.8),2.3,1.35,e,i,rz=.15)
    for s in(-1,1):
        w=cloth(mat('fl#5a2a92','#5a2a92',rough=.7,sheen=.4),.7,.72,1.7,e,(s*1.26,-1.72,z+2.3),folds=2,sweep=0,depth=.03,trim=mat('capet','#c9973c',metal=.8,rough=.4),nx=16,nz=16)
    CUR[0]=old;return c
def castle_napoleon():
    old=CUR[0];c=coll('castle_napoleon');CUR[0]=c;e=empty('b');br=hz(mat('brick','#b98a5e',rough=.9,bump=.5,bscale=8,vary=.25));cs=hz(mat('coping','#e8dcc2',rough=.7,vary=.1));gr=hz(mat('rampart','#5f8a34',rough=1,bump=.5,vary=.3,bscale=3));sl=hz(mat('slate','#3c4a5e',rough=.4,coat=.4));cr=hz(mat('pal','#efe4cd',rough=.7,vary=.08));G=GOLD();gl=mat('winlit','#ffcf7a',emit=2.2)
    P=[]
    for i in range(10):
        a=-pi/2+pi/5+i*pi/5;r=7.0 if i%2==0 else 4.7;P.append((r*math.cos(a),r*math.sin(a)))
    bm=bmesh.new();lo=[bm.verts.new((x*1.05,y*1.05,0)) for x,y in P];hi=[bm.verts.new((x,y,1.35)) for x,y in P];inn=[bm.verts.new((x*.86,y*.86,1.35)) for x,y in P];cen=[bm.verts.new((x*.80,y*.80,.8)) for x,y in P]
    for A,B_,mi in((lo,hi,0),(hi,inn,1),(inn,cen,1)):
        for i in range(10):f=bm.faces.new((A[i],A[(i+1)%10],B_[(i+1)%10],B_[i]));f.material_index=mi
    f=bm.faces.new(cen);f.material_index=1;from_bm(bm,[br,gr],e,smooth=0)
    for i in range(10):
        a,b=P[i],P[(i+1)%10];tube(cs,[(*a,1.38),(*b,1.38)],.10,e,smooth=False,res=3)
        for t in(.25,.5,.75) if i not in(9,8) else():x,y=a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t;box(br,(.34,.34,.34),(x*.96,y*.96,1.5),(0,0,math.atan2(b[1]-a[1],b[0]-a[0])),e,bevel=.02)
    # palace with mansard
    box(cr,(4.2,2.2,1.9),(0,.9,1.75),parent=e,bevel=.02);box(cs,(4.4,2.4,.14),(0,.9,2.72),parent=e,bevel=.02);box(sl,(4.3,2.3,1.0),(0,.9,3.28),parent=e,bevel=.05,taper=(.82,.66));box(cs,(3.6,1.6,.1),(0,.9,3.8),parent=e,bevel=.02)
    box(cr,(1.4,2.5,2.3),(0,.85,1.95),parent=e,bevel=.02);lathe(sl,[(.95,3.1),(.92,3.5),(.70,4.1),(.35,4.45),(.0,4.5)],(0,.85,0),parent=e,seg=28);cyl(G,.10,.06,.5,(0,.85,4.7),parent=e,seg=14);ball(G,.12,(0,.85,5.0),parent=e,seg=14)
    for x in(-1.75,-1.2,1.2,1.75):
        for z in(1.35,2.15):box(gl,(.26,.05,.5),(x,-.205,z),parent=e,bevel=0);box(cs,(.36,.06,.06),(x,-.22,z+.29),parent=e,bevel=0)
        box(cs,(.34,.3,.5),(x*.95,-.12,3.2),parent=e,bevel=.02);box(gl,(.2,.05,.3),(x*.95,-.285,3.2),parent=e,bevel=0)
    # triumphal gate
    g=empty('arch',(0,-4.75,0),parent=e)
    for s in(-1,1):box(cr,(.85,1.1,2.5),(s*1.05,0,1.25),parent=g,bevel=.03);column(cs,(s*1.05,-.62,0),2.4,.13,g)
    box(cr,(3.0,1.15,.95),(0,0,2.95),parent=g,bevel=.03);box(cs,(3.2,1.35,.13),(0,0,3.45),parent=g,bevel=.02);box(cs,(3.1,1.25,.1),(0,0,2.5),parent=g,bevel=.02);box(mat('gated','#23408f',rough=.4,coat=.5),(1.25,.12,2.4),(0,.1,1.2),parent=g,bevel=.02);lathe(G,[(0,.02),(.28,.02),(.30,-.02)],(0,-.6,2.98),(pi/2,0,0),g,seg=28);star16(G,.34,(0,-.63,2.98),(0,0,0),g)
    flag('napoleon',(-1.0,-4.75,3.45),2.0,1.35,e,0);flag('napoleon',(1.0,-4.75,3.45),2.0,1.35,e,2);flag('napoleon',(0,.85,4.9),1.7,1.5,e,1)
    for i in(0,2,4,6,8):
        x,y=P[i];cannon(e,(x*.80,y*.80,1.36),math.atan2(y,x)+pi/2,.85)
    CUR[0]=old;return c
CASTLE=dict(suntzu=castle_suntzu,genghis=castle_genghis,alexander=castle_alexander,napoleon=castle_napoleon)
def smoke(loc,s=1,n=16,col='#c9c4bb',seed=1,rise=1.2,spread=.6,parent=None):
    rnd=random.Random(seed);m=mat('smoke'+col,col,rough=1,sss=0);
    for i in range(n):
        t=i/n;r=s*(.16+.42*t)*rnd.uniform(.8,1.2);bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=3,radius=r);o_=V(rnd.uniform(0,50),0,0)
        for v in bm.verts:v.co*=1+.35*fbm(v.co/r*1.3+o_,3)
        from_bm(bm,m,parent,(loc[0]+rnd.gauss(0,spread*(.3+t))*s,loc[1]+rnd.gauss(0,spread*(.3+t))*s,loc[2]+rise*s*t*1.8),smooth=180)
def formation(c,center,rz,nx,ny,dx=.62,dy=.75,seed=1,hfn=H,scale=1,jit=.07,alt=None):
    rnd=random.Random(seed);R_=Matrix.Rotation(rz,2)
    for j in range(ny):
        for i in range(nx):
            p=R_@Vector(((i-(nx-1)/2)*dx+rnd.uniform(-jit,jit),j*dy+rnd.uniform(-jit,jit)));x,y=center[0]+p.x,center[1]+p.y;inst((alt if alt and (i+j)%2 else c),(x,y,hfn(x,y)),rz+rnd.uniform(-.06,.06),scale*rnd.uniform(.97,1.03))
