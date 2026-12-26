"""Drop the high-quality figure region into the full layer, feathered at its border."""
import numpy as np
a=dict(np.load('cache/all.npz'));g=np.load('cache/figure.npz');h,w=g['alpha'].shape;H,W=a['alpha'].shape
# find the exact offset from the border fractions, then confirm it against the depth of the untouched background
x0=round(920/2560*W);y0=round(860/1440*H);best=None
for dx in(-1,0,1):
    for dy in(-1,0,1):
        X,Y=x0+dx,y0+dy
        if Y+h>H or X+w>W or X<0 or Y<0:continue
        e=np.median(np.abs(a['depth'][Y:Y+h,X:X+w]-g['depth'])[:, :60]);best=min(best,(e,X,Y)) if best else (e,X,Y)
e,X,Y=best;print('region',w,h,'at',X,Y,'depth error',e)
yy,xx=np.mgrid[:h,:w];m=np.clip(np.minimum(np.minimum(xx,w-1-xx),yy)/24,0,1).astype(np.float32)
for k in a:
    v=a[k][Y:Y+h,X:X+w].astype(np.float32);n=g[k].astype(np.float32);q=m if v.ndim==2 else m[...,None];a[k][Y:Y+h,X:X+w]=(n if k=='depth' else v*(1-q)+n*q)
np.savez('cache/all.npz',**a)
