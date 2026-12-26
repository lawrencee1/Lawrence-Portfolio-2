"""Projection shared by every moving element: world metres to pixels of the 2560x1440 frame."""
import numpy as np,math
from stagecam import CAM
W,H=2560,1440;L=np.array(CAM['loc'],float);_f=np.array(CAM['at'],float)-L;_f/=np.linalg.norm(_f);_r=np.cross(_f,[0,0,1.]);_r/=np.linalg.norm(_r);_u=np.cross(_r,_f);R=np.stack([_r,_u,_f]);FO=W/2/math.tan(math.radians(CAM['fov']*1.35)/2)
def proj(p):
    q=(np.asarray(p,float)-L)@R.T;z=np.maximum(q[...,2],1e-6);return np.stack([W/2+q[...,0]/z*FO,H/2-q[...,1]/z*FO],-1),q[...,2]
def ray(x,y):return ((np.asarray(x)-W/2)/FO)[...,None]*_r-((np.asarray(y)-H/2)/FO)[...,None]*_u+_f
def onplane(x,y,z):d=ray(x,y);return L+d*((z-L[2])/d[...,2])[...,None]
