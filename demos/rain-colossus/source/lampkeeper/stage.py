"""The whole set: giant, palm, pool, Lampkeeper, lantern on its pole."""
import sys;sys.path.insert(0,'.');sys.path.insert(0,'..')
from giant import *
from scipy.sparse import coo_matrix,identity
from scipy.sparse.linalg import spsolve
LIFT0=.62;from pose import joints,BI
SEAT=np.array([1.62,-.62,.115]);FACEYAW=-28.0;POOLZ=-.07
def relax(v,f,lam=14.0):
    """take out the small crumples, keep the broad folds"""
    e=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]);n=len(v);A=coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(n,n)).tocsr();A.data[:]=1;D=np.asarray(A.sum(1)).ravel();Lp=identity(n)-coo_matrix((1/np.maximum(D,1),(range(n),range(n))),shape=(n,n))@A
    return spsolve((identity(n)+lam*(Lp.T@Lp)).tocsc(),v)
HEM=0.
def oilcloth():
    x,t,b=mat('oilcloth');n=t.noise(7,6,.62);n2=t.noise(60,4,.6);c=t.mix(t.ramp(n,.30,.72),(.30,.135,.018),(.52,.27,.045));c=t.mix(t.m('MULTIPLY',t.ramp(n2,.55,.8),.5),c,(.12,.05,.012));
    # two rows of cream wave stitching above the hem, measured on the flat coat so they follow the folds
    at=t.n.new('ShaderNodeAttribute');at.attribute_name='rest';sp=t.n.new('ShaderNodeSeparateXYZ');t.l.new(at.outputs[1],sp.inputs[0]);X,Y,Z=sp.outputs;an=t.m('ARCTAN2',t.m('SUBTRACT',Y,.5),t.m('SUBTRACT',X,.5))
    for off,amp,wd in((.075,.016,.0042),(.105,.016,.0024)):
        ln=t.m('ABSOLUTE',t.m('SUBTRACT',t.m('SUBTRACT',Z,HEM+off),t.m('MULTIPLY',t.m('SINE',t.m('MULTIPLY',an,34.)),amp)));c=t.mix(t.ramp(ln,wd*1.5,wd*.7),c,(.62,.52,.36))
    t.put(b.inputs['Base Color'],c)
    b.inputs['Roughness'].default_value=.56;b.inputs['Coat Weight'].default_value=.42;b.inputs['Coat Roughness'].default_value=.20;b.inputs['Coat IOR'].default_value=1.34
    dr=t.n.new('ShaderNodeTexVoronoi');dr.inputs['Scale'].default_value=210;t.l.new(t('TexCoord',3),dr.inputs['Vector']);bead=t.ramp(dr.outputs[0],.30,.08);t.put(b.inputs['Normal'],t('Bump',0,None,Height=t.m('ADD',t.m('MULTIPLY',bead,.7),t.m('MULTIPLY',n2,.25)),Strength=.45,Distance=.0011));return x
def boot(p,top,h=.005):
    """a rubber boot: the foot closed over so no toes show, with a flat welt and an open top"""
    from scipy.ndimage import distance_transform_edt,gaussian_filter
    from skimage.measure import marching_cubes
    lo=p.min(0)-.07;n=((p.max(0)+.07-lo)/h).astype(int);o=np.ones(n,bool);i=((p-lo)/h).astype(int)
    from scipy.spatial import cKDTree
    gr=np.stack(np.meshgrid(*[np.arange(k) for k in n],indexing='ij'),-1).reshape(-1,3)*h+lo;d=cKDTree(p).query(gr)[0].reshape(n);near=d<.024
    from scipy.ndimage import binary_fill_holes
    solid=binary_fill_holes(near);out=distance_transform_edt(~solid)*h;big=out<.022;clo=distance_transform_edt(big)*h-.022;f=gaussian_filter(np.where(clo>0,clo,-distance_transform_edt(clo<=0)*h),2.0)
    v,t,_,_=marching_cubes(f,0.0,spacing=(h,)*3);v=v+lo;return v,t[:,::-1]
