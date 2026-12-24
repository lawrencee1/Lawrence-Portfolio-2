from prev import *
import os
HERE=os.path.dirname(os.path.abspath(__file__))
M=lambda n:np.load(f'{HERE}/mesh/{n}.npz')
YAW=-14.0;HEADLOC=np.array([-3.38,21.6,0.0])
def h2w(p):
    a=math.radians(YAW);c,s=math.cos(a),math.sin(a);p=np.asarray(p,float)
    return np.array([c*p[0]-s*p[1],s*p[0]+c*p[1],p[2]])+HEADLOC
HANDLOC=(-1.25,16.6,-5.22);HANDYAW=-4.0
HOOK=h2w((3.47,0,-2.80))
class T:
    """tiny node-graph helper"""
    def __init__(s,mat):
        s.t=mat.node_tree;s.n=s.t.nodes;s.l=s.t.links
    def __call__(s,kind,_out=0,_props=None,**inp):
        n=s.n.new('ShaderNode'+kind)
        for k,v in (_props or {}).items():setattr(n,k,v)
        for k,v in inp.items():
            i=n.inputs[int(k[1:])] if k[0]=='_' and k[1:].isdigit() else n.inputs[k.replace('_',' ')]
            s.put(i,v)
        return n.outputs[_out]
    def put(s,i,v):
        if hasattr(v,'node'):s.l.new(v,i)
        elif isinstance(v,(tuple,list)) and i.type=='RGBA' and len(v)==3:i.default_value=(*v,1)
        else:i.default_value=v
    def m(s,op,a,b=0.0,c=0.0,clamp=False):
        n=s.n.new('ShaderNodeMath');n.operation=op;n.use_clamp=clamp
        for i,v in enumerate((a,b,c)):s.put(n.inputs[i],v)
        return n.outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        n=s.n.new('ShaderNodeMix');n.data_type='RGBA';n.blend_type=mode;n.clamp_factor=True
        I=[i for i in n.inputs if i.enabled];s.put(I[0],f);s.put(I[1],a);s.put(I[2],b)
        return [o for o in n.outputs if o.enabled][0]
    def ramp(s,f,lo,hi,a=0.0,b=1.0):
        n=s.n.new('ShaderNodeMapRange');n.interpolation_type='SMOOTHSTEP';s.put(n.inputs[0],f)
        for i,v in zip((1,2,3,4),(lo,hi,a,b)):n.inputs[i].default_value=v
        return n.outputs[0]
    def noise(s,scale,detail=6,rough=.55,vec=None,dist=0.0,stretch=None):
        v=vec if vec is not None else s('TexCoord',3)
        if stretch:
            v=s('Mapping',0,None,Vector=v,Scale=stretch)
        n=s.n.new('ShaderNodeTexNoise');s.put(n.inputs['Vector'],v);n.inputs['Scale'].default_value=scale;n.inputs['Detail'].default_value=detail;n.inputs['Roughness'].default_value=rough;n.inputs['Distortion'].default_value=dist
        return n.outputs[0]
def mat(name):
    x=bpy.data.materials.new(name)
    if x.node_tree is None:x.use_nodes=True
    t=T(x);b=[n for n in t.n if n.type=='BSDF_PRINCIPLED'][0]
    return x,t,b
