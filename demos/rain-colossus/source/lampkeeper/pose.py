"""Pose the shaped body with the default rig (linear blend skinning, joints recomputed from the shaped mesh)."""
from human import *
from scipy.spatial.transform import Rotation as Rt
B=J['bones'];BN=[b['name'] for b in B];BI={n:i for i,n in enumerate(BN)};PAR=[b['parent'] for b in B];JP=J['metadata']['joint_pos_idxs']
SI=np.array(J['skinIndices']).reshape(-1,4);SW=np.array(J['skinWeights'],float).reshape(-1,4);SW/=np.maximum(SW.sum(1,keepdims=True),1e-9)
# the weights name each bone's start marker ('head____head'); the bone that carries the rotation is the one without the suffix
SI=np.array([BI.get(n[:-8],i) if n.endswith('____head') else i for i,n in enumerate(BN)])[SI]
ORDER=[];_seen=set()
def _visit(i):
    if i in _seen:return
    if PAR[i]>=0:_visit(PAR[i])
    _seen.add(i);ORDER.append(i)
for _i in range(len(B)):_visit(_i)
def eul(x=0,y=0,z=0):return Rt.from_euler('xyz',[x,y,z],degrees=True)
SEATED={'root':eul(-14,0,0),'spine05':eul(8),'spine04':eul(6,2,0),'spine03':eul(5,2,0),'spine02':eul(4,3,0),'spine01':eul(3,3,0),'neck01':eul(-2,3,0),'neck02':eul(-4,4,0),'head':eul(-11,7,2),
 'upperleg01.R':eul(-104,-4,-10),'lowerleg01.R':eul(112,0,0),'foot.R':eul(4,0,0),'upperleg01.L':eul(-66,10,13),'lowerleg01.L':eul(30,0,0),'foot.L':eul(8,0,0),
 'clavicle.R':eul(0,-4,0),'shoulder01.R':eul(-4,-6,0),'upperarm01.R':eul(-46,14,50),'lowerarm01.R':eul(-16,40,0),'wrist.R':eul(30,0,0),
 'shoulder01.L':eul(0,4,0),'upperarm01.L':eul(26,10,-22),'lowerarm01.L':eul(-10,14,6),'wrist.L':eul(-34,0,0),
 **{f'finger{f}-{k}.R':eul(24 if k>1 else 14,0,0) for f in(2,3,4,5) for k in(1,2,3)},**{f'finger{f}-{k}.L':eul(8,0,0) for f in(2,3,4,5) for k in(2,3)}}
def joints(v):
    P=np.zeros((len(B),3))
    for i in ORDER:
        n=BN[i]
        k=n if n in JP else n+'____head'
        if k in JP:P[i]=v[JP[k]].mean(0)
        elif PAR[i]>=0:P[i]=P[PAR[i]]
    return P
def pose(v,R,blend=1.0):
    P=joints(v);M=np.zeros((len(B),4,4))
    for i in ORDER:
        n=BN[i]
        L=np.eye(4);r=R.get(n)
        if r is not None:L[:3,:3]=Rt.from_rotvec(r.as_rotvec()*blend).as_matrix()
        pa=PAR[i];L[:3,3]=P[i]-(P[pa] if pa>=0 else 0);M[i]=(M[pa] if pa>=0 else np.eye(4))@L
    A=M.copy();A[:,:3,3]-=np.einsum('nij,nj->ni',M[:,:3,:3],P);vh=np.concatenate([v,np.ones((len(v),1))],1)
    return np.einsum('nk,nkij,nj->ni',SW,A[SI][:,:,:3,:],vh),M
if __name__=='__main__':
    import sys;sys.path.insert(0,'.');sys.path.insert(0,'..')
    from head_test import *
    v=shape(KEEPER);reset();Q,U,G=faces();q=Q[G==MATN.index('body')];used=np.unique(q);mp=np.full(len(v),-1);mp[used]=np.arange(len(used))
    w,_=pose(v,SEATED);p=np.stack([w[:,0],-w[:,2],w[:,1]],1)*.1;b=p[used];print('bounds',b.min(0).round(2),b.max(0).round(2))
    for n in('foot.L','foot.R','wrist.L','wrist.R','head','root'):print(n,(np.stack([w[:,0],-w[:,2],w[:,1]],1)*.1)[JP[n+'____head']].mean(0).round(2))
    o=mkmesh('body',b,mp[q],simple('clay',(.5,.42,.36),.6));m=o.modifiers.new('s','SUBSURF');m.levels=m.render_levels=1
    c0=(b.min(0)+b.max(0))/2;world(k=1.6);lamp('SUN',(0,0,0),3,(1,.95,.9),'sky',rot=aim((.5,.7,-.8)),ang=.2);s=bpy.context.scene;cam=camera(480,480,30);cycles(12,True);s.view_settings.exposure=.4;s.render.image_settings.file_format='PNG'
    for i,a in enumerate((0,50,-50,90)):
        r=math.radians(a);L=Vector(c0)+Vector((math.sin(r)*3.0,-math.cos(r)*3.0,.25));cam.location=L;cam.rotation_euler=(Vector(c0)-L).to_track_quat('-Z','Y').to_euler();s.render.filepath=os.path.abspath(f'out/p{i}.png');bpy.ops.render.render(write_still=True)
