"""Oilcloth raincoat: cut as a surface around the standing body, then draped by Blender's cloth solver while the body sits down."""
import sys;sys.path.insert(0,'.');sys.path.insert(0,'..')
from pose import *
from head_test import *
from skimage.measure import marching_cubes
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
FR=80;HOLD=50;LIFT=.62
def body_at(k):
    w,_=pose(V,SEATED,k);return np.stack([w[:,0],-w[:,2],w[:,1]],1)*.1+np.array([0,0,LIFT*(1-k)])
def smin(a,b,k):h=np.clip(.5+.5*(b-a)/k,0,1);return b*(1-h)+a*h-k*h*(1-h)
def cap(P,a,b,ra,rb):
    a,b=np.array(a),np.array(b);d=b-a;t=np.clip(((P-a)@d)/(d@d),0,1);return np.linalg.norm(P-a-t[...,None]*d,axis=-1)-(ra+(rb-ra)*t)
def cut(h=.016):
    P0=joints(V);j=lambda n:np.array([P0[BI[n]][0],-P0[BI[n]][2],P0[BI[n]][1]])*.1
    lo=np.array([-.95,-.42,-.80]);n=(np.array([1.90,.84,1.52])/h).astype(int);g=np.stack(np.meshgrid(*[lo[i]+np.arange(n[i])*h for i in range(3)],indexing='ij'),-1)
    x,y,z=g[...,0],g[...,1],g[...,2];nk=j('neck01');sh=j('upperarm01.L')[2]
    # body of the coat: ellipse that flares to the hem
    t=np.clip((sh+.05-z)/1.25,0,1);rx=.175+.05*np.clip(t*5,0,1)+.17*t**1.3;ry=.125+.045*np.clip(t*5,0,1)+.19*t**1.3;cy=.012
    q=np.sqrt((x/rx)**2+((y-cy)/ry)**2);tor=np.maximum((q-1)*np.minimum(rx,ry),z-(sh+.035-.16*np.abs(x)))
    d=smin(tor,cap(g,(0,nk[1]+.005,nk[2]-.06),(0,nk[1]-.012,nk[2]+.075),.098,.092),.05)
    for s in'LR':
        a,b,c=j('upperarm01.'+s),j('lowerarm01.'+s),j('wrist.'+s);a=a*np.array([.92,1,1]);d=smin(d,np.minimum(cap(g,a,b,.088,.080),cap(g,b,c+(c-b)*.05,.080,.082)),.045)
    v,f,_,_=marching_cubes(gaussian_filter(d,.8),0,spacing=(h,)*3);v+=lo
    c=v[f].mean(1);top=c[:,2]>nk[2]+.055;hem=c[:,2]<sh-1.13
    cuff=np.zeros(len(c),bool)
    for s in'LR':
        b,w=j('lowerarm01.'+s),j('wrist.'+s);u=(w-b)/np.linalg.norm(w-b);cuff|=((c-w)@u>-.012)&(np.linalg.norm(c-w,axis=1)<.16)
    slit=(np.abs(c[:,0])<h*.55)&(c[:,1]<0)&(c[:,2]<.02)
    f=f[~(top|hem|cuff|slit)];us=np.unique(f);m=np.full(len(v),-1);m[us]=np.arange(len(us));return v[us],m[f]
if __name__=='__main__':
    V=shape(KEEPER);reset();s=bpy.context.scene;Q,U,G=faces();q=Q[G==MATN.index('body')];us=np.unique(q);mp=np.full(len(V),-1);mp[us]=np.arange(len(us));q=mp[q]
    b0=body_at(0)[us];o=mkmesh('body',b0,q);v,f=cut();v=v+np.array([0,0,LIFT]);print('coat',len(v),len(f),'rest gap',np.percentile(cKDTree(b0).query(v)[0],[0,5,50]).round(3))
    o.shape_key_add(name='B')
    KS=[(i,min(1,i/FR)) for i in range(0,FR+1,5)]
    for i,k in KS[1:]:
        e=k*k*(3-2*k);sk=o.shape_key_add(name=f'k{i}');sk.data.foreach_set('co',body_at(e)[us].astype(np.float32).ravel())
        for fr,vl in((i-5,0),(i,1),(i+5,0 if i<FR else 1)):
            sk.value=vl;sk.keyframe_insert('value',frame=fr+1)
    o.modifiers.new('c','COLLISION');o.collision.thickness_outer=.006;o.collision.cloth_friction=5
    seat=body_at(1)[us][:,2].min();c=mkmesh('coat',v,f);m=c.modifiers.new('cloth','CLOTH');st=m.settings;st.quality=7;st.mass=.35;st.tension_stiffness=st.compression_stiffness=40;st.shear_stiffness=14;st.bending_stiffness=9;st.tension_damping=st.compression_damping=8;st.bending_damping=.6;st.air_damping=1.2
    cs=m.collision_settings;cs.collision_quality=3;cs.distance_min=.006;cs.use_self_collision=True;cs.self_distance_min=.003
    nk=v[:,2].max();vg=c.vertex_groups.new(name='pin');vg.add([int(i) for i in np.flatnonzero(v[:,2]>nk-.03)],0.0,'REPLACE')
    m.point_cache.frame_start=1;m.point_cache.frame_end=FR+HOLD;s.frame_end=FR+HOLD
    gp=.012;gz=np.load('cache/seat.npy') if os.path.exists('cache/seat.npy') else None
    bpy.ops.mesh.primitive_plane_add(size=6,location=(0,0,-.29));bpy.context.object.modifiers.new('c','COLLISION');bpy.context.object.collision.cloth_friction=8
    t=time.time()
    for fr in range(1,FR+HOLD+1):
        s.frame_set(fr)
        if fr%15==0 or fr==FR+HOLD:
            dg=bpy.context.evaluated_depsgraph_get();me=c.evaluated_get(dg).to_mesh();a=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',a);a=a.reshape(-1,3);print(fr,round(time.time()-t,1),a.min(0).round(2),a.max(0).round(2),flush=True)
    np.savez('mesh/coat0.npz',v=a,f=f,rest=v);_,MM=pose(V,SEATED,1);np.savez('mesh/body.npz',v=body_at(1),v0=body_at(0),us=us,q=q,head=MM[BI['head']],hp=joints(V)[BI['head']])
