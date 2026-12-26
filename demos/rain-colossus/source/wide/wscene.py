from scene import *
import os
def img(p,cs='sRGB'):
    i=bpy.data.images.load((f'{HERE}/tex/{p}.png' if p.endswith('_w') else f'{HERE}/../tex/{p}.png'),check_existing=True);i.colorspace_settings.name=cs;return i
_FM={}
def fmat(i,gain=1.0):
    if i in _FM:return _FM[i]
    x,t,b=mat(f'fac{i}');uv=t('UVMap');at=t.n.new('ShaderNodeAttribute');at.attribute_name='mask';sp=t('SeparateColor',0,None,Color=at.outputs[0]);S=[n for n in t.n if n.type=='SEPARATE_COLOR'][0].outputs
    def tx(p,cs):n=t.n.new('ShaderNodeTexImage');n.image=img(p,cs);t.put(n.inputs[0],uv);return n.outputs[0]
    a,e,m=tx(f'f{i}_a','sRGB'),tx(f'f{i}_e','sRGB'),tx(f'f{i}_x','Non-Color')
    t('SeparateColor',0,None,Color=m);Q=[n for n in t.n if n.type=='SEPARATE_COLOR'][1].outputs
    t.put(b.inputs['Base Color'],t.mix(t.m('MULTIPLY',S[1],.5),a,(.05,.055,.07)));t.put(b.inputs['Roughness'],Q[0]);b.inputs['Specular IOR Level'].default_value=.6
    b.inputs['Coat Weight'].default_value=.35;b.inputs['Coat Roughness'].default_value=.25
    t.put(b.inputs['Normal'],t('Bump',0,None,Height=Q[2],Strength=.7,Distance=.35))
    t.put(b.inputs['Emission Color'],e);t.put(b.inputs['Emission Strength'],t.m('MULTIPLY',S[0],2.6*gain));_FM[i]=x
    ao=t.n.new('ShaderNodeOutputAOV');ao.aov_name='wid';t.put(ao.inputs[0],tx(f'f{i}_w','Non-Color'));return x
def qmesh(n,d,m):
    v,f=d[n+'_v'],d[n+'_f'];o=mkmesh('c_'+n,v,f,m,smooth=False,attrs={'mask':d[n+'_a']});u=o.data.uv_layers.new(name='UVMap');u.data.foreach_set('uv',d[n+'_uv'][f.ravel()].ravel());return o
def city(path,base=True):
    d=np.load(path)
    for i in range(12):o=qmesh(f'f{i}',d,fmat(i));o.lightgroup='city'
    # wet roofs and streets
    x,t,b=mat('wetroof');g=t.n.new('ShaderNodeNewGeometry');n=t.noise(.10,6,.6,vec=g.outputs['Position']);n2=t.noise(.6,5,.6,vec=g.outputs['Position'])
    t.put(b.inputs['Base Color'],t.mix(n2,(.05,.05,.053),(.17,.16,.155)));pud=t.ramp(n,.46,.56);b.inputs['Roughness'].default_value=.6;t.put(b.inputs['Coat Weight'],t.m('ADD',.25,t.m('MULTIPLY',pud,.75)));t.put(b.inputs['Coat Roughness'],t.m('SUBTRACT',.30,t.m('MULTIPLY',pud,.26)));b.inputs['Coat IOR'].default_value=1.33
    qmesh('roof',d,x)
    split_lights(d)
    if not base:return
    G=-430
    xs=np.linspace(-4000,5000,300);sh=2650+230*np.sin(xs/420+.8)+90*np.sin(xs/130)+42
    v=np.concatenate([np.stack([xs,0*xs,0*xs+G+1],1),np.stack([xs,sh,0*xs+G+1],1),np.stack([xs,sh+1,0*xs+G-6],1)]);i=np.arange(299);mkmesh('ground',v,np.concatenate([np.stack([i,i+1,i+301,i+300],1),np.stack([i+300,i+301,i+601,i+600],1)]),x,smooth=False)
    mkmesh('ground2',[[-20000,4690,G+1],[20000,4690,G+1],[20000,9000,G+1],[-20000,9000,G+1]],[[0,1,2,3]],x)
    x3,t,b=mat('sea');g=t.n.new('ShaderNodeNewGeometry');h=t.m('ADD',t.noise(.035,6,.62,vec=g.outputs['Position']),t.m('MULTIPLY',t.noise(.4,4,.6,vec=g.outputs['Position']),.35));b.inputs['Base Color'].default_value=(.006,.010,.016,1);b.inputs['Roughness'].default_value=.12;b.inputs['IOR'].default_value=1.33;t.put(b.inputs['Normal'],t('Bump',0,None,Height=h,Strength=.8,Distance=3.0))
    mkmesh('sea',[[-20000,2100,G+.0],[20000,2100,G+.0],[20000,9800,G+.0],[-20000,9800,G+.0]],[[0,1,2,3]],x3)
    mkmesh('hills',d['hv'],d['hf'],simple('hill',(.030,.036,.034),.9))
GN=('n0','n1','n2','n3')
def lightmat(name):
    m=bpy.data.materials.get(name)
    if m:return m
    x2,t,b=mat(name);at=t.n.new('ShaderNodeAttribute');at.attribute_name='mask';t.put(b.inputs['Emission Color'],at.outputs[0]);b.inputs['Emission Strength'].default_value=2.6;b.inputs['Base Color'].default_value=(0,0,0,1);return x2
def split_lights(d):
    v,a=d['lights_v'].reshape(-1,4,3),d['lights_a'].reshape(-1,4,4);t=a[:,0,3];r=np.random.default_rng(6).integers(0,4,len(t))
    # tag .25: cars and beacons, drawn moving later. tag .5: signs, in four groups that flicker on their own
    for nm,k in [('city',t>.9)]+[(g,(t>.4)&(t<.6)&(r==i)) for i,g in enumerate(GN)]:
        n=int(k.sum());o=mkmesh('li_'+nm,v[k].reshape(-1,3),np.arange(4*n).reshape(-1,4),lightmat('lights'),smooth=False,attrs={'mask':a[k].reshape(-1,4)});o.lightgroup=nm
def citylights():
    world(col_top=(.085,.10,.20),col_hor=(.23,.20,.33),k=2.3)
    lamp('SUN',(0,0,0),1.0,(.62,.68,1.0),'sky',rot=aim((-.55,-.40,-.62)),ang=.3)
    lamp('SUN',(0,0,0),5.0,(.80,.86,1.0),'bolt',rot=aim((.35,-.50,-.70)),ang=.03)
