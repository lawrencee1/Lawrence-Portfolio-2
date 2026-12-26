"""Clean up the city layers and lay them out on the frame."""
import numpy as np,cv2,oidn,json,os,time
from concurrent.futures import ThreadPoolExecutor
from proj import *
t=time.time();OUT='page/plates/';enc=lambda x,s:np.clip(x/s,0,1)**(1/2.4);lum=lambda x:x@np.float32([.2126,.7152,.0722])
G=('sky','city','bolt','led','n0','n1','n2','n3');raw=oidn.load('out/city.exr');d=oidn.denoise('out/city.exr',G);h,w=d['alpha'].shape
DN=2160/1160;W=int((RCY[2]-RCY[0])*DN);H=int((RCY[3]-RCY[1])*DN);yy,xx=np.mgrid[:H,:W].astype(np.float32);x=RCY[0]+(xx+.5)/DN;y=RCY[1]+(yy+.5)/DN
th=ang(x);a0,a1=float(ang(RCY[0])),float(ang(RCY[2]));mx=((th-a0)/(a1-a0)*w-.5).astype(np.float32);tz=(640-y)/(F/np.cos(np.minimum(th,T0)));v0,v1=(640-RCY[3])/F,(640-RCY[1])/F;my=((v1-tz)/(v1-v0)*h-.5).astype(np.float32)
rs=lambda a,m=cv2.INTER_LANCZOS4:cv2.remap(np.ascontiguousarray(a,np.float32),mx,my,m,borderMode=cv2.BORDER_REPLICATE)
dep=np.where(d['alpha']>.4,d['depth'],16000).astype(np.float32);D=rs(dep,cv2.INTER_NEAREST);al=np.clip(rs(d['alpha']),0,1)
f=np.clip((D-1400)/3000,0,1);f=cv2.GaussianBlur(f*f*(3-2*f),(0,0),2)[...,None]*.8
def soft(b):b=np.maximum(rs(b),0);k=DN/1.5;return b*(1-f)+(cv2.GaussianBlur(b,(0,0),1.3*k)*.6+cv2.GaussianBlur(b,(0,0),3.6*k)*.4)*f
L={k:soft(d[k]) for k in G if k!='bolt'};bolt=rs(d['bolt']);allc=L['city']+L['led']*np.float32([.34,.30,.52])+sum(L[f'n{i}'] for i in range(4))*.8
gl=cv2.GaussianBlur(np.minimum(allc,8),(0,0),26*DN)*.6+cv2.GaussianBlur(np.minimum(allc,8),(0,0),80*DN)*.6
u8=lambda a:(np.clip(a,0,1)*255+.5).astype(np.uint8);P={}
P['city']=u8(enc(L['sky']+L['city'],8))
for k in('n0','n1','n2','n3','led'):P[k]=u8(enc(L[k],8))
P['cityx']=u8(np.stack([enc(lum(np.maximum(bolt,0)),5),np.log(np.clip(D,300,20000)/300)/4.3,al],-1));P['glow']=u8(cv2.resize(enc(gl*.62,5),None,fx=.1,fy=.1,interpolation=cv2.INTER_AREA))
P['wid']=u8(np.clip(rs(raw['wid'][...,:3],cv2.INTER_LINEAR),0,1));q=raw['led'][...,:3];a=raw['led'][...,2:3]>1e-3;P['lid']=u8(np.concatenate([rs(q,cv2.INTER_NEAREST),rs(a[...,0],cv2.INTER_NEAREST)[...,None]],-1))
z=np.load('out/sky.npz');k=z['sky'].astype(np.float32);c=z['cloud'].astype(np.float32);P['sky']=u8(enc(k,4));P['cloud']=u8(enc(c[...,:3],3));l=lum(c[...,:3]);P['aux']=u8(cv2.resize(np.stack([c[...,3],np.clip(l/.35,0,1),l*0],-1),None,fx=.6,fy=.6,interpolation=cv2.INTER_AREA))
def put(k):
    i=P[k];cv2.imwrite(OUT+k+'.png',i[...,::-1] if i.shape[-1]==3 else i[...,[2,1,0,3]],[cv2.IMWRITE_PNG_COMPRESSION,2])
with ThreadPoolExecutor(4) as e:list(e.map(put,P))
D.astype(np.float32).tofile(OUT+'dep.bin');m=json.load(open('../../plates/meta.json'));fl={k:k+'.png' for k in P};fl.update(da='w_da.png',flow='w_flow.png',lana='lana.png',pool='pool.png',shape='shape.png');w_=m['w']
o=dict(w=dict(file=fl,size={k:os.path.getsize(OUT+v) for k,v in fl.items()},dep=[W,H],city=list(RCY),sky=[-14,-60,2080,780],view=list(VIEW),**{k:w_[k] for k in('col','refl','pool','splash','beads','drips')}),scene=m['scene']);json.dump(o,open(OUT+'meta.json','w'));print('layers',W,H,'seconds',round(time.time()-t,1))
