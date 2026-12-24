from kit import *
GOLD=lambda:mat('gold','#e8b04a',metal=1,rough=.24,wear=.08,bscale=9)
BRONZE=lambda:mat('bronze','#a9702e',metal=1,rough=.32,wear=.1,bscale=9)
STEEL=lambda:mat('steel','#9aa1a8',metal=1,rough=.3,wear=.1,bscale=9)
DARK=lambda:mat('dark','#23262b',metal=.8,rough=.38)
def enamel(n,c,r=.3):return mat(n,c,metal=.25,rough=r,coat=.8,wear=.08,bscale=7)
def head(parent,z,shell,rimm,face,w=.36,h=.33,d=.32,ears=None):
    H=empty('head',(0,0,z),parent=parent)
    ball(shell,1,(0,.02,0),(w*1.12,d,h*1.12),H,seg=56)
    lathe(shell,[(0,-h*1.13),(w*.6,-h*1.09),(w*.7,-h*.98)],(0,.02,0),parent=H)
    screen(face,w*.86,h*.8,H,(0,-d*.73,0),depth=.11);rim(rimm,w*.88,h*.82,.027,H,(0,-d*.70,0));rim(shell,w*.95,h*.89,.04,H,(0,-d*.60,0))
    for s in(-1,1):
        cyl(rimm,.085,.085,.07,(s*w*1.1,.02,0),(0,pi/2,0),H,bevel=.015);cyl(ears or shell,.055,.045,.05,(s*w*1.22,.02,0),(0,s*pi/2,0),H,bevel=.012)
    return H
def neck(parent,z,m):
    for i in range(3):torus(m,.085,.022,(0,0,z+i*.035),parent=parent,seg=28,ms=8)
def legs(parent,joint,thigh,shin,foot,trim,x=.17,top=.62,wide=1,toe=0):
    if RIDE[0]:
        for s in(-1,1):
            k=(s*.44,-.26,.50);f=(s*.47,-.10,.10);between(thigh,(s*.16,0,.64),k,.11,.10,parent);ball(joint,.095,k,parent=parent);between(shin,k,f,.10,.12,parent);ball(foot,.12,(f[0],f[1]-.07,f[2]-.05),(.9,1.5,.75),parent)
        return
    for s in(-1,1):
        ball(joint,.09,(s*x,0,top),parent=parent);between(thigh,(s*x,0,top),(s*x*wide,0,.38),.1,.095,parent);ball(joint,.08,(s*x*wide,-.01,.36),parent=parent)
        lathe(shin,[(.085,.36),(.12,.30),(.125,.2),(.1,.12)],(s*x*wide,0,0),parent=parent);torus(trim,.118,.014,(s*x*wide,0,.31),parent=parent,seg=30,ms=8)
        ft=empty('foot',(s*x*wide,-.05,0),(0,0,s*.14),parent)
        lathe(foot,[(0,.0),(.13,.0),(.14,.03),(.125,.1),(.07,.155),(0,.165)],(0,-.02,0),parent=ft,scale=(.92,1.45,1))
        lathe(trim,[(.135,0),(.147,.0),(.147,.035),(.135,.035)],(0,-.02,0),parent=ft,scale=(.93,1.46,1))
        if toe:tube(foot,[(0,-.18,.06),(0,-.26,.08),(0,-.29,.15)],.035,ft,taper=.4)
RIDE=[False]
FACE={
 'suntzu':dict(calm=dict(eye='closed',brow=None,mouth='smile'),smirk=dict(eye='half',brow=0,lid=.42,mouth='smirk',look=(.5,.1)),watch=dict(eye='open',brow=0,lid=.3,mouth='flat'),angry=dict(eye='narrow',brow=.7,lid=.3,mouth='flat'),sad=dict(eye='half',brow=-.6,lid=.25,mouth='pout',look=(0,.5)),happy=dict(eye='happy',brow=None,mouth='smile'),shock=dict(eye='wide',pupil='small',brow=-.3,mouth='open')),
 'genghis':dict(calm=dict(eye='narrow',pupil='slit',brow=.75,lid=.28,mouth='grin'),smirk=dict(eye='narrow',pupil='slit',brow=.5,lid=.35,mouth='smirk'),angry=dict(eye='narrow',pupil='slit',brow=1.1,lid=.36,mouth='shout'),sad=dict(eye='half',pupil='slit',brow=-.5,lid=.3,mouth='pout'),happy=dict(eye='happy',brow=.3,mouth='grin'),shock=dict(eye='wide',pupil='small',brow=-.4,mouth='open'),watch=dict(eye='narrow',pupil='slit',brow=.6,lid=.3,mouth='flat')),
 'alexander':dict(calm=dict(eye='wide',pupil='star',brow=-.12,mouth='grin',look=(0,-.25)),smirk=dict(eye='open',pupil='star',brow=.25,lid=.18,mouth='smirk'),angry=dict(eye='open',pupil='star',brow=.9,lid=.3,mouth='shout'),sad=dict(eye='open',brow=-.8,lid=.15,mouth='pout',look=(0,.4)),happy=dict(eye='happy',brow=-.1,mouth='grin'),shock=dict(eye='wide',pupil='small',brow=-.6,mouth='open'),watch=dict(eye='wide',pupil='star',brow=0,mouth='flat')),
 'napoleon':dict(calm=dict(eye='open',brow=.62,lid=.27,mouth='pout',look=(.15,0)),smirk=dict(eye='half',brow=.4,lid=.32,mouth='smirk',look=(-.4,0)),angry=dict(eye='narrow',brow=1.1,lid=.35,mouth='shout'),sad=dict(eye='open',brow=-.8,lid=.2,mouth='pout',look=(0,.5)),happy=dict(eye='happy',brow=.2,mouth='smile'),shock=dict(eye='wide',pupil='small',brow=-.5,mouth='open'),watch=dict(eye='open',brow=.5,lid=.25,mouth='flat'))}
