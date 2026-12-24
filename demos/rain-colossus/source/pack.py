"""Denoise every light pass and pack the plates the page uses."""
import numpy as np,cv2,json,os,sys,math
from PIL import Image
from scipy.ndimage import distance_transform_edt,label,zoom,gaussian_filter
import oidn
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../plates');F=1758.
HAND=(-1.25,16.6,-5.22);HA=math.radians(-4.0);ZW=HAND[2]-.07;SIM=(-1.5,-1.65,3.5,3.2)
RC=(-660,0,800,1280);PC=(-100,0,740,1280);RCI=(-660,560,1615,1280);PCI=(-100,560,740,1280);RS=(-660,-300,1615,780);PS=(-100,-300,740,780)
RP=(-60,1120,460,1290);RR=(-150,-180,600,460);RL=(258,866,370,1058);SC=1.5
enc=lambda x,s:np.clip(x/s,0,1)**(1/2.4)
u8=lambda x:(np.clip(x,0,1)*255+.5).astype(np.uint8)
lum=lambda x:x@np.array([.2126,.7152,.0722],np.float32)
def save(name,img,q=88,sub=2,png=False):
    if img.ndim==2:im=Image.fromarray(u8(img),'L')
    else:im=Image.fromarray(u8(img),'RGB')
    fn=f'{name}.'+('png' if png else 'jpg');im.save(f'{OUT}/{fn}',**(dict(optimize=True) if png else dict(quality=q,subsampling=sub,optimize=True,progressive=False)));return fn
def crop(img,full,r,s):
    a,b,c,d=[int(round(v)) for v in((r[0]-full[0])*s,(r[1]-full[1])*s,(r[2]-full[0])*s,(r[3]-full[1])*s)];return img[b:d,a:c]
def cached(p,groups=('sky','city','lantern','eye','bolt')):
    c=f'out/{p}_dn.npz'
    if not os.path.exists(c) or os.path.getmtime(c)<os.path.getmtime(f'out/{p}.exr'):np.savez(c,**{k:v.astype(np.float32) for k,v in oidn.denoise(f'out/{p}.exr',groups).items()})
    return dict(np.load(c))
META=json.load(open(f'{OUT}/meta.json')) if os.path.exists(f'{OUT}/meta.json') else {'w':{'file':{}},'p':{'file':{}},'scene':{}}
def reg(key,fn,sets='wp'):
    for s in sets:META[s]['file'][key]=fn