def bronze(name,patina=.72,tint=(1,1,1),wet=1.0,scale=1.0,warm=0.0):
    x,t,b=mat(name)
    at=t.n.new('ShaderNodeAttribute');at.attribute_name='mask'
    sp=t('SeparateColor',0,None,Color=at.outputs[0]);S=t.n[-1].outputs if False else [n for n in t.n if n.type=='SEPARATE_COLOR'][0].outputs
    cav,edge,crk,strk=S[0],S[1],S[2],at.outputs[3]
    n1=t.noise(1.3*scale,8,.62);n2=t.noise(7*scale,8,.65);n3=t.noise(38*scale,5,.6);n4=t.noise(120*scale,3,.6)
    run=t.noise(5.5*scale,6,.6,stretch=(1,1,.10));run2=t.noise(16*scale,5,.6,stretch=(1,1,.07))
    # how much corrosion
    p=t.m('ADD',t.m('MULTIPLY',n1,1.1),t.m('MULTIPLY',n2,.75));p=t.m('ADD',p,t.m('MULTIPLY',strk,.55));p=t.m('ADD',p,t.m('MULTIPLY',cav,.30));p=t.m('SUBTRACT',p,t.m('MULTIPLY',edge,.55))
    pm=t.ramp(p,1.42-patina*.62,1.72-patina*.62)
    chalk=t.ramp(t.m('ADD',t.m('MULTIPLY',run,.7),t.m('MULTIPLY',n2,.5)),.56,.78)
    tc=lambda c:tuple(a*b_ for a,b_ in zip(c,tint))
    pat=t.mix(chalk,tc((.026,.070,.072)),tc((.135,.255,.232)))
    pat=t.mix(t.ramp(n3,.35,.75),pat,tc((.045,.105,.100)))
    metal=t.mix(t.ramp(n2,.35,.65),(.115,.062,.030),(.26,.155,.080))
    col=t.mix(pm,metal,pat)
    # iron stain running from seams, soot in the hollows
    rust=t.m('MULTIPLY',t.ramp(run2,.52,.70),t.ramp(n1,.42+(-.12*warm),.62));col=t.mix(t.m('MULTIPLY',rust,.62+.3*warm),col,(.125,.047,.018))
    soot=t.m('ADD',t.m('MULTIPLY',cav,1.05),t.m('MULTIPLY',t.ramp(run,.55,.76),.55),clamp=True)
    col=t.mix(t.m('MULTIPLY',soot,.82),col,(.0075,.0085,.0095));col=t.mix(t.m('MULTIPLY',crk,.93),col,(.003,.003,.003))
    col=t.mix(t.m('MULTIPLY',edge,.40),col,(.21,.155,.105))
    t.put(b.inputs['Base Color'],col)
    t.put(b.inputs['Metallic'],t.m('MULTIPLY',t.m('SUBTRACT',1.0,pm),.92))
    t.put(b.inputs['Roughness'],t.m('ADD',t.m('MULTIPLY',pm,.24),t.m('ADD',.30,t.m('MULTIPLY',n3,.22))))
    # a film of rain: thick and glassy in the runs, broken elsewhere
    film=t.ramp(t.m('ADD',t.m('MULTIPLY',run,.65),t.m('MULTIPLY',n1,.5)),.42,.66)
    t.put(b.inputs['Coat Weight'],t.m('MULTIPLY',t.m('ADD',.35,t.m('MULTIPLY',film,.65)),wet));t.put(b.inputs['Coat Roughness'],t.m('SUBTRACT',.26,t.m('MULTIPLY',film,.20)));b.inputs['Coat IOR'].default_value=1.33
    h=t.m('ADD',t.m('MULTIPLY',n3,.55),t.m('MULTIPLY',n4,.22));h=t.m('ADD',h,t.m('MULTIPLY',n2,1.1));h=t.m('ADD',h,t.m('MULTIPLY',pm,.10))
    bp=t('Bump',0,None,Height=h,Strength=.85,Distance=.016);t.put(b.inputs['Normal'],bp)
    drops=t.noise(55,2,.4);cb=t('Bump',0,None,Height=t.m('ADD',t.m('MULTIPLY',drops,1.0),t.m('MULTIPLY',run2,1.2)),Strength=.5,Distance=.006);t.put(b.inputs['Coat Normal'],cb)
    return x
def pipemat(name,dark=1.0):
    """copper and iron hose: colour varies per pipe through mask.r"""
    x,t,b=mat(name);at=t.n.new('ShaderNodeAttribute');at.attribute_name='mask';idn=t('SeparateColor',0,None,Color=at.outputs[0])
    n1=t.noise(1.7,8,.62);n2=t.noise(9,7,.65);n3=t.noise(45,5,.6);run=t.noise(7,6,.6,stretch=(1,1,.12))
    c=t.mix(idn,(.105,.048,.026),(.060,.043,.036));c=t.mix(t.ramp(n2,.4,.7),c,(.20,.090,.040))
    ver=t.ramp(t.m('ADD',t.m('MULTIPLY',n1,.8),t.m('MULTIPLY',n2,.5)),.68,.86);c=t.mix(t.m('MULTIPLY',ver,.85),c,(.055,.118,.108))
    c=t.mix(t.m('MULTIPLY',t.ramp(run,.46,.70),.8),c,(.008,.0075,.0075))
    g=t.n.new('ShaderNodeNewGeometry');pt=t.ramp(g.outputs['Pointiness'],.44,.53);c=t.mix(t.m('SUBTRACT',1.0,pt),c,(.006,.006,.006));c=t.mix(t.m('MULTIPLY',t.ramp(g.outputs['Pointiness'],.52,.60),.6),c,(.27,.150,.085))
    c=t.mix(1.0,c,(dark,dark,dark),'MULTIPLY')
    t.put(b.inputs['Base Color'],c);t.put(b.inputs['Metallic'],t.m('MULTIPLY',t.m('SUBTRACT',1.0,ver),.70));t.put(b.inputs['Roughness'],t.m('ADD',.34,t.m('MULTIPLY',n2,.34)))
    b.inputs['Coat Weight'].default_value=.8;t.put(b.inputs['Coat Roughness'],t.m('ADD',.03,t.m('MULTIPLY',t.ramp(n1,.35,.65),.20)));b.inputs['Coat IOR'].default_value=1.33
    t.put(b.inputs['Normal'],t('Bump',0,None,Height=t.m('ADD',t.m('MULTIPLY',n3,.5),n2),Strength=.8,Distance=.010))
    return x