FC={'suntzu':(150,255,205),'genghis':(255,176,64),'alexander':(255,226,120),'napoleon':(150,215,255)}
def face(k,ex):return face_mat(k+ex,face_tex(k+'_'+ex,FC[k],**FACE[k][ex]))
# ------------------------------------------------------------------ SUN TZU
def paper_crane(parent,loc,rot=(0,0,0),s=1):
    p=mat('paper','#f4efe2',rough=.7);g=mat('cranee','#7dffc8',emit=6);e=empty('crane',loc,rot,parent,s)
    bm=bmesh.new()
    def tri(*v):
        bm.faces.new([bm.verts.new(x) for x in v])
    for s_ in(-1,1):
        tri((0,-.1,0),(0,.1,0),(s_*.24,.03,.13));tri((0,-.1,0),(s_*.24,.03,.13),(s_*.2,-.05,.1))
        tri((0,-.12,-.05),(0,.12,-.05),(s_*.05,0,.03));tri((0,-.12,-.05),(s_*.05,0,.03),(0,-.13,.02));tri((0,.12,-.05),(s_*.05,0,.03),(0,.12,.02))
        tri((0,-.08,-.03),(s_*.018,-.1,0),(0,-.24,.15));tri((0,.08,-.03),(s_*.018,.1,0),(0,.26,.12));tri((0,-.24,.15),(s_*.014,-.225,.135),(0,-.31,.1))
    o=from_bm(bm,p,e,smooth=0);m=o.modifiers.new('s','SOLIDIFY');m.thickness=.006
    ball(g,.012,(.012,-.255,.135),parent=e,seg=12);ball(g,.012,(-.012,-.255,.135),parent=e,seg=12);return e
