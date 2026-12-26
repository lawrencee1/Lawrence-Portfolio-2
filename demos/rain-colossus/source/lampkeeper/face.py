"""The Lampkeeper: face and body shape, seen on a plain stage."""
import sys;sys.path.insert(0,'.');sys.path.insert(0,'..')
from human import *
SN=sorted(NAMES);IX={k:i for i,k in enumerate(SN)};TT=targets();SC=1e-3
def shape(w):
    v=V0.copy()
    for k,a in w.items():
        if k not in IX:print('missing',k);continue
        v+=TT[IX[k]].astype(np.float64)*SC*a
    return v
def macro(sex=.5,asian=.5,cauc=.3,afr=.2,age=.72,muscle=.45,height=.55):
    w={}
    for g,gs in(('male',sex),('female',1-sex)):
        for a,s in(('young',age),('old',1-age)):
            for r,rs in(('asian',asian),('caucasian',cauc),('african',afr)):w[f'macrodetails/{r}-{g}-{a}']=gs*s*rs
            w[f'macrodetails/universal-{g}-{a}-averagemuscle-averageweight']=gs*s*(1-muscle)
            w[f'macrodetails/universal-{g}-{a}-averagemuscle-minweight']=gs*s*muscle
    return w
FACE=macro()
if __name__=='__main__':
    v=shape(FACE);print('moved',np.abs(v-V0).max(),'height',v[:,1].max()-v[:,1].min())
    np.save('cache/shape0.npy',v)
