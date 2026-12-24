import sys
from cityscene import *
mode=sys.argv[1];pct=float(sys.argv[2]);win=[float(q) for q in sys.argv[3].split(',')];spp=int(sys.argv[4]);out=sys.argv[5]
reset();s=bpy.context.scene;dof=None
if mode=='city':city();citylights()
else:
    if mode=='col':colossus();lights()
    if mode=='refl':
        colossus();lantern_obj();lights()
        for o in list(bpy.data.objects):
            if o.name.startswith(('hand','stay')):bpy.data.objects.remove(o)
    if mode=='lan':
        lantern_obj();lights();lamp('POINT',LANT,1,(1,.5,.15),'lantern',size=.02)
frame(pct,*win)
if mode=='refl':s.camera.location=(0,0,2*(HANDLOC[2]-.07))
cycles(spp,False);s.cycles.adaptive_threshold=.012;s.render.film_transparent=True;s.cycles.max_bounces=5 if mode!='lan' else 12
s.cycles.sample_clamp_indirect=6;s.render.use_persistent_data=False
vl=bpy.context.view_layer;vl.use_pass_z=True;vl.use_pass_normal=True;vl.cycles.denoising_store_passes=True;groups()
if mode=='city':
    c=s.camera.data;c.dof.use_dof=True;c.dof.focus_distance=900;c.dof.aperture_fstop=.02
    c.dof.use_dof=False
im=s.render.image_settings
try:im.media_type='MULTI_LAYER_IMAGE'
except Exception as e:print(e)
im.file_format='OPEN_EXR_MULTILAYER';im.color_depth='16'
s.render.filepath=f'{HERE}/out/{out}.exr';t=time.time();bpy.ops.render.render(write_still=True);print('DONE',mode,round(time.time()-t,1),flush=True)
