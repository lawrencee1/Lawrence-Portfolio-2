import bpy,numpy as np,sys,math,time
sys.path.insert(0,'.')
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def mkmesh(name,v,f,mat=None,smooth=True,attrs=None):
    me=bpy.data.meshes.new(name);v=np.asarray(v,np.float32);f=np.asarray(f,np.int32);k=f.shape[1]
    me.vertices.add(len(v));me.vertices.foreach_set('co',v.ravel())
    me.loops.add(f.size);me.loops.foreach_set('vertex_index',f.ravel())
    me.polygons.add(len(f));me.polygons.foreach_set('loop_start',np.arange(0,f.size,k,dtype=np.int32))
    me.polygons.foreach_set('use_smooth',np.full(len(f),smooth))
    me.update(calc_edges=True)
    for n,a in (attrs or {}).items():
        a=np.asarray(a,np.float32)
        if a.ndim==1:
            t=me.attributes.new(n,'FLOAT','POINT');t.data.foreach_set('value',a)
        else:
            t=me.attributes.new(n,'FLOAT_COLOR','POINT');c=np.ones((len(a),4),np.float32);c[:,:a.shape[1]]=a;t.data.foreach_set('color',c.ravel())
    o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o)
    if mat:me.materials.append(mat)
    return o
def camera(resx,resy,fovy=40.0):
    c=bpy.data.cameras.new('cam');o=bpy.data.objects.new('cam',c);bpy.context.scene.collection.objects.link(o)
    o.rotation_euler=(math.pi/2,0,0);c.sensor_fit='VERTICAL';c.angle=math.radians(fovy);c.clip_end=60000
    s=bpy.context.scene;s.camera=o;s.render.resolution_x=resx;s.render.resolution_y=resy
    return o
def cycles(spp,denoise=True):
    s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=spp;s.cycles.use_denoising=denoise
    s.cycles.use_adaptive_sampling=True;s.cycles.adaptive_threshold=.02
    s.render.threads_mode='AUTO';s.view_settings.view_transform='AgX'
    s.cycles.max_bounces=6
    return s