def simple(name,c,r,metal=0.0,coat=0.0,bump=None,emit=None,sss=0):
    x,t,b=mat(name)
    n=t.noise(14,6,.6);col=t.mix(t.ramp(n,.3,.75),tuple(q*.55 for q in c),c);t.put(b.inputs['Base Color'],col);b.inputs['Roughness'].default_value=r;b.inputs['Metallic'].default_value=metal;b.inputs['Coat Weight'].default_value=coat;b.inputs['Coat Roughness'].default_value=.06;b.inputs['Coat IOR'].default_value=1.33
    if bump:t.put(b.inputs['Normal'],t('Bump',0,None,Height=t.noise(bump[0],6,.6),Strength=.7,Distance=bump[1]))
    if emit:b.inputs['Emission Color'].default_value=(*emit[0],1);b.inputs['Emission Strength'].default_value=emit[1]
    return x
def ropemat():
    x,t,b=mat('rope');n=t.noise(30,6,.65);n2=t.noise(3,6,.6)
    c=t.mix(n,(.045,.030,.020),(.21,.150,.095));c=t.mix(t.ramp(n2,.42,.68),c,(.024,.030,.024));g=t.n.new('ShaderNodeNewGeometry');c=t.mix(t.m('SUBTRACT',1.0,t.ramp(g.outputs['Pointiness'],.40,.52)),c,(.006,.005,.004))
    t.put(b.inputs['Base Color'],c);b.inputs['Roughness'].default_value=.62;b.inputs['Coat Weight'].default_value=.35;b.inputs['Coat Roughness'].default_value=.22
    t.put(b.inputs['Normal'],t('Bump',0,None,Height=t.noise(90,4,.7),Strength=.9,Distance=.012));return x
def eyemat():
    """ringed violet eye: bright rings on a dark ball, looking out along the lid normal"""
    x,t,b=mat('eye');tc=t('TexCoord',3)
    import head as H
    d=np.array([math.cos(math.radians(36)),-math.sin(math.radians(36)),-.10]);d/=np.linalg.norm(d)
    n=t.n.new('ShaderNodeVectorMath');n.operation='NORMALIZE';t.put(n.inputs[0],tc);v=n.outputs[0]
    n=t.n.new('ShaderNodeVectorMath');n.operation='DOT_PRODUCT';t.put(n.inputs[0],v);n.inputs[1].default_value=d;ang=t.m('ARCCOSINE',t.m('MINIMUM',n.outputs['Value'],.9999))
    wob=t.m('MULTIPLY',t.m('SUBTRACT',t.noise(3,3,.5,vec=v),.5),.05);a=t.m('ADD',ang,wob)
    ring=t.ramp(t.m('ABSOLUTE',t.m('SUBTRACT',t.m('FRACT',t.m('MULTIPLY',a,4.6)),.5)),.16,.30)
    core=t.ramp(a,.07,.10,1,0);dim=t.ramp(a,.2,1.25,1.0,.30);fil=t.m('ADD',.55,t.m('MULTIPLY',t.noise(26,4,.6,vec=v),.9))
    e=t.m('MULTIPLY',t.m('MULTIPLY',ring,dim),fil);e=t.m('MULTIPLY',e,t.ramp(a,.09,.13));e=t.m('ADD',e,.035)
    t.put(b.inputs['Base Color'],(.02,.01,.03));b.inputs['Roughness'].default_value=.12;b.inputs['Coat Weight'].default_value=1.0;b.inputs['Coat Roughness'].default_value=.02
    t.put(b.inputs['Emission Color'],t.mix(ring,(.30,.05,.75),(.62,.26,1.0)));t.put(b.inputs['Emission Strength'],t.m('MULTIPLY',e,7.0));return x