def suntzu(ex='calm',loc=(0,0,0),rz=0,crane=True,pose='scroll',scale=1):
    R=empty('suntzu',loc,(0,0,rz),scale=scale);jade=enamel('jade','#1f7a5a');deep=enamel('jadedeep','#0f4337');cream=mat('cream','#ece3cd',metal=.05,rough=.42,coat=.5);G=BRONZE();D=DARK();red=mat('silkred','#8d1f1c',rough=.55,sheen=.5)
    legs(R,D,D,deep,D,G,x=.13,top=.5)
    # layered robe
    lathe(cream,[(.40,.10),(.415,.12),(.33,.5),(.25,.86)],parent=R,wave=(.018,14))
    lathe(jade,[(.455,.17),(.47,.19),(.37,.55),(.265,.9),(.25,.95)],parent=R,arc=(-pi/2+.24,3*pi/2-.24),seg=72,wave=(.012,14))
    for s in(-1,1):
        tube(G,[(s*.112,-.455,.18),(s*.09,-.37,.54),(s*.066,-.265,.9)],.017,R)
    lathe(G,[(.462,.165),(.482,.17),(.482,.2),(.462,.205)],parent=R,arc=(-pi/2+.24,3*pi/2-.24),seg=72)
    lathe(jade,[(.255,.88),(.29,1.0),(.325,1.16),(.31,1.3),(.2,1.4),(.09,1.43)],parent=R)
    lathe(red,[(.262,.86),(.285,.88),(.29,.95),(.27,.97)],parent=R);box(G,(.12,.04,.1),(0,-.285,.915),parent=R,bevel=.015);ball(jade,.03,(0,-.31,.915),parent=R,seg=20)
    tube(red,[(0,-.3,.88),(.015,-.35,.7),(-.01,-.41,.45)],.017,R);
    # crossed collar
    tube(cream,[(-.17,-.17,1.40),(-.05,-.31,1.2),(.10,-.30,.98)],.032,R);tube(cream,[(.17,-.17,1.40),(.05,-.30,1.22),(.0,-.32,1.12)],.032,R)
    tube(G,[(-.21,-.17,1.385),(-.085,-.325,1.18),(.07,-.305,.965)],.013,R)
    # lamellar shoulders
    for s in(-1,1):
        P=empty('pauld',(s*.30,0,1.31),(0,s*.5,0),R)
        for j in range(3):
            lathe(deep if j%2 else jade,[(.15-.0*j,-.075-.075*j),(.165+.012*j,-.07-.075*j),(.13+.012*j,.03-.075*j),(.05,.07-.075*j)],parent=P,scale=(1,1.12,1));torus(G,.165+.012*j,.009,(0,0,-.072-.075*j),parent=P,scale=(1,1.12,1),seg=40,ms=8)
    neck(R,1.42,D)
    # arms with wide sleeves
    def sleeve(sh,el,ha):
        d=Vector(ha)-Vector(el);q=d.to_track_quat('Z','Y').to_euler();L_=d.length
        lathe(jade,[(.07,-.02),(.10,.05),(.165,L_*.86),(.175,L_*.9),(.15,L_*.88),(.07,.3*L_)],el,q,R,scale=(1,1.15,1));torus(cream,.17,.017,Vector(el)+d*.89,q,R,scale=(1,1.15,1),seg=40,ms=10)
        between(jade,sh,el,.10,.095,R);ball(jade,.1,el,parent=R)
    if pose=='scroll':
        sleeve((-.33,0,1.22),(-.45,-.08,.98),(-.27,-.40,1.02));h=arm(R,(-.33,0,1.22),(-.45,-.08,.98),(-.25,-.44,1.03),jade,D,D,cream)
        sc=empty('scroll',(-.23,-.50,1.08),(.15,.25,.35),R);bam=mat('bamboo','#c89c55',rough=.5,vary=.25,bscale=30)
        for i in range(17):cyl(bam,.014,.014,.40,(math.cos(i*.75)*(.018+i*.0032),math.sin(i*.75)*(.018+i*.0032),0),parent=sc,seg=10,bevel=.003)
        for z in(-.12,.12):torus(red,.075,.012,(0,0,z),parent=sc,seg=28,ms=8)
        sleeve((.33,0,1.22),(.47,.06,.98),(.34,.30,.85));arm(R,(.33,0,1.22),(.47,.06,.98),(.33,.33,.84),jade,D,D,cream)
    else:
        for s in(-1,1):
            e=(s*.46,-.08,1.0);h=(s*.10,-.42,1.06) if pose=='sleeves' else (s*.62,-.36,1.32);sleeve((s*.33,0,1.22),e,h);arm(R,(s*.33,0,1.22),e,Vector(h)+(Vector(h)-Vector(e))*.12,jade,D,D,cream)
    H=head(R,1.80,jade,G,face('suntzu',ex),ears=cream)
    # topknot + guan crown + pin
    hair=mat('hair','#17181b',rough=.35,coat=.4);lathe(hair,[(.375,.08),(.385,.14),(.33,.27),(.2,.36),(.08,.39)],(0,.035,0),parent=H,scale=(1.02,.92,1))
    torus(G,.375,.018,(0,.035,.10),parent=H,scale=(1.03,.92,1));ball(hair,.105,(0,.05,.49),(1,1,1.15),H);lathe(G,[(.10,.36),(.125,.38),(.115,.46),(.135,.56),(.10,.60),(.085,.5)],(0,.05,0),parent=H,wave=(.05,8));cyl(jade,.013,.013,.42,(0,.05,.47),(0,pi/2,0),H,seg=12,bevel=.004)
    for s in(-1,1):ball(G,.027,(s*.215,.05,.47),parent=H,seg=16)
    ball(mat('jadegem','#39c48e',rough=.08,coat=1,emit=.25),.04,(0,-.30,.145),(1,.5,1.2),H,seg=20)
    # beard + moustache
    wh=mat('beard','#f3f0e8',rough=.45,coat=.3,sheen=.3)
    rnd=random.Random(4)
    for i in range(13):
        s=(i-6)/6;L_=.50-.26*abs(s)**1.3;x=s*.13;tube(wh,[(x,-.265+.04*abs(s),-.27),(x*1.25,-.36+.03*abs(s),-.36),(x*.95,-.37,-.33-L_*.5),(x*.4+rnd.uniform(-.015,.015),-.345,-.30-L_)],.03,H,taper=[1,1.15,.9,.12])
    for s in(-1,1):tube(wh,[(s*.035,-.345,-.165),(s*.13,-.36,-.16),(s*.23,-.33,-.24),(s*.255,-.31,-.42),(s*.235,-.32,-.56)],.02,H,taper=[1,1.1,.9,.6,.15])
    if crane:paper_crane(R,(.36,-.05,1.53),(0,0,.5),1.15)
    return R
