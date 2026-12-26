"""Denoise each light layer and store it as half floats.  prep.py lantern refl all set city"""
import sys,numpy as np,time;sys.path.insert(0,'..')
import oidn
G=dict(all=('sky','city','lantern','eye','bolt'),set=('sky','city','lantern','eye','bolt'),refl=('sky','city','lantern','eye','bolt'),figure=('sky','city','lantern','eye','bolt'),lantern=('lantern','sky','bolt'),city=('sky','city','bolt'))
for m in sys.argv[1:]:
    t=time.time();d=oidn.denoise(f'out/L_{m}.exr',G[m]);o={k:np.asarray(d[k],np.float16) for k in G[m]};o['alpha']=np.asarray(d['alpha'],np.float16);o['normal']=np.asarray(d['normal'],np.float16)
    if d.get('depth') is not None:o['depth']=np.asarray(d['depth'],np.float32)
    np.savez(f'cache/{m}.npz',**o);print(m,o['alpha'].shape,{k:round(float(np.nanmean(o[k].astype(np.float32))),4) for k in G[m]},round(time.time()-t,1),flush=True)
