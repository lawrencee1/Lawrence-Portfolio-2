"""Wet silver hair, brows and lashes for the Lampkeeper, grown strand by strand."""
import numpy as np
from scipy.spatial import cKDTree
def tri_sample(p,q,n,rng,w=None):
    t=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]);a,b,c=p[t[:,0]],p[t[:,1]],p[t[:,2]];N=np.cross(b-a,c-a);A=np.linalg.norm(N,axis=1)
    pr=A*(1 if w is None else np.concatenate([w,w]));i=rng.choice(len(t),n,p=pr/pr.sum());r=np.sqrt(rng.random(n));s=rng.random(n)
    return a[i]*(1-r)[:,None]+b[i]*(r*(1-s))[:,None]+c[i]*(r*s)[:,None],N[i]/np.maximum(A[i],1e-12)[:,None]
def scalp(p,q,eye):
    """hairline from temple to nape, clear of the face and ears (head space, metres from the eye line)"""
    c=p[q].mean(1)-eye;x,y,z=c[:,0],c[:,1],c[:,2];ax=np.abs(x)
    line=np.interp(y,[-.03,.00,.025,.045,.060,.075,.095,.125,.20],[.070,.060,.046,.030,.022,.012,-.030,-.062,-.075]);line=line+.006*np.cos(np.clip(ax/.045,0,1)*np.pi)*(y<.01)
    ear=(ax>.060)&(y>.050)&(y<.098)&(z<.022)&(z>-.060)&(ax>.0745);return (z>line)&~ear
def grow(p,q,eye,n=70000,seg=26,seed=7,wind=(.55,.12,0.05),down=(0,0,-1.)):
    r=np.random.default_rng(seed);m=scalp(p,q,eye);R,N=tri_sample(p,q[m],n,r);R=R+0*N;edge=cKDTree(p[np.unique(q[~m])]).query(R)[0];keep=r.random(n)<np.clip((edge-.001)/.011,.05,1);R,N=R[keep],N[keep];n=len(R);tree=cKDTree(p);nv=np.zeros_like(p);t=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]);fn=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]])
    for k in range(3):np.add.at(nv,t[:,k],fn)
    nv/=np.maximum(np.linalg.norm(nv,axis=1,keepdims=True),1e-12)
    gi=r.choice(n,900,replace=False);_,cl=cKDTree(R[gi]).query(R);c=R-eye          # 900 wet locks
    L=.20+.10*r.random(900)[cl]+.02*r.random(n);front=(c[:,1]<.02);loose=(r.random(900)<.10)[cl]&front;L=np.where(loose,.15,L)
    d=N*.55+np.stack([.25*np.sign(c[:,0])*(np.abs(c[:,0])>.012),np.full(n,1.0),np.full(n,.10)],1);d[loose]=N[loose]*.6+np.stack([.7*np.sign(c[loose,0]+1e-6),-.25*np.ones(loose.sum()),-.6*np.ones(loose.sum())],1)
    d/=np.linalg.norm(d,axis=1,keepdims=True);P=np.empty((n,seg,3));P[:,0]=R;h=L/(seg-1);W=np.asarray(wind);ph=r.random((900,3))[cl]*6.28;x=R.copy()
    for k in range(1,seg):
        s=k/(seg-1);g=np.asarray(down)*(.10+.26*s)+W*(.02+.20*s**1.5);curl=.10*np.stack([np.sin(ph[:,0]+s*7),np.sin(ph[:,1]+s*6),np.sin(ph[:,2]+s*8)],1)*s
        d=d+g+curl;d/=np.linalg.norm(d,axis=1,keepdims=True);x=x+d*h[:,None]
        ds,i=tree.query(x);o=((x-p[i])*nv[i]).sum(1);need=.0035+.010*np.minimum(1,s*4)*(1-.5*s);f=np.clip(need-o,0,.03)*(ds<.05);x=x+nv[i]*f[:,None];P[:,k]=x
    # wet clumping: strands close up on their lock towards the tip
    s=np.linspace(0,1,seg)[None,:,None];k=np.clip(s*1.5,0,1)**.8*.86;G=P[gi][cl];off=r.normal(size=(n,1,3))*.0016;P=P*(1-k)+(G+off*(1-.6*s))*k
    P[:,0]=R;return P,np.concatenate([np.full((n,1),1.0),np.repeat((1-.75*np.linspace(0,1,seg)[1:]**2)[None],n,0)],1)*.000050*(.8+.4*r.random((n,1)))
def brows(p,q,eye,n=620,seg=7,seed=3):
    r=np.random.default_rng(seed);tree=cKDTree(p);out=[]
    for s in(1,-1):
        u=r.random(n)**.9;v=r.normal(size=n)*.35;cx=.013+.040*u;cz=.0165+.0075*np.sin(np.clip(u*1.25,0,1)*np.pi*.62)-.004*u**3+v*.0042*(1.15-.8*u);a=np.stack([s*cx,np.full(n,-.05),cz],1)+eye
        for _ in range(10):
            dd,i=tree.query(a,k=6);w=1/(dd+1e-5)**2;w/=w.sum(1,keepdims=True);a[:,1]=(p[i,1]*w).sum(1)-.0004
        d=np.stack([s*(.60+.6*u),-.10+.55*u,.70-1.15*u+r.normal(size=n)*.18],1);d/=np.linalg.norm(d,axis=1,keepdims=True);t=np.linspace(0,1,seg)[None,:,None];L=(.0075+.003*r.random(n))[:,None,None]
        out.append(a[:,None]+d[:,None]*t*L+np.array([0,.0,-.0016])*t**2)
    P=np.concatenate(out);return P,np.repeat((1-.85*np.linspace(0,1,seg))[None],len(P),0)*.00006
def to_curves(name,P,R,mat):
    import bpy
    n,s=P.shape[:2];c=bpy.data.hair_curves.new(name);c.add_curves([s]*n);c.attributes['position'].data.foreach_set('vector',P.astype(np.float32).ravel())
    a=c.attributes.get('radius') or c.attributes.new('radius','FLOAT','POINT');a.data.foreach_set('value',R.astype(np.float32).ravel());o=bpy.data.objects.new(name,c);bpy.context.scene.collection.objects.link(o);c.materials.append(mat);return o
def hairmat(name,col,rough=.22,coat=.5):
    import bpy
    x=bpy.data.materials.new(name)
    if x.node_tree is None:x.use_nodes=True
    t=x.node_tree;t.nodes.clear();b=t.nodes.new('ShaderNodeBsdfHairPrincipled');o=t.nodes.new('ShaderNodeOutputMaterial');t.links.new(b.outputs[0],o.inputs[0]);b.parametrization='COLOR'
    for i in b.inputs:
        if i.name=='Color' and i.enabled:i.default_value=(*col,1)
        if i.name=='Roughness':i.default_value=rough
        if i.name=='Radial Roughness':i.default_value=.32
        if i.name=='Coat':i.default_value=coat
        if i.name=='Random Color':i.default_value=.35
    return x