def colossus():
    d=cached('col');a=d['alpha'];dep=d['depth'].copy();H,W=a.shape;sc=W/(RC[2]-RC[0])
    bad=(a<.5)|(dep>60);idx=distance_transform_edt(bad,return_distances=False,return_indices=True);dep=dep[idx[0],idx[1]];n=d['normal'][idx[0],idx[1]]
    g=np.clip((dep-13)/17,0,1);n=n/np.maximum(np.linalg.norm(n,axis=2,keepdims=True),1e-4)
    ns=cv2.GaussianBlur(n,(0,0),1.2);up=np.clip((ns[...,2]-.12)/.55,0,1)*(a>.5)
    da=np.stack([a,g,up],-1)
    # soften the depth only inside surfaces, never across silhouettes
    im=dict(cs=(enc(d['sky'],3),95,0),cc=(enc(d['city'],3),94,0),cl=(enc(d['lantern'],8),95,0),ce=(np.stack([enc(lum(d['eye']),8),enc(lum(d['bolt']),6),a*0],-1),93,0),nrm=(n*.5+.5,91,0))
    for s,r in(('w',RC),('p',PC)):
        META[s]['col']=[*r]
        for k,(v,q,sb) in im.items():reg(k,save(f'{s}_{k}',crop(v,RC,r,sc),q,sb),s)
        c=crop(da,RC,r,sc);c=(np.clip(c,0,1)*255).round();c[...,2]=(c[...,2]/16).round()*16;reg('da',save(f'{s}_da',c/255.,png=True),s)
        # which way water runs, on a coarse grid the page can read
        k=4;nn=cv2.resize(crop(n,RC,r,sc),None,fx=1/k,fy=1/k,interpolation=cv2.INTER_AREA);nn/=np.maximum(np.linalg.norm(nn,axis=2,keepdims=True),1e-4);aa=cv2.resize(crop(a,RC,r,sc),None,fx=1/k,fy=1/k,interpolation=cv2.INTER_AREA);gg=cv2.resize(crop(g,RC,r,sc).astype(np.float32),None,fx=1/k,fy=1/k,interpolation=cv2.INTER_NEAREST)
        gx=nn[...,2]*nn[...,0];gz=-1+nn[...,2]**2;fl=np.stack([gx*.5+.5,-gz*.5+.5,np.where(aa>.6,(10+245*gg)/255,0)],-1);reg('flow',save(f'{s}_flow',fl,png=True),s)
        rng=np.random.default_rng(5);A=crop(a,RC,r,sc)>.9;D=crop(dep,RC,r,sc);U=crop(ns[...,2],RC,r,sc)
        def pick(w,m):
            w=w.ravel().astype(np.float64);i=rng.choice(w.size,m,p=w/w.sum(),replace=False);y,x=np.unravel_index(i,A.shape);o=np.stack([x/sc+r[0],y/sc+r[1],D[y,x]],1);return [round(float(q),2) for q in o.ravel()]
        META[s]['splash']=pick(A*np.clip(U-.25,0,1)*(D/18)**2,1500 if s=='p' else 2600)
        META[s]['beads']=pick(A*np.clip(1-abs(U),.05,1),900)
        # places where water lets go: overhanging edges with air underneath
        sh=np.roll(crop(a,RC,r,sc),-6,0);ds=np.roll(D,-6,0);edge=A&((sh<.1)|(ds-D>.5))&(U<.25);edge[-20:]=0;META[s]['drips']=pick(edge.astype(float),500)
    # the pool in the palm
    x0,y0,x1,y1=RP;yy,xx=np.mgrid[0:int((y1-y0)*SC),0:int((x1-x0)*SC)].astype(np.float32);px=x0+(xx+.5)/SC;py=y0+(yy+.5)/SC;Y=ZW*F/(640-py);X=(px-315)/F*Y
    lx,ly=X-HAND[0],Y-HAND[1];c,s=math.cos(-HA),math.sin(-HA);lx,ly=c*lx-s*ly,s*lx+c*ly
    from hand import ev
    N=256;h=3.5/N;xs=SIM[0]+(np.arange(N)+.5)*SIM[2]/N;ys=SIM[1]+(np.arange(N)+.5)*SIM[3]/N
    f=ev(0,np.array([SIM[0],SIM[1],-.075]),SIM[2]/N,N,N,1)[:,:,0].T   # rows = y (cells a touch non-square; fine for a mask)
    f=cv2.resize(ev(0,np.array([SIM[0],SIM[1],-.075]),.0125,int(SIM[2]/.0125),int(SIM[3]/.0125),1)[:,:,0].T,(N,N),interpolation=cv2.INTER_AREA)
    L,_=label(f>0);keep=L==L[int((0-SIM[1])/SIM[3]*N),int((0-SIM[0])/SIM[2]*N)];sd=np.where(keep,f,-abs(f)-.001);print('pool area',keep.mean()*SIM[2]*SIM[3])
    shape=np.clip(sd/.03*.5+.35,0,1)*keep;reg('shape',save('shape',shape,png=True))
    m=cv2.remap(shape.astype(np.float32),(lx-SIM[0])/SIM[2]*N-.5,(ly-SIM[1])/SIM[3]*N-.5,cv2.INTER_LINEAR,borderValue=0)
    if y1>1280:pad=int((y1-1280)*SC)
    dd=crop(np.pad(dep,((0,40),(0,0)),mode='edge'),RC,RP,sc);dd=cv2.resize(dd,(m.shape[1],m.shape[0]),interpolation=cv2.INTER_NEAREST);front=dd<Y-.05;m=np.where(front,0,m);th=np.clip((dd-Y)*(py-640)/F,0,.6);th=cv2.GaussianBlur(th,(0,0),2)
    reg('pool',save('pool',np.stack([m,th/.6,m*0],-1),png=True));print('pool px',(m>.5).sum(),'rows',np.where((m>.5).any(1))[0][[0,-1]]/SC+y0)
