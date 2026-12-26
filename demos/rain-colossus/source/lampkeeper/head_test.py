import sys;sys.path.insert(0,'.');sys.path.insert(0,'..')
from face import *
from scene import *
from mathutils import Vector
def both(k,a):return {f'{s}-{k}':a for s in()} 
def sym(g,k,a):return {f'{g}/l-{k}':a,f'{g}/r-{k}':a}
KEEPER={**macro(sex=.62,asian=.40,cauc=.30,afr=.30,age=.80,muscle=.6),
 'head/head-oval':.35,'head/head-skinny':.35,'nose/nose-hump-morehump':.45,'nose/nose-scale-vert-incr':.30,'nose/nose-width1-min':.25,'nose/nose-point-down':.20,
 'chin/chin-bones-out':.25,'chin/chin-width-min':.20,'chin/chin-prominent-more':.20,'mouth/mouth-scale-horiz-incr':.20,'mouth/mouth-lowerlip-volume-inflate':.20,
 **sym('cheek','cheek-bones-out',.55),**sym('cheek','cheek-volume-deflate',.40),**sym('eyes','eye-eyefold-down',.35),**sym('eyes','eye-corner2-up',.25),
 'eyebrows/eyebrows-angle-down':.15,'neck/neck-scale-vert-incr':.2}
def human_mesh(w):
    v=shape(w);Q,U,G=faces();b=G==MATN.index('body');q=Q[b];used=np.unique(q);m=np.full(len(v),-1);m[used]=np.arange(len(used));p=np.stack([v[:,0],-v[:,2],v[:,1]],1)*.1
    uv=np.array(J['uvs'][0]).reshape(-1,2)[U[b]];return p,used,m[q],uv
def skinmat():
    x,t,b=mat('skin');b.inputs['Subsurface Weight'].default_value=.22;b.inputs['Subsurface Radius'].default_value=(1.0,.35,.18);b.inputs['Subsurface Scale'].default_value=.006
    blot=t.noise(22,5,.6);fine=t.noise(160,4,.6);c=t.mix(t.ramp(blot,.35,.7),(.235,.115,.068),(.30,.150,.092));c=t.mix(t.m('MULTIPLY',t.ramp(fine,.55,.75),.35),c,(.13,.052,.032));t.put(b.inputs['Base Color'],c)
    b.inputs['Roughness'].default_value=.46;b.inputs['Coat Weight'].default_value=.45;b.inputs['Coat Roughness'].default_value=.16;b.inputs['Coat IOR'].default_value=1.33
    vor=t.n.new('ShaderNodeTexVoronoi');vor.inputs['Scale'].default_value=1100;t.l.new(t('TexCoord',3),vor.inputs['Vector']);t.put(b.inputs['Normal'],t('Bump',0,None,Height=t.m('ADD',vor.outputs[0],t.m('MULTIPLY',fine,.8)),Strength=.20,Distance=.0003));return x
def irismat():
    """amber iris with fibres, dark limbal ring, wet cornea"""
    x,t,b=mat('eye');tc=t('TexCoord',3);sp=t.n.new('ShaderNodeSeparateXYZ');t.l.new(tc,sp.inputs[0]);X,Y,Z=sp.outputs
    r=t.m('SQRT',t.m('ADD',t.m('MULTIPLY',X,X),t.m('MULTIPLY',Z,Z)));an=t.m('ARCTAN2',Z,X);cv=t.n.new('ShaderNodeCombineXYZ');t.put(cv.inputs[0],t.m('MULTIPLY',an,9.));t.put(cv.inputs[1],t.m('MULTIPLY',r,160.))
    fib=t.noise(1.6,4,.6,vec=cv.outputs[0]);R=.0158;k=t.m('DIVIDE',r,R);iris=t.mix(t.ramp(fib,.3,.7),(.36,.13,.018),(.80,.40,.075));iris=t.mix(t.ramp(k,.19,.30),(.34,.17,.04),iris);iris=t.mix(t.ramp(k,.34,.44),iris,(.035,.016,.006));iris=t.mix(t.ramp(k,.15,.18),(.002,.002,.002),iris)
    sc=t.mix(t.ramp(t.noise(300,4,.7),.55,.72),(.68,.64,.60),(.55,.33,.28));t.put(b.inputs['Base Color'],t.mix(t.ramp(k,.43,.49),iris,sc));b.inputs['Roughness'].default_value=.25;b.inputs['Coat Weight'].default_value=1;b.inputs['Coat Roughness'].default_value=.015;b.inputs['Coat IOR'].default_value=1.38;return x
