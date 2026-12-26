"""Final light layers. plates.py MODE SPP PCT  (2560x1440 at 100)"""
import sys;sys.path.insert(0,'.');sys.path.insert(0,'..')
mode,spp,pct=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
if mode=='city':
    from cityscene import *
    from mathutils import Vector
    from stagecam import CAM
    reset();city();citylights()
else:
    from stage import *
    HE,E=stage(90000,fig=mode in('all','refl','figure'));rm=lambda f:[bpy.data.objects.remove(o) for o in list(bpy.data.objects) if f(o)]
    bpy.context.view_layer.update();lan=lambda o:o.name.startswith(('lan_','Sphere')) and o.parent and o.parent.parent==E and abs(o.parent.scale[0]-.52)<1e-3
    if mode in('all','set','figure'):rm(lan);rm(lambda o:o.name.startswith('pool'))
    if mode=='lantern':rm(lambda o:o.type in('MESH','CURVES') and not lan(o))
    if mode=='refl':rm(lambda o:o.name.startswith(('pool','hand')))
s=bpy.context.scene;c=s.camera or camera(2560,1440);L,A=Vector(CAM['loc']),Vector(CAM['at']);c.location=L;c.rotation_euler=(A-L).to_track_quat('-Z','Y').to_euler();c.data.sensor_fit='HORIZONTAL';c.data.angle=math.radians(CAM['fov']*1.35);c.data.clip_end=60000
if mode=='refl':
    # look up through the water: mirror the whole set in the plane of the pool
    zz=HANDLOC[2]+POOLZ;root=bpy.data.objects.new('mir',None);s.collection.objects.link(root);root.scale=(1,1,-1);root.location=(0,0,2*zz)
    for o in list(bpy.data.objects):
        if o.parent is None and o is not root and o is not c and not(o.type=='LIGHT' and o.data.type=='SUN'):o.parent=root
r=s.render;r.resolution_x,r.resolution_y=2560,1440;r.resolution_percentage=pct;r.use_border=False
if mode=='refl':r.resolution_y=2880;c.data.shift_y=-720/2560      # same view, continued below the frame so ripples can catch the lantern

if mode=='figure':r.use_border=r.use_crop_to_border=True;r.border_min_x,r.border_max_x=920/2560,1580/2560;r.border_min_y,r.border_max_y=0.,1-860/1440
cycles(spp,False);s.cycles.adaptive_threshold=.012;r.film_transparent=True;s.cycles.max_bounces=6;s.cycles.sample_clamp_indirect=6
vl=bpy.context.view_layer;vl.use_pass_z=True;vl.use_pass_normal=True;vl.use_pass_object_index=True;vl.cycles.denoising_store_passes=True;groups()
KP=('kbody','coat','hair','brows','lash','trousers','boots')
for o in bpy.data.objects:
    if o.name.split('.')[0] in KP or any(m and m.name.startswith(('eye','brass')) for m in (o.data.materials if o.type in('MESH','CURVES') else [])):o.pass_index=1
im=r.image_settings
try:im.media_type='MULTI_LAYER_IMAGE'
except Exception:pass
im.file_format='OPEN_EXR_MULTILAYER';im.color_depth='16';r.filepath=os.path.abspath(f'out/L_{mode}.exr');t=time.time();bpy.ops.render.render(write_still=True);print('DONE',mode,round(time.time()-t,1),flush=True)
