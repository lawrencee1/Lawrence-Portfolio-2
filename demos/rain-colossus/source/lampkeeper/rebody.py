from pose import *
import sys;sys.path.insert(0,'..')
from head_test import KEEPER,shape
V=shape(KEEPER);Q,U,G=faces();q=Q[G==MATN.index('body')];us=np.unique(q);mp=np.full(len(V),-1);mp[us]=np.arange(len(us))
cv=lambda w,l:np.stack([w[:,0],-w[:,2],w[:,1]],1)*.1+np.array([0,0,l])
w,M=pose(V,SEATED);w0,_=pose(V,SEATED,0);print('late parents',sum(p>i for i,p in enumerate(PAR)),'rest error',np.abs(w0-V).max())
old=np.load('mesh/body.npz')['v'][us];n=cv(w,0);print('moved outside the head',np.abs(n[us]-old)[V[us][:,1]<6.0].max().round(4),'in the head',np.abs(n[us]-old)[V[us][:,1]>6.0].max().round(4))
np.savez('mesh/body.npz',v=n,v0=cv(w0,.62),us=us,q=mp[q],head=M[BI['head']],hp=joints(V)[BI['head']])