def keeper(E,full=True,hairn=52000):
    d=np.load('mesh/body.npz');v=d['v'];us=d['us'];o=mkmesh('kbody',v[us],d['q'],skinmat());o.parent=E;s=o.modifiers.new('s','SUBSURF');s.levels=s.render_levels=2
    # wool trousers and rubber boots, grown off the body surface
    P0=joints(shape(KEEPER));hz=lambda n:P0[BI[n]][1]*.1;z0=d['v0'][us][:,2]-LIFT0;x0=np.abs(d['v0'][us][:,0]);q=d['q'];zc=z0[q].mean(1);xc=x0[q].mean(1);b=v[us];N=np.zeros_like(b);t_=np.concatenate([q[:,:3],q[:,[0,2,3]]]);fn=np.cross(b[t_[:,1]]-b[t_[:,0]],b[t_[:,2]]-b[t_[:,0]])
    for k in range(3):np.add.at(N,t_[:,k],fn)
    N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12);an=hz('foot.L');kn=hz('lowerleg01.L');tx,tt,tb=mat('wool');wv=tt.noise(420,3,.6);tt.put(tb.inputs['Base Color'],tt.mix(tt.ramp(tt.noise(12,5,.6),.3,.7),(.012,.016,.022),(.030,.036,.046)));tb.inputs['Roughness'].default_value=.75;tb.inputs['Sheen Weight'].default_value=.3;tt.put(tb.inputs['Normal'],tt('Bump',0,None,Height=wv,Strength=.5,Distance=.002))
    rub=simple('rubber',(.020,.017,.014),.30,coat=.8,bump=(16,.004))
    fq=q[(zc<hz('upperleg01.L')+.10)&(zc>an+.16)&(xc<.30)];ob=mkmesh('trousers',b+N*.012,fq,tx);ob.parent=E;s=ob.modifiers.new('s','SUBSURF');s.levels=s.render_levels=2;w=ob.modifiers.new('t','SOLIDIFY');w.thickness=.005;w.offset=1
    for sg in(1,-1):bv,bf=boot(b[(z0<an+.25)&(x0<.30)&(d['v0'][us][:,0]*sg>0)],b[(z0>an+.21)&(z0<an+.25)&(x0<.30)&(d['v0'][us][:,0]*sg>0)].mean(0));mkmesh('boots',bv,bf,rub).parent=E
    c=np.load('mesh/coat0.npz');cv=relax(c['v'],c['f'])
    # keep the coat clear of what is under it, then smooth the correction so it does not show
    from scipy.spatial import cKDTree
    kt=cKDTree(b)
    for it in range(6):
        dd,ii=kt.query(cv,k=4);wt=1/(dd+1e-4)**2;wt/=wt.sum(1,keepdims=True);sd=((cv[:,None]-b[ii])*N[ii]).sum(2);sd=(sd*wt).sum(1);nn=(N[ii]*wt[...,None]).sum(1);nn/=np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-9)
        push=np.where(dd[:,0]<.07,np.clip(.024-sd,0,.03),0)
        if it==0:print('coat points too close to the body',int((push>.002).sum()),'of',len(cv))
        cv=cv+nn*push[:,None]
        if it<5:cv=relax(cv,c['f'],.6)
    global HEM;HEM=float(c['rest'][:,2].min());co=mkmesh('coat',cv,c['f'],oilcloth(),attrs={'rest':c['rest']+np.array([.5,.5,0])});co.parent=E;s=co.modifiers.new('s','SUBSURF');s.levels=s.render_levels=1;w=co.modifiers.new('t','SOLIDIFY');w.thickness=.004;w.offset=1
    before=set(bpy.data.objects);A=np.array([[1,0,0],[0,0,-1],[0,1,0.]]);RH=A@d['head'][:3,:3]@A.T;t0=A@(d['head'][:3,3]-d['head'][:3,:3]@d['hp'])*.1;rv=d['v0']-np.array([0,0,LIFT0]);dress(rv,us,d['q'],n=hairn,look=(-10,-6),wind=(.50,.10,.04),xf=(RH,t0))
    for o in set(bpy.data.objects)-before:o.parent=E
    # warm bounce from the lantern that reaches only the figure
    col=bpy.data.collections.new('figure')
    for o in bpy.data.objects:
        if o.parent==E and o.type in('MESH','CURVES'):col.objects.link(o)
    for loc,en,sz,c_ in(((-.75,-.95,.95),3.4,.45,(1,.66,.36)),((-.15,-1.5,.85),1.6,.6,(1,.74,.50))):
        l=lamp('AREA',loc,en,c_,'lantern',size=sz,rot=aim(np.array([.03,-.14,.68])-np.array(loc)));l.parent=E;l.light_linking.receiver_collection=col