def city():
    d=cached('city',('sky','city','bolt'));a=d['alpha'];b=d['sky']+d['city'];sc=a.shape[1]/(RCI[2]-RCI[0]);dep=np.where(a>.4,d['depth'],16000)
    f=np.clip((dep-1400)/3000,0,1)[...,None];f=cv2.GaussianBlur(f*f*(3-2*f),(0,0),2)[...,None];b=b*(1-f)+(cv2.GaussianBlur(b,(0,0),1.5)*.6+cv2.GaussianBlur(b,(0,0),4)*.4)*f   # rain softens distant lights
    x=np.stack([enc(lum(d['bolt']),5),np.log(np.clip(dep,300,20000)/300)/4.3,a],-1);gl=cv2.GaussianBlur(np.minimum(d['city'],8),(0,0),26*sc)*.6+cv2.GaussianBlur(np.minimum(d['city'],8),(0,0),80*sc)*.6
    for s,r in(('w',RCI),('p',PCI)):
        META[s]['city']=[*r];reg('city',save(f'{s}_city',crop(enc(b,8),RCI,r,sc),88,0),s);reg('cityx',save(f'{s}_cityx',crop(x,RCI,r,sc),90,0),s);g=crop(enc(gl,5),RCI,r,sc);reg('glow',save(f'{s}_glow',cv2.resize(g,None,fx=.1,fy=.1,interpolation=cv2.INTER_AREA),95,0),s)
def sky():
    z=np.load('out/sky.npz');k=z['sky'].astype(np.float32);c=z['cloud'].astype(np.float32);sc=k.shape[1]/(RS[2]-RS[0])
    for s,r in(('w',RS),('p',PS)):
        META[s]['sky']=[*r];reg('sky',save(f'{s}_sky',crop(enc(k,4),RS,r,sc),90,0),s);reg('cloud',save(f'{s}_cloud',crop(enc(c[...,:3],3),RS,r,sc),90,0),s);l=lum(c[...,:3]);aux=np.stack([c[...,3],np.clip(l/.35,0,1),l*0],-1);reg('aux',save(f'{s}_aux',cv2.resize(crop(aux,RS,r,sc),None,fx=.6,fy=.6,interpolation=cv2.INTER_AREA),90,0),s)
def small():
    d=cached('lan',('sky','city','lantern','bolt'));reg('lane',save('lane',enc(d['lantern'],12),92,0));reg('lana',save('lana',np.stack([enc(lum(d['sky']*1.4+d['city']),2),enc(lum(d['bolt']),3),d['alpha']],-1),png=True))
    d=cached('refl');v=d['sky']*1.4+d['city']+d['lantern']+d['eye']*.6;reg('refl',save('refl',enc(v,10),90,0));reg('refla',save('refla',d['alpha'],92))
    for s in'wp':META[s]['refl']=[*RR];META[s]['pool']=[*RP]
def shutter(f,lip,ppm,t=1/50):
    """Vertical motion blur for free fall: the lower the water, the faster it moves and the longer the streak."""
    h,w,c=f.shape;y=np.arange(h)[:,None];v=np.sqrt(np.maximum(y-lip[None],0)/ppm*2*9.81+.5);L=np.maximum(v*t*ppm,1.)
    S=np.concatenate([np.zeros((1,w,c)),np.cumsum(f.astype(np.float64),0)]);X=np.arange(w)[None]
    def at(q):
        q=np.clip(q,0,h);i=np.minimum(q.astype(int),h-1);k=(q-i)[...,None];return S[i,X]*(1-k)+S[i+1,X]*k
    a,b=np.clip(y+.5-L/2,0,h),np.clip(y+.5+L/2,0,h);return((at(b)-at(a))/np.maximum(b-a,1e-3)[...,None]).astype(np.float32)
