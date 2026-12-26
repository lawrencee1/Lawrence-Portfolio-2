"""City behind the footage, one light group at a time.  wcity.py PCT SPP OUT"""
import sys;from wscene import *
import extras as X;from proj import *
pct,spp,out=float(sys.argv[1]),int(sys.argv[2]),sys.argv[3]
reset();city('mesh/cityA.npz');city('mesh/cityB.npz',False);citylights();s=bpy.context.scene
def quads(nm,Q,cols,g):o=mkmesh(nm,np.array(Q,float).reshape(-1,3),np.arange(4*len(Q)).reshape(-1,4),lightmat('lights'),smooth=False,attrs={'mask':np.repeat(np.array(cols,float),4,0)});o.lightgroup=g;return o
for i,g in enumerate(GN):quads('sg'+g,[q for q,_ in X.SIGN[i::4]],[c for _,c in X.SIGN[i::4]],g)
x,t,b=mat('led');b.inputs['Base Color'].default_value=(0,0,0,1);b.inputs['Emission Color'].default_value=(1,1,1,1);b.inputs['Emission Strength'].default_value=5.;at=t.n.new('ShaderNodeAttribute');at.attribute_name='mask';ao=t.n.new('ShaderNodeOutputAOV');ao.aov_name='led';t.put(ao.inputs[0],at.outputs[0])
uv=np.array([[0,0],[1,0],[1,1],[0,1]],float);o=mkmesh('leds',np.array([q for q,_ in X.LED],float).reshape(-1,3),np.arange(4*len(X.LED)).reshape(-1,4),x,smooth=False,attrs={'mask':np.concatenate([np.c_[uv,np.full(4,i/32.),np.ones(4)] for _,i in X.LED])});o.lightgroup='led'
v,f,lq=X.bridge();mkmesh('bridge',v,f,simple('steel',(.16,.17,.19),.5,coat=.5),smooth=False);quads('brl',[q for q,_ in lq],[c for _,c in lq],'city')
W_=X.WHEEL;d_=-W_['c']/np.linalg.norm(W_['c']);n_=np.array([-d_[1],d_[0]])
for sg in(-1,1):
    for k in(-1,1):
        a=np.array([*(W_['c']+n_*70*sg-d_*20*k),X.G]);e=np.array([*W_['c'],W_['z']]);from sdf import tube
        vv,ff=tube(np.stack([a,e]),4.2,8);mkmesh('leg',vv,ff,bpy.data.materials['steel'])
c=s.camera or camera(100,100);c.location=(0,0,0);c.rotation_euler=(math.pi/2,0,0);c.data.type='PANO';c.data.panorama_type='CENTRAL_CYLINDRICAL';c.data.clip_end=60000
c.data.central_cylindrical_range_u_min,c.data.central_cylindrical_range_u_max=float(ang(RCY[0])),float(ang(RCY[2]));c.data.central_cylindrical_range_v_min,c.data.central_cylindrical_range_v_max=(640-RCY[3])/F,(640-RCY[1])/F;c.data.central_cylindrical_radius=1.
r=s.render;DN=2160/1160;r.resolution_x=int((ang(RCY[2])-ang(RCY[0]))*K0*DN);r.resolution_y=int((RCY[3]-RCY[1])/F*F0*DN);r.resolution_percentage=int(pct);r.use_border=False;r.film_transparent=True;cycles(spp,False);s.cycles.adaptive_threshold=.010;s.cycles.max_bounces=5;s.cycles.sample_clamp_indirect=6
vl=bpy.context.view_layer
for n in('wid','led'):q=vl.aovs.add();q.name=n;q.type='COLOR'
for g in('sky','city','bolt','led')+GN:
    if g not in [q.name for q in vl.lightgroups]:vl.lightgroups.add(name=g)
vl.use_pass_z=True;vl.use_pass_normal=True;vl.cycles.denoising_store_passes=True;im=r.image_settings
try:im.media_type='MULTI_LAYER_IMAGE'
except Exception:pass
im.file_format='OPEN_EXR_MULTILAYER';im.color_depth='16';r.filepath=os.path.abspath(out);t=time.time();print('size',r.resolution_x,r.resolution_y,'screens',len(X.LED),'signs',len(X.SIGN),flush=True);bpy.ops.render.render(write_still=True);print('DONE',round(time.time()-t,1),flush=True)