# ------------------------------------------------------------------ GENGHIS
def genghis(ex='calm',loc=(0,0,0),rz=0,pose='banner',scale=1):
    R=empty('genghis',loc,(0,0,rz),scale=scale);blue=enamel('sky','#2f7fc4');navy=enamel('skydeep','#173f73');lea=mat('leather','#6b3c1d',rough=.55,bump=.3,bscale=40,vary=.3);furm=mat('fur','#7a5130',rough=.85,sheen=.8);furl=mat('furl','#d9c7a4',rough=.85,sheen=.8);St=STEEL();G=GOLD();D=DARK()
    legs(R,D,lea,lea,lea,G,x=.2,top=.6,wide=1.25,toe=1)
    # deel skirt (split) and barrel body
    lathe(blue,[(.43,.40),(.445,.42),(.41,.6),(.385,.74)],parent=R,wave=(.02,10));lathe(G,[(.435,.395),(.455,.4),(.455,.43),(.435,.435)],parent=R,wave=(.02,10))
    lathe(blue,[(.36,.70),(.41,.80),(.45,.98),(.44,1.16),(.36,1.32),(.2,1.41),(.1,1.43)],parent=R)
    # lamellar chest
    for j in range(4):
        z=.86+j*.095;rr=[.452,.468,.468,.448][j]
        for i in range(-4,5):
            a=-pi/2+i*.165;plate(St if (i+j)%2 else navy,[(-.034,-.055),(.034,-.055),(.034,.03),(0,.055),(-.034,.03)],.02,(rr*math.cos(a),rr*math.sin(a),z),(0,0,a+pi/2),R,bevel=.006)
    lathe(lea,[(.402,.70),(.43,.70),(.435,.80),(.41,.81)],parent=R);cyl(G,.085,.085,.05,(0,-.43,.755),(pi/2,0,0),R,bevel=.012);ball(mat('amber','#ff9d2e',rough=.1,coat=1,emit=.5),.045,(0,-.455,.755),(1,.5,1),R,seg=20)
    tube(G,[(.24,-.30,1.33),(.0,-.445,1.2),(-.30,-.35,1.05)],.02,R)
    fur(furm,.27,.085,(0,.0,1.37),R,n=420,scale=(1.12,1,1),length=.10,seed=3)
    for s in(-1,1):
        P=empty('p',(s*.42,0,1.24),(0,s*.55,0),R)
        for j in range(3):lathe(navy if j%2 else blue,[(.16+.01*j,-.06-.08*j),(.175+.012*j,-.055-.08*j),(.135+.01*j,.05-.08*j),(.04,.09-.08*j)],parent=P);torus(G,.175+.012*j,.009,(0,0,-.058-.08*j),parent=P,seg=36,ms=8)
    neck(R,1.45,D)
    cloth(mat('capeb','#173f73',rough=.75,sheen=.6),.62,1.05,1.12,R,(0,.30,1.36),folds=4,sweep=.28,trim=mat('capet','#c9973c',metal=.8,rough=.4),seed=2)
    # arms
    def A(s,e,h,**k):
        hh=arm(R,(s*.44,0,1.17),e,h,blue,D,lea,D,r=.088,cuff=furm,**k);return hh
    if pose=='banner':
        A(-1,(-.66,-.06,.96),(-.70,-.34,1.12));A(1,(.68,.02,.92),(.46,-.26,.80))
        B=empty('sulde',(-.72,-.40,0),(0,-.03,0),R);cyl(mat('wood','#5b3820',rough=.6,vary=.3),.022,.022,2.5,(0,0,1.25),parent=B,seg=16,bevel=.004)
        cyl(G,.15,.17,.05,(0,0,2.42),parent=B);lathe(G,[(.03,2.44),(.055,2.5),(.02,2.56),(.045,2.62),(0,2.86)],parent=B)
        hr=mat('horsehair','#121214',rough=.5,sheen=.4);rnd=random.Random(5)
        for i in range(46):
            a=2*pi*i/46;r=.15+rnd.uniform(-.01,.01);L_=rnd.uniform(.5,.68);tube(hr,[(r*math.cos(a),r*math.sin(a),2.41),(r*1.12*math.cos(a),r*1.12*math.sin(a),2.25),(r*.95*math.cos(a+.2),r*.95*math.sin(a+.2),2.41-L_)],.015,B,taper=[1,1.1,.15])
    elif pose=='bow':
        A(-1,(-.70,-.20,1.12),(-.86,-.50,1.24));A(1,(.62,-.02,.95),(.30,-.44,1.18));bow(R,(-.88,-.56,1.24),(0,0,.4))
    elif pose=='fists':
        A(-1,(-.70,0,.98),(-.50,-.28,.80));A(1,(.70,0,.98),(.50,-.28,.80))
    elif pose=='point':
        A(-1,(-.70,-.18,1.16),(-.78,-.62,1.34),curl=.2);A(1,(.70,0,.98),(.50,-.28,.80))
    # quiver
    q=empty('quiver',(.24,.40,1.12),(-.12,-.42,0),R);cyl(lea,.085,.10,.55,parent=q);torus(G,.10,.012,(0,0,.27),parent=q,seg=28,ms=8)
    for i in range(6):
        x,y=.05*math.cos(i),.05*math.sin(i);cyl(mat('wood2','#a97f4b',rough=.6),.008,.008,.4,(x,y,.34),parent=q,seg=8,bevel=0);box(mat('fletch','#e9e4d6',rough=.8),(.045,.006,.11),(x,y,.5),(0,0,i),q,bevel=0)
    H=head(R,1.82,blue,G,face('genghis',ex),w=.375,ears=G)
    HT=empty('hat',parent=H)
    # fur-brimmed helmet
    lathe(St,[(.40,.17),(.40,.22),(.36,.34),(.25,.46),(.12,.55),(.05,.62)],(0,.03,0),parent=HT,scale=(1,.93,1));
    for i in range(8):
        a=pi/8+i*pi/4;tube(G,[(.405*math.cos(a),.03+.377*math.sin(a),.2),(.365*math.cos(a),.03+.34*math.sin(a),.345),(.255*math.cos(a),.03+.237*math.sin(a),.465),(.06*math.cos(a),.03+.056*math.sin(a),.61)],.013,HT)
    lathe(G,[(.06,.58),(.075,.61),(.03,.66),(.045,.71),(.012,.80),(0,.90)],(0,.03,0),parent=HT)
    rh=mat('plumeR','#b3261e',rough=.6,sheen=.5)
    for i in range(14):
        a=2*pi*i/14;tube(rh,[(.03*math.cos(a),.03+.03*math.sin(a),.72),(.10*math.cos(a),.03+.10*math.sin(a),.77),(.15*math.cos(a),.05+.15*math.sin(a),.62)],.016,HT,taper=[1,1.1,.2])
    fur(furm,.375,.075,(0,.035,.185),HT,n=520,scale=(1.03,.96,1),length=.10,seed=8)
    for s in(-1,1):
        fl=empty('flap',(s*.425,.06,-.06),(0,s*.12,0),H);ball(lea,.12,(0,0,0),(.42,.85,1.75),fl);fur(furm,.10,.045,(-s*.0,0,-.02),fl,n=170,scale=(.95,1.7,1),length=.06,seed=11,rot=(0,pi/2,0),thick=.016)
    # moustache + goatee
    bk=mat('hairk','#1a1512',rough=.4,coat=.3)
    for s in(-1,1):tube(bk,[(s*.02,-.345,-.115),(s*.12,-.36,-.105),(s*.21,-.335,-.19),(s*.235,-.32,-.36)],.026,H,taper=[1.1,1.15,.8,.12]);tube(bk,[(s*.36,.05,-.2),(s*.42,-.02,-.4),(s*.40,-.06,-.62)],.045,H,taper=[1,1,.7]);torus(G,.04,.014,(s*.402,-.055,-.60),parent=H,seg=20,ms=8)
    for i in range(5):s=(i-2)/2;tube(bk,[(s*.05,-.265,-.29),(s*.05,-.325,-.37),(s*.015,-.31,-.50+.05*abs(s))],.022,H,taper=[1,1,.15])
    return R