def spill():
    N=48;X=8;fr=[];rc=(206,745,370,1125)
    for i in range(N+X):
        c=f'cache/r{i:03d}.npy'
        if not os.path.exists(c):
            d=oidn.denoise(f'cache/r{i:03d}.exr',('sky','city','lantern'));a=d['alpha'];np.save(c,np.concatenate([np.stack([enc(lum(d['lantern']),8),enc(lum(d['sky'])*1.3+lum(d['city'])*.6,3),a*0],-1),d['normal'][...,[0]]*.5*a[...,None]+.5,d['normal'][...,[2]]*.5*a[...,None]+.5,a[...,None]],-1).astype(np.float16))
        fr.append(np.load(c).astype(np.float32))
    h,w=fr[0].shape[:2];d=cached('col');sc=d['alpha'].shape[1]/(RC[2]-RC[0]);A=cv2.resize(crop(d['alpha'],RC,rc,sc),(w,h),interpolation=cv2.INTER_AREA);k=h/(rc[3]-rc[1])
    # the tongue is the lowest solid run in each column: no water above its top edge, free fall from its lower edge
    B=cv2.morphologyEx((A>.5).astype(np.uint8),cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(17,17)))[:int(190*k)];top=np.full(w,np.nan);lip=np.full(w,np.nan)
    for x in range(w):
        r=np.flatnonzero(B[:,x])
        if len(r):
            j=np.flatnonzero(np.diff(r)>1);lip[x]=r[-1];top[x]=r[j[-1]+1] if len(j) else r[0]
    ok=~np.isnan(lip);top=gaussian_filter(np.interp(np.arange(w),np.flatnonzero(ok),top[ok]),2);lip=gaussian_filter(np.interp(np.arange(w),np.flatnonzero(ok),lip[ok]),6)
    y=np.arange(h)[:,None];x=np.arange(w)[None];M=np.clip((y-top[None])/4,0,1)*np.clip((w-3-x)/16,0,1)*np.clip((x-1)/6,0,1);ppm=1758/21*k
    def film(f):
        g=f.copy();g[...,:3]=np.maximum(f[...,:3],0)**2.4;g[...,3:5]-=.5;g=shutter(g*M[...,None],lip,ppm);g[...,:3]=np.maximum(g[...,:3],0)**(1/2.4);g[...,3:5]+=.5;return g
    fr=[film(f) for f in fr];L=[fr[i+N]*(1-i/X)+fr[i]*(i/X) if i<X else fr[i] for i in range(N)]
    for s,k,gx in(('w',1.0,17),('p',.75,12)):
        gy=math.ceil(N/gx);q=[np.concatenate([cv2.resize(f[...,c:c+3],None,fx=k,fy=k,interpolation=cv2.INTER_AREA) for c in(0,3)],-1) if k!=1 else f for f in L];h,w=q[0].shape[:2];A=np.zeros((gy*h,gx*w,6),np.float32);A[...,3:5]=.5
        for i,f in enumerate(q):A[i//gx*h:(i//gx+1)*h,i%gx*w:(i%gx+1)*w]=f
        reg('spill',save(f'{s}_spill',A[...,:3],84,2),s);reg('spillx',save(f'{s}_spillx',A[...,3:],86,0),s);META[s]['spill']=dict(rect=[*rc],gx=gx,gy=gy,n=N,fps=24)
def finish():
    hook=np.array([math.cos(math.radians(-14))*3.47-3.38,math.sin(math.radians(-14))*3.47+21.6,-2.80]);p=lambda w:[float(315+w[0]/w[1]*F),float(640-w[2]/w[1]*F)]
    ey=np.array([2.10+.47*.7,-.90-.47*.6,.62]);a=math.radians(-14);ew=np.array([math.cos(a)*ey[0]-math.sin(a)*ey[1]-3.38,math.sin(a)*ey[0]+math.cos(a)*ey[1]+21.6,ey[2]])
    META['scene']=dict(zw=ZW,hand=HAND[:2],handA=HA,sim=SIM,hook=p(hook),hookD=float(hook[1]),lantern=[float(hook[0]),float(hook[1]),float(hook[2]-.93)],lanRect=[*RL],eye=p(ew),dn=13-17*10/245,df=17*255/245)
    for s in'wp':META[s]['size']={k:os.path.getsize(f'{OUT}/{v}') for k,v in META[s]['file'].items()};print(s,round(sum(META[s]['size'].values())/1e6,2),'MB',{k:v//1000 for k,v in META[s]['size'].items()})
    json.dump(META,open(f'{OUT}/meta.json','w'),separators=(',',':'))
if __name__=='__main__':
    for w in sys.argv[1:]:globals()[w]()
    finish()