def pole(E):
    """brass pole with a crook that carries the lantern out over the pool"""
    br=simple('pole',(.55,.36,.12),.28,metal=1.0,bump=(30,.002));P=catmull([(.10,.42,-.25),(.09,.43,.5),(.05,.42,1.15),(-.10,.30,1.62),(-.42,.05,1.80),(-.72,-.18,1.70),(-.82,-.26,1.50)],24);v,f=tube(P,.020,14);mkmesh('pole',v,f,br).parent=E
    L=empty((-.82,-.26,1.50),0,E);L.scale=(.52,)*3;put('lan_paper',paper(),L);put('lan_frame',simple('lac',(.115,.020,.010),.30,coat=.9,bump=(40,.002)),L)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,radius=.075,location=(0,0,-.98));o=bpy.context.object;o.parent=L;o.scale=(1,1,2.4);o.data.materials.append(simple('bulb',(1,1,1),.5,emit=((1.0,.46,.13),300)));o.lightgroup='lantern'
    l=lamp('POINT',(-.82,-.26,.99),75,(1,.50,.155),'lantern',size=.10);l.parent=E
def pool(HE):
    x,t,b=mat('pool');b.inputs['Base Color'].default_value=(.012,.020,.024,1);b.inputs['Roughness'].default_value=.02;b.inputs['Transmission Weight'].default_value=.75;b.inputs['IOR'].default_value=1.33
    t.put(b.inputs['Normal'],t('Bump',0,None,Height=t.noise(5.5,3,.5),Strength=.12,Distance=.03));mkmesh('pool',[[-1.7,-1.35,POOLZ],[1.75,-1.35,POOLZ],[1.75,1.5,POOLZ],[-1.7,1.5,POOLZ]],[[0,1,2,3]],x).parent=HE
def stage(hairn=52000,fig=True):
    reset();giant((-4.0,24.4,-2.75),25,tilt=9);lights();HE=empty(HANDLOC,HANDYAW);put('hand',bronze('handm',patina=.66,tint=(1.02,.98,.95),scale=1.15),HE);pool(HE)
    E=empty(SEAT,FACEYAW,HE);
    if fig:keeper(E,hairn=hairn)
    pole(E);return HE,E
from stagecam import CAM
def shoot(path,w,h,spp,cam=CAM,exposure=1.5):
    s=bpy.context.scene;c=s.camera or camera(w,h);L,A=Vector(cam['loc']),Vector(cam['at']);c.location=L;c.rotation_euler=(A-L).to_track_quat('-Z','Y').to_euler();c.data.sensor_fit='HORIZONTAL';c.data.angle=math.radians(cam['fov']*1.35);r=s.render;r.resolution_x,r.resolution_y=w,h;r.resolution_percentage=100;r.use_border=False
    cycles(spp,True);s.view_settings.exposure=exposure;r.image_settings.file_format='PNG';r.filepath=os.path.abspath(path);bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    stage(30000);bpy.context.scene.render.film_transparent=True;shoot('out/st.png',1280,720,40);0 and shoot('out/st2.png',900,900,40,dict(loc=(.75,14.35,-4.05),at=(.32,16.05,-4.32),fov=26))