def bow(parent,loc,rot=(0,0,0),s=1):
    e=empty('bow',loc,rot,parent,s);w=mat('bowwood','#7a3f1c',rough=.4,coat=.5);G=GOLD()
    for k in(-1,1):tube(w,[(0,0,0),(0,-.10,k*.16),(0,-.13,k*.34),(0,.02,k*.52),(0,-.08,k*.64)],.022,e,taper=[1.2,1.15,1,.8,.5])
    tube(mat('string','#efe6cf',rough=.8),[(0,-.075,.63),(0,.02,.5),(0,.02,-.5),(0,-.075,-.63)],.005,e,smooth=False);cyl(G,.03,.03,.14,parent=e,seg=16);return e
# ------------------------------------------------------------------ ALEXANDER
def star16(m,r,loc,rot,parent,th=.02,k=.42):
    pts=[(math.sin(i*pi/16)*(r if i%2==0 else r*k),math.cos(i*pi/16)*(r if i%2==0 else r*k)) for i in range(32)];plate(m,pts,th,loc,rot,parent,bevel=.004);cyl(m,r*.33,r*.33,th*1.8,loc,(rot[0]+pi/2,rot[1],rot[2]),parent,bevel=.006)
def sarissa(parent,loc,rot=(0,0,0),L_=3.2):
    e=empty('sar',loc,rot,parent);cyl(mat('ash','#9b6b38',rough=.5,vary=.25),.02,.02,L_,(0,0,L_/2),parent=e,seg=14,bevel=.003);cyl(GOLD(),.032,.03,.1,(0,0,L_),parent=e,seg=16);plate(STEEL(),[(0,.34),(.055,.12),(.028,0),(-.028,0),(-.055,.12)],.025,(0,0,L_+.03),parent=e,bevel=.01);return e