def paper():
    x,t,b=mat('paper');at=t.n.new('ShaderNodeAttribute');at.attribute_name='mask';t('SeparateColor',0,None,Color=at.outputs[0]);s=[n for n in t.n if n.type=='SEPARATE_COLOR'][0].outputs
    tc=t('TexCoord',3);fib=t.noise(38,8,.7,stretch=(1,1,.35));st=t.noise(5,6,.6)
    c=t.mix(t.ramp(fib,.3,.75),(.80,.50,.20),(.93,.70,.36));c=t.mix(t.m('MULTIPLY',t.ramp(st,.50,.75),.45),c,(.45,.21,.06))
    df=t('BsdfDiffuse',0,None,Color=c);tr=t('BsdfTranslucent',0,None,Color=c);m=t.n.new('ShaderNodeMixShader');m.inputs[0].default_value=.72;t.put(m.inputs[1],df);t.put(m.inputs[2],tr)
    g=t('BsdfGlossy',0,None,Roughness=.18,Color=(.9,.9,.9));m2=t.n.new('ShaderNodeMixShader');fr=t('Fresnel',0,None,IOR=1.33);t.put(m2.inputs[0],fr);t.put(m2.inputs[1],m.outputs[0]);t.put(m2.inputs[2],g)
    o=[n for n in t.n if n.type=='OUTPUT_MATERIAL'][0];t.put(o.inputs[0],m2.outputs[0]);return x
def empty(loc,yaw,parent=None,tilt=0.0):
    e=bpy.data.objects.new('E',None);bpy.context.scene.collection.objects.link(e);e.location=loc;e.rotation_euler=(0,math.radians(tilt),math.radians(yaw));e.parent=parent;return e
def put(n,m,par=None,mask=True):
    d=M(n);o=mkmesh(n,d['v'],d['f'],m,attrs={'mask':d['a']} if 'a' in d.files else None);o.parent=par;return o
def lamp(t,loc,e,c,group,size=.1,rot=(0,0,0),sy=None,ang=.02):
    l=bpy.data.lights.new('l',t);l.energy=e;l.color=c;o=bpy.data.objects.new('L_'+group,l);bpy.context.scene.collection.objects.link(o);o.location=loc;o.rotation_euler=rot
    if t=='SUN':l.angle=ang
    elif t=='AREA':l.shape='RECTANGLE';l.size=size;l.size_y=sy or size
    else:l.shadow_soft_size=size
    o.lightgroup=group;o.visible_camera=False;return o
def aim(d):
    """euler so that a lamp shines along d"""
    from mathutils import Vector
    return Vector(d).to_track_quat('-Z','Y').to_euler()
GROUPS=('sky','city','lantern','eye','bolt')
def world(col_top=(.050,.062,.135),col_hor=(.150,.140,.235),k=1.0):
    w=bpy.data.worlds.new('w');bpy.context.scene.world=w
    if w.node_tree is None:w.use_nodes=True
    t=T(w);bg=[n for n in t.n if n.type=='BACKGROUND'][0]
    sep=t('SeparateXYZ',2,None,Vector=t('TexCoord',0));up=t.ramp(sep,-.05,.75);cl=t.noise(2.3,6,.6,vec=t('TexCoord',0))
    c=t.mix(up,col_hor,col_top);c=t.mix(t.ramp(cl,.35,.7),tuple(.55*q for q in col_top),c);dn=t.ramp(sep,-.25,-.02);c=t.mix(dn,(.012,.012,.020),c)
    t.put(bg.inputs[0],c);bg.inputs[1].default_value=k;w.lightgroup='sky'
def groups():
    vl=bpy.context.view_layer
    for g in GROUPS:
        if g not in [x.name for x in vl.lightgroups]:vl.lightgroups.add(name=g)
def lights():
    world()
    # moonlight: from the right and slightly behind, so it rims the profile
    lamp('SUN',(0,0,0),.85,(.62,.70,1.0),'sky',rot=aim((-.80,-.34,-.50)),ang=.06)
    lamp('SUN',(0,0,0),.30,(.60,.66,1.0),'sky',rot=aim((-.30,.70,-.65)),ang=.6)
    # the city throws light up from below and to the right
    lamp('AREA',(260,520,-330),5.2e6,(1.0,.46,.34),'city',size=1500,sy=900,rot=(math.radians(180),0,0))
    lamp('AREA',(22,30,-26),5200,(1.0,.42,.36),'city',size=26,sy=18,rot=aim((-.72,-.25,.75)))
    lamp('SUN',(0,0,0),4.2,(.80,.86,1.0),'bolt',rot=aim((.55,-.62,-.62)),ang=.03)
    lamp('SUN',(0,0,0),.8,(.80,.86,1.0),'bolt',rot=aim((-.5,.6,-.4)),ang=.5)
