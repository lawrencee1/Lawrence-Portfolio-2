import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kings import *
def setup(w,h,samples,path,look='AgX - Medium High Contrast',exposure=0):
    s=bpy.context.scene;s.render.engine='CYCLES';c=s.cycles;c.samples=samples;c.use_adaptive_sampling=True;c.adaptive_threshold=.03;c.use_denoising=True;c.max_bounces=6;c.diffuse_bounces=3;c.glossy_bounces=3;c.transparent_max_bounces=6;c.caustics_reflective=False;c.caustics_refractive=False;c.sample_clamp_indirect=6
    s.render.resolution_x=w;s.render.resolution_y=h;s.render.filepath=path;s.view_settings.view_transform='AgX'
    try:s.view_settings.look=look
    except Exception as e:print(e)
    s.view_settings.exposure=exposure;s.render.use_persistent_data=True
def camera(loc,target,lens=50,fstop=None,focus=None):
    c=bpy.data.cameras.new('c');c.lens=lens;o=bpy.data.objects.new('c',c);bpy.context.scene.collection.objects.link(o);o.location=loc;d=Vector(target)-Vector(loc);o.rotation_euler=d.to_track_quat('-Z','Y').to_euler();c.clip_end=2000
    if fstop:c.dof.use_dof=True;c.dof.aperture_fstop=fstop;c.dof.focus_distance=(Vector(focus or target)-Vector(loc)).length
    bpy.context.scene.camera=o;return o
def area(loc,target,size,power,color='#ffffff'):
    l=bpy.data.lights.new('a','AREA');l.size=size;l.energy=power;l.color=srgb(color)[:3];o=bpy.data.objects.new('a',l);o.location=loc;o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler();bpy.context.scene.collection.objects.link(o)
def world(c='#8fa3b5',s=1):
    w=bpy.data.worlds.new('w');bpy.context.scene.world=w;w.use_nodes=True;b=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND');b.inputs[0].default_value=srgb(c);b.inputs[1].default_value=s
if __name__=='__main__':
    import time
    reset();W,H,sm,out=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
    world('#9fb0c0',.55);setup(W,H,sm,out)
    g=mat('floor','#6d6a63',rough=.6);cyl(g,30,30,.02,(0,0,-.01),bevel=0)
    suntzu(loc=(-3.0,0,0),rz=.18);genghis(loc=(-1.0,0,0),rz=.06);alexander(loc=(1.05,0,0),rz=-.06);napoleon(loc=(3.0,0,0),rz=-.18)
    area((-5,-6,7),(0,0,1),4,900,'#fff0d8');area((6,-3,4),(0,0,1),5,260,'#cfe0ff');area((0,6,6),(0,0,1.5),5,700,'#ffffff')
    camera((0,-11.5,1.9),(0,0,1.22),lens=58)
    t=time.time();bpy.ops.render.render(write_still=True);print('t',time.time()-t)
