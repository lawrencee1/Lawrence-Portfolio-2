import sys
from scene import *
def setup(sc,spp):
    reset();E=empty(HEADLOC,YAW);t=put('tongue',bronze('tongue',patina=.35,tint=(1.25,.80,.72),warm=.8,scale=1.6),E);t.is_holdout=True
    L=lantern_obj();lights();lamp('POINT',LANT,820,(1.0,.50,.155),'lantern',size=.24)
    for o in L.children:o.visible_camera=False
    x,t_,b=mat('water');b.inputs['Base Color'].default_value=(.93,.98,1,1);b.inputs['Roughness'].default_value=.04;b.inputs['IOR'].default_value=1.33;b.inputs['Transmission Weight'].default_value=1
    t_.put(b.inputs['Normal'],t_('Bump',0,None,Height=t_.noise(26,3,.5),Strength=.25,Distance=.02))
    frame(sc,206,745,370,1125);s=cycles(spp,False);s.render.film_transparent=True;s.cycles.max_bounces=8;s.cycles.sample_clamp_indirect=5;s.render.use_persistent_data=True;s.cycles.adaptive_threshold=.03
    vl=bpy.context.view_layer;vl.use_pass_normal=True;vl.cycles.denoising_store_passes=True;groups();im=s.render.image_settings;im.media_type='MULTI_LAYER_IMAGE';im.file_format='OPEN_EXR_MULTILAYER';im.color_depth='16'
    return E,x
def shoot(E,x,i,out):
    d=np.load(f'{HERE}/cache/w{i:03d}.npz');o=mkmesh('w',d['v'],d['f'],x);o.parent=E;bpy.context.scene.render.filepath=f'{HERE}/{out}';bpy.ops.render.render(write_still=True);me=o.data;bpy.data.objects.remove(o);bpy.data.meshes.remove(me)
if __name__=='__main__':
    a,b,sc,spp=int(sys.argv[1]),int(sys.argv[2]),float(sys.argv[3]),int(sys.argv[4]);E,x=setup(sc,spp);t=time.time()
    for i in range(a,b,int(sys.argv[5]) if len(sys.argv)>5 else 1):shoot(E,x,i,f'cache/r{i:03d}.exr')
    print('WATER',a,b,round(time.time()-t,1),flush=True)