LANT=HOOK+np.array([0,0,-.93])
def colossus(lantern_light=True):
    E=empty(HEADLOC,YAW)
    skin=bronze('skin');put('head',skin,E);put('tongue',bronze('tongue',patina=.35,tint=(1.25,.80,.72),warm=.8,scale=1.6),E)
    put('teeth',simple('teeth',(.34,.27,.17),.28,coat=.9,bump=(30,.006)),E,False)
    hatE=empty((.22,0,2.05),0,E,tilt=6.0)
    put('hat',bronze('hatm',patina=.66,tint=(.95,1.0,1.02)),hatE);put('rope',ropemat(),hatE);put('iron',pipemat('iron',.75),hatE)
    put('pipes',pipemat('pipes'),E);put('chains',pipemat('chain',.8),E);put('cables',simple('cable',(.022,.021,.022),.40,coat=.8),E)
    import head as H
    em=eyemat()
    for sg in(1,-1):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=96,ring_count=48,radius=H.ER,location=(H.EC[0],sg*H.EC[1],H.EC[2]));o=bpy.context.object;o.parent=E;bpy.ops.object.shade_smooth();o.data.materials.append(em);o.lightgroup='eye'
        if sg>0:o.scale=(1,-1,1)
    HE=empty(HANDLOC,HANDYAW);put('hand',bronze('handm',patina=.66,tint=(1.02,.98,.95),scale=1.15),HE)
    from parts import catenary
    from sdf import tube
    cm=bpy.data.materials['cable']
    a=h2w((1.35,-.55,-3.18));b_=np.array(HANDLOC)+np.array([-.9,1.45,.12]);c=h2w((1.62,-.2,-3.2));d=np.array(HANDLOC)+np.array([-4.2,1.2,-.4])
    for p,q,r,s in((a,b_,.022,.03),(c,d,.026,.10),(h2w((.6,-1.0,-3.05)),b_+np.array([-.9,0,-.1]),.018,.16),(h2w((1.5,.3,-3.2)),b_+np.array([.25,.2,-.25]),.015,.02)):
        v,f=tube(catenary(p,q,s),r,10);mkmesh('stay',v,f,cm)
    # monk
    ME=empty(h2w((4.12,-.02,-2.23)),YAW+2);d=M('monk');me=mkmesh('monk',d['v'],d['f'],None,attrs={'mask':d['a']});me.parent=ME;me.data.materials.append(monkmat())
    if lantern_light:lamp('POINT',LANT,820,(1.0,.50,.155),'lantern',size=.24)
def monkmat():
    x,t,b=mat('monk');at=t.n.new('ShaderNodeAttribute');at.attribute_name='mask';t('SeparateColor',0,None,Color=at.outputs[0]);r=[n for n in t.n if n.type=='SEPARATE_COLOR'][0].outputs[0]
    cl=t.mix(t.noise(9,5,.6),(.0035,.0035,.005),(.011,.011,.015));c=t.mix(t.ramp(r,.10,.45),cl,(.055,.053,.056));c=t.mix(t.ramp(r,.7,.95),c,(.30,.175,.115))
    t.put(b.inputs['Base Color'],c);b.inputs['Roughness'].default_value=.55;b.inputs['Coat Weight'].default_value=.30;b.inputs['Coat Roughness'].default_value=.30;b.inputs['Coat IOR'].default_value=1.33
    t.put(b.inputs['Normal'],t('Bump',0,None,Height=t.m('ADD',t.noise(26,6,.65),t.noise(240,2,.5)),Strength=.6,Distance=.006));return x
def lantern_obj():
    E=empty(HOOK,0);p=put('lan_paper',paper(),E);f=put('lan_frame',simple('lac',(.115,.020,.010),.30,coat=.9,bump=(40,.002)),E)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,radius=.075,location=(0,0,-.98));o=bpy.context.object;o.parent=E;o.scale=(1,1,2.4);m=simple('bulb',(1,1,1),.5,emit=((1.0,.46,.13),520));o.data.materials.append(m);o.lightgroup='lantern'
    return E
def frame(pct,x0,y0,x1,y1):
    """render window in reference pixels (630x1280 picture), pct = scale"""
    s=bpy.context.scene;W=3200;camera(W,1280);r=s.render;r.resolution_percentage=int(pct*100);r.use_border=r.use_crop_to_border=True
    fx=lambda x:(x-315+W/2)/W
    r.border_min_x,r.border_max_x=fx(x0),fx(x1);r.border_min_y,r.border_max_y=1-y1/1280,1-y0/1280
