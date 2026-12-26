"""One projection for everything behind the footage: the footage's own perspective on the left, easing into a
gentle panorama to the right so the far towers are not stretched. Units: pixels of the original picture."""
import numpy as np,math
F=1758.;X_=700.;T0=math.atan((X_-315)/F);F0=F/math.cos(T0);K0=F/math.cos(T0)**2
def ang(x):x=np.asarray(x,float);return np.where(x<=X_,np.arctan((x-315)/F),T0+(x-X_)/K0)
def world(P):
    P=np.asarray(P,float);t=np.arctan2(P[...,0],P[...,1]);r=np.hypot(P[...,0],P[...,1]);x=np.where(t<=T0,315+F*np.tan(np.minimum(t,1.4)),X_+K0*(t-T0));return x,640-F/np.cos(np.minimum(t,T0))*P[...,2]/r,r
VIEW=(2.,86.,2.+1160*16/9,1246.)          # x0,y0,x1,y1 of the finished frame
RCY=(-14.,560.,2080.,1262.)               # the city layer