def dress(p,used,q,look=(0,0),n=52000,wind=(.55,.12,.05),xf=None):
    import hair as HR
    Rm=np.eye(3) if xf is None else xf[0];go=(lambda a:a) if xf is None else (lambda a:a@xf[0].T+xf[1])
    Q,U,G=faces();em=irismat();E=[]
    for s in('l','r'):
        g=np.unique(Q[G==MATN.index(f'helper-{s}-eye')]);c=p[g];ce=(c.min(0)+c.max(0))/2;r=(c.max(0)-c.min(0)).max()/2;E.append(ce)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=r*.985,location=go(ce),segments=64,ring_count=32);bpy.context.object.rotation_euler=(__import__('mathutils').Matrix(Rm.tolist())@__import__('mathutils').Euler((math.radians(look[1]),0,math.radians(look[0]))).to_matrix()).to_euler();bpy.ops.object.shade_smooth();bpy.context.object.data.materials.append(em)
    e=(E[0]+E[1])/2;b=p[used];P,R=HR.grow(b,q,e,n=n,wind=tuple(np.asarray(wind)@Rm),down=tuple(np.array([0,0,-1.])@Rm));P=go(P);HR.to_curves('hair',P,R,HR.hairmat('silver',(.155,.165,.185),.20,.7))
    P,R=HR.brows(b,q,e);P=go(P);HR.to_curves('brows',P,R,HR.hairmat('brow',(.035,.032,.032),.40,.0))
    # lashes from the lash helper strips
    lash=[]
    rg=np.random.default_rng(5)
    for s in'lr':
        for part,sg in((1,1),(2,1)):
            nm=f'helper-{s}-eyelashes-{part}'
            f=Q[G==MATN.index(nm)];a=p[f];u=rg.random((9*len(f),1));i=np.repeat(np.arange(len(f)),9);A=a[i]
            L0=np.linalg.norm(A-e,axis=2);o=np.argsort(L0,axis=1);ro=A[np.arange(len(A)),o[:,0]]*(1-u)+A[np.arange(len(A)),o[:,1]]*u;ti=A[np.arange(len(A)),o[:,2]]*(1-u)+A[np.arange(len(A)),o[:,3]]*u
            k=np.linspace(0,1,6)[None,:,None];lash.append(ro[:,None]*(1-k)+ti[:,None]*k)
    P=go(np.concatenate(lash));HR.to_curves('lash',P,np.repeat((1-.85*np.linspace(0,1,6))[None],len(P),0)*.00005,HR.hairmat('lash',(.03,.025,.025),.3,.1))
    # small brass hoops on the lobes
    br=simple('brass',(.78,.50,.16),.20,metal=1.0);ear=b[(np.abs(b[:,0])>.062)&(b[:,2]>e[2]-.055)&(b[:,2]<e[2]-.02)]
    for sg in(1,-1):
        w=ear[ear[:,0]*sg>0]
        if not len(w):continue
        lo=w[np.argsort(w[:,2])[:8]].mean(0)
        for dz,rr in((-.006,.0075),(.004,.0050)):
            bpy.ops.mesh.primitive_torus_add(location=go(lo+np.array([sg*.001,.002 if dz<0 else .006,dz])),major_radius=rr,minor_radius=.00085,rotation=(0,math.pi/2,math.radians(20)),major_segments=48,minor_segments=12);bpy.ops.object.shade_smooth();bpy.context.object.data.materials.append(br)
    return e
if __name__=='__main__':
    reset();p,used,q,uv=human_mesh(KEEPER);o=mkmesh('body',p[used],q,skinmat());m=o.modifiers.new('s','SUBSURF');m.levels=m.render_levels=2
    jp=J['metadata']['joint_pos_idxs'];eye=[p[jp[f'eye.{s}____head']].mean(0) for s in'LR'];print('eyes',eye)
    dress(p,used,q)
    e=(np.array(eye[0])+eye[1])/2;world(k=1.2);lamp('AREA',e+np.array([-.5,-.7,.5]),9,(1,.75,.5),'lantern',size=.4,rot=aim((.5,.7,-.5)));lamp('AREA',e+np.array([.7,.3,.4]),8,(.6,.7,1),'sky',size=.4,rot=aim((-.7,-.3,-.4)))
    s=bpy.context.scene;cam=camera(520,640,20);cycles(48,True);s.view_settings.exposure=.6;s.render.image_settings.file_format='PNG'
    for n,a in(('f',0),('q',48)):
        r=math.radians(a);L=Vector(e)+Vector((math.sin(r)*1.05,-math.cos(r)*1.05,-.01));cam.location=L;cam.rotation_euler=(Vector(e)+Vector((0,.02,-.025))-L).to_track_quat('-Z','Y').to_euler();s.render.filepath=os.path.abspath(f'out/h_{n}.png');bpy.ops.render.render(write_still=True)