def alexander(ex='calm',loc=(0,0,0),rz=0,pose='sword',scale=1):
    R=empty('alexander',loc,(0,0,rz),scale=scale);pur=enamel('purple','#5a2a92');G=GOLD();Br=mat('cuir','#d79a3a',metal=1,rough=.28,wear=.1,bscale=6);wh=mat('white','#f2ede2',rough=.45,coat=.5);D=DARK();skin=enamel('purl','#7b46b8')
    legs(R,D,pur,Br,Br,G,x=.16,top=.68)
    # pteruges
    for row,(r,z,L_,n,mm) in enumerate([(.29,.80,.27,18,wh),(.31,.84,.19,16,pur)]):
        for i in range(n):
            a=2*pi*(i+.5*row)/n;e=empty('pt',(r*math.cos(a),r*.88*math.sin(a),z),(0,0,a+pi/2),R);e2=empty('pt2',rot=(-.22,0,0),parent=e)
            box(mm,(.085,.022,L_),(0,0,-L_/2),parent=e2,bevel=.008);box(G,(.085,.03,.035),(0,0,-L_+.01),parent=e2,bevel=.008)
    # muscle cuirass
    lathe(Br,[(.30,.79),(.285,.86),(.285,.96),(.335,1.12),(.35,1.24),(.31,1.36),(.19,1.44),(.09,1.46)],parent=R,scale=(1,.86,1))
    for s in(-1,1):
        ball(Br,.15,(s*.135,-.205,1.20),(1.12,.42,.72),R)
        for j in range(3):ball(Br,.066,(s*.066,-.232-.004*j,1.05-.085*j),(1,.32,.62),R,seg=24)
    star16(G,.095,(0,-.325,1.24),(.12,0,0),R)
    lathe(pur,[(.285,.80),(.312,.80),(.316,.875),(.292,.88)],parent=R,scale=(1,.88,1));cyl(G,.06,.06,.04,(0,-.275,.84),(pi/2,0,0),R)
    for s in(-1,1):
        P=empty('p',(s*.36,0,1.31),(0,s*.6,0),R);lathe(Br,[(.15,-.07),(.165,-.06),(.13,.05),(.04,.095)],parent=P);torus(G,.163,.013,(0,0,-.062),parent=P,seg=36,ms=8)
        for i in range(7):
            a=-pi/2+s*(i-1.0)*.5;box(wh,(.06,.018,.13),(.15*math.cos(a),.15*math.sin(a),-.125),(0,0,a+pi/2),P,bevel=.006);box(G,(.06,.022,.022),(.15*math.cos(a),.15*math.sin(a),-.182),(0,0,a+pi/2),P,bevel=.005)
        cyl(G,.055,.055,.04,(s*.215,-.225,1.375),(pi/2+.3,0,0),R)
    cloth(mat('capeP','#4b1d86',rough=.7,sheen=.8),.66,1.35,1.30,R,(0,.23,1.41),folds=5,sweep=.42,trim=mat('capet','#c9973c',metal=.8,rough=.4),seed=1)
    tube(mat('capeP','#4b1d86'),[(-.23,-.2,1.385),(-.32,.0,1.45),(-.3,.22,1.42)],.05,R);tube(mat('capeP','#4b1d86'),[(.23,-.2,1.385),(.32,.0,1.45),(.3,.22,1.42)],.05,R)
    neck(R,1.45,D)
    A=lambda s,e,h,**k:arm(R,(s*.37,0,1.27),e,h,skin,D,Br,D,r=.078,**k)
    if pose=='sword':
        h=A(-1,(-.60,-.10,1.36),(-.62,-.20,1.74));S_=empty('sw',(-.625,-.225,1.78),(-.12,-.2,0),R);xiphos(S_)
        A(1,(.60,0,1.05),(.40,-.20,.90))
    elif pose=='spear':
        A(-1,(-.56,-.10,1.05),(-.62,-.36,1.20));sarissa(R,(-.63,-.42,0),(0,-.02,0),2.7);A(1,(.60,0,1.05),(.40,-.20,.90))
    elif pose=='point':
        A(-1,(-.60,-.16,1.32),(-.64,-.58,1.50),curl=.15);A(1,(.60,0,1.05),(.40,-.20,.90))
    H=head(R,1.83,skin,G,face('alexander',ex),w=.355,ears=G)
    # golden curls
    cur=mat('curls','#e2a93b',metal=.55,rough=.35,wear=.1);rnd=random.Random(9)
    for i in range(26):
        a=-pi/2+ (i/25-.5)*2*pi*.86
        if abs(((a+pi/2+pi)%(2*pi))-pi)<.62:continue
        for z in(-.2,-.06):
            r=.41;torus(cur,.05,.03,(r*math.cos(a),.03+r*.86*math.sin(a),z-rnd.uniform(0,.05)),(rnd.uniform(.9,1.6),rnd.uniform(-.5,.5),a+pi/2),H,seg=18,ms=8)
    for x in(-.25,-.15,-.05,.06,.16,.25):torus(cur,.043,.027,(x,-.315+.35*x*x,.225),(1.35,rnd.uniform(-.5,.5),0),H,seg=18,ms=8)
    HT=empty('hat',parent=H)
    # Attic helmet + crest + two white plumes
    lathe(Br,[(.405,.20),(.42,.21),(.405,.25),(.37,.36),(.25,.47),(.10,.52),(0,.525)],(0,.04,0),parent=HT,scale=(1,.95,1));torus(G,.41,.02,(0,.04,.215),parent=HT,scale=(1,.95,1))
    plate(G,[(-.30,0),(0,.17),(.30,0),(0,.03)],.03,(0,-.345,.235),(-.28,0,0),HT,curve=.75,bevel=.006);star16(G,.05,(0,-.375,.315),(-.28,0,0),HT,th=.016)
    pts=[];n=16
    for i in range(n+1):
        a=math.radians(28)+(math.radians(205)-math.radians(28))*i/n;pts.append((a,.46))
    crest=mat('crest','#7a1fb0',rough=.6,sheen=.7);ridge=[(0,.05-.40*math.cos(a),.13+.40*math.sin(a)) for a,_ in pts];tube(G,ridge,.028,HT)
    for i in range(60):
        a=math.radians(30)+math.radians(172)*i/59
        for x in(-.05,-.017,.017,.05):
            r0,r1=.40,.60+.02*math.sin(i*2.1);tube(crest,[(x*.6,.05-r0*math.cos(a),.13+r0*math.sin(a)),(x*1.3,.05-r1*math.cos(a+.10),.13+r1*math.sin(a+.10))],.015,HT,taper=[1,.5],res=2)
    pl=mat('plumeW','#fbf8f0',rough=.6,sheen=.8)
    for s in(-1,1):
        cyl(G,.03,.02,.1,(s*.39,.03,.27),(0,s*.3,0),HT,seg=16)
        for i in range(16):
            t=i/15;tube(pl,[(s*.40,.03,.30),(s*(.44+.05*t),.03+.05*math.sin(i),.42+.12*t),(s*(.50+.12*t),.05+.09*math.sin(i*1.7),.50+.18*t-.12*(i%3)/2)],.018,HT,taper=[1,1.2,.25],res=3)
    return R
def xiphos(p):
    G=GOLD();cyl(mat('grip','#3a2416',rough=.5),.026,.026,.15,(0,0,0),parent=p,seg=16);ball(G,.042,(0,0,-.095),parent=p,seg=20);box(G,(.21,.05,.035),(0,0,.09),parent=p,bevel=.012)
    plate(STEEL(),[(-.038,0),(.038,0),(.032,.22),(.052,.42),(0,.72),(-.052,.42),(-.032,.22)],.022,(0,0,.105),parent=p,bevel=.009)
# ------------------------------------------------------------------ NAPOLEON
def cannon(parent=None,loc=(0,0,0),rz=0,scale=1,elev=.12,body='#c98e3a'):
    e=empty('cannon',loc,(0,0,rz),parent,scale);Br=mat('cbr'+body,body,metal=1,rough=.27,wear=.1);w=mat('carr','#33506b',rough=.5,coat=.3,vary=.2);ir=mat('iron','#2a2c30',metal=1,rough=.42)
    b=empty('barrel',(0,0,.44),(pi/2-elev,0,0),e)
    lathe(Br,[(0,-.38),(.035,-.37),(.045,-.33),(.03,-.30),(.115,-.28),(.13,-.24),(.115,-.2),(.108,.05),(.12,.06),(.12,.1),(.10,.12),(.082,.62),(.10,.66),(.115,.70),(.10,.735),(.06,.735),(.055,.4),(0,.39)],parent=b,seg=40)
    cyl(Br,.035,.035,.34,(0,0,.02),(0,pi/2,0),b,seg=18)
    for s in(-1,1):
        box(w,(.05,.95,.13),(s*.13,.26,.31),(-.30,0,0),e,bevel=.015)
        W=empty('wh',(s*.27,0,.33),(0,pi/2,0),e);torus(w,.30,.035,parent=W,seg=44,ms=10);torus(ir,.33,.013,parent=W,seg=44,ms=8,scale=(1,1,2.2));cyl(ir,.07,.06,.12,parent=W)
        for i in range(10):
            a=2*pi*i/10;between(w,(.05*math.cos(a),.05*math.sin(a),0),(.29*math.cos(a),.29*math.sin(a),0),.018,.015,W,seg=10,bevel=0)
    cyl(ir,.025,.025,.56,(0,0,.33),(0,pi/2,0),e,seg=14);return e
def napoleon(ex='calm',loc=(0,0,0),rz=0,pose='waistcoat',scale=1):
    R=empty('napoleon',loc,(0,0,rz),scale=scale);navy=enamel('navy','#1b2d5e');wh=mat('white','#f2ede2',rough=.45,coat=.5);red=enamel('red','#b3202a');G=GOLD();D=DARK();bk=mat('boot','#141416',rough=.22,coat=1)
    legs(R,D,wh,bk,bk,bk,x=.155,top=.64)
    lathe(wh,[(.27,.60),(.33,.70),(.355,.84),(.345,1.0),(.33,1.16),(.28,1.32),(.17,1.42),(.08,1.45)],parent=R,scale=(1,.93,1))
    # open coat: shell with front gap
    lathe(navy,[(.335,.66),(.372,.72),(.385,.86),(.375,1.0),(.362,1.16),(.318,1.32),(.2,1.43)],parent=R,arc=(-pi/2+.50,3*pi/2-.50),seg=64,scale=(1,.95,1)).modifiers.new('s','SOLIDIFY').thickness=.02
    for s in(-1,1):
        tube(G,[(s*.185,-.315,.68),(s*.20,-.335,.88),(s*.185,-.32,1.12),(s*.15,-.27,1.34)],.013,R)
        pl=empty('lapel',(s*.235,-.275,1.17),(.06,0,s*.62),R);plate(red,[(-.055,-.20),(.045,-.20),(.075,.12),(.02,.17),(-.05,.13)],.025,parent=pl,bevel=.008)
        for j in range(4):ball(G,.02,(0,-.018,-.15+.085*j),(1,.6,1),pl,seg=16)
        # tails
        T=empty('tail',(s*.18,.24,.76),(.24,0,s*.18),R);plate(navy,[(-.15,0),(.15,0),(.12,-.50),(.0,-.56),(-.10,-.50)],.03,parent=T,bevel=.01);plate(red,[(-.02,-.30),(.11,-.30),(.10,-.49),(.0,-.54)],.036,parent=T,bevel=.006)
    lathe(red,[(.347,.70),(.366,.70),(.372,.80),(.352,.81)],parent=R,scale=(1,.945,1),arc=(-pi/2-.5,-pi/2+.5),seg=20).modifiers.new('s','SOLIDIFY').thickness=.015
    for j in range(5):ball(G,.021,(0,-.335-.012*math.sin(j*.8),.86+.09*j),(1,.6,1),R,seg=16)
    # sash + medal
    star16(G,.07,(.15,-.335,1.02),(0,0,.3),R);tube(mat('sash','#b3202a',rough=.5,sheen=.4),[(.15,-.30,1.16),(.15,-.335,1.07)],.018,R)
    # high collar + cravat + epaulettes
    lathe(navy,[(.16,1.40),(.20,1.41),(.21,1.50),(.18,1.50)],parent=R);lathe(red,[(.205,1.485),(.218,1.49),(.215,1.51),(.2,1.51)],parent=R);lathe(wh,[(.10,1.40),(.155,1.42),(.15,1.5),(.1,1.52)],parent=R)
    for s in(-1,1):
        E=empty('ep',(s*.35,0,1.36),(0,s*.30,0),R);lathe(G,[(.0,.035),(.11,.03),(.125,.0),(.115,-.02),(0,-.02)],parent=E,scale=(1.15,1,1));torus(G,.12,.02,(0,0,0),parent=E,scale=(1.15,1,1),seg=36,ms=10)
        for i in range(22):
            a=2*pi*i/22;between(G,(.135*math.cos(a),.118*math.sin(a),-.01),(.142*math.cos(a),.124*math.sin(a),-.12),.011,.013,E,seg=8,bevel=0)
    neck(R,1.45,D)
    A=lambda s,e,h,**k:arm(R,(s*.37,0,1.27),e,h,navy,D,navy,wh,r=.084,cuff=red,**k)
    if pose=='waistcoat':
        arm(R,(-.37,0,1.27),(-.58,-.10,1.03),(-.11,-.335,1.10),navy,D,navy,wh,r=.084,cuff=red);ball(wh,.11,(-.035,-.325,1.09),(1.0,.42,1.25),R);tube(G,[(-.055,-.375,1.22),(-.075,-.385,1.09),(-.06,-.37,.97)],.008,R)
        A(1,(.56,.05,1.02),(.42,.30,.88))
    elif pose=='point':
        A(-1,(-.60,-.16,1.30),(-.66,-.60,1.46),curl=.15);A(1,(.56,.05,1.02),(.42,.30,.88))
    elif pose=='cross':
        for s in(-1,1):A(s,(s*.55,-.14,1.03),(-s*.08,-.42,1.10+s*.04))
    elif pose=='glass':
        A(-1,(-.60,-.22,1.36),(-.34,-.48,1.72));A(1,(.56,.05,1.02),(.42,.30,.88));g=empty('spy',(-.17,-.46,1.86),(pi/2+.05,0,.0),R)
        for i,(r,z) in enumerate([(.05,.0),(.06,.2),(.072,.4)]):cyl(G if i%2 else mat('lea2','#4a2917',rough=.5),r*.92,r,.24,(0,0,z+.05),parent=g,seg=24)
    H=head(R,1.83,navy,G,face('napoleon',ex),w=.36,ears=red)
    # bicorne worn side to side
    felt=mat('felt','#15161c',rough=.75,sheen=.5);
    out=[(-.60,.0),(-.50,.05),(-.36,.20),(-.18,.33),(0,.38),(.18,.33),(.36,.20),(.50,.05),(.60,.0),(.40,-.055),(.2,-.08),(0,-.085),(-.2,-.08),(-.40,-.055)]
    F=empty('hat',(0,.0,.30),(-.10,0,0),H)
    ball(felt,1,(0,.03,.03),(.35,.30,.24),F)
    for y,rx,k in((-.17,-.16,1),(.22,.16,.96)):
        o=plate(felt,[(x*k,z*(1.0 if y<0 else 1.12)) for x,z in out],.045,(0,y,.0),(rx,0,0),F,bevel=.018,curve=.42 if y<0 else -.42);
    tube(G,[(x*1.0,-.205+.42*x*x-.16*0+(-z*.16)*-0.0-.02+z*.16,z*1.0) for x,z in out[:9]],.016,F)
    cx=empty('cock',(.17,-.245,.13),(-.16,0,.14),F)
    for r,c,y in((.082,'#b3202a',0),(.058,'#f2ede2',-.012),(.034,'#23408f',-.024)):cyl(mat('ck'+c,c,rough=.5,coat=.4),r,r,.022,(0,y,0),(pi/2,0,0),cx,bevel=.005)
    tube(G,[(.17,-.262,.10),(.15,-.245,.02),(.14,-.235,-.05)],.014,F)
    # forelock
    hr=mat('hairn','#2a1b12',rough=.4,coat=.4)
    for i,x in enumerate((-.12,-.06,0,.07)):tube(hr,[(x,-.25,.245),(x+.02,-.345,.21),(x+.05,-.35,.13+.02*(i%2))],.028,H,taper=[1,1,.15])
    for s in(-1,1):
        for z in(.02,-.05,-.12):ball(hr,.05,(s*.39,.03-.03*z,z+.06),(.5,.9,1),H,seg=16)
    return R
KINGS=dict(suntzu=suntzu,genghis=genghis,alexander=alexander,napoleon=napoleon)
