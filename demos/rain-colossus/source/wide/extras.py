"""New things in the city: screens, more signs, a wheel on the water, a lit bridge."""
import numpy as np,math
from proj import world
G=-430.;ANG=math.radians(27);ca,sa=math.cos(ANG),math.sin(ANG);A=np.load('mesh/cityA.npz');B=np.load('mesh/cityB.npz');r=np.random.default_rng(31)
TOW=np.concatenate([A['tow'],B['tow']]);X,Y,Rho=world(TOW[:,[0,1,4]])
def face(q,W,D):
    """the wall that looks at us best: centre, along, outward, width"""
    c=np.array(q[:2]);u=[(np.array([sa,-ca]),np.array([ca,sa]),W,D),(np.array([-ca,-sa]),np.array([sa,-ca]),D,W)];b=max(u,key=lambda k:k[0]@(-c)/np.linalg.norm(c));return c+b[0]*(b[3]/2+.9),b[1],b[0],b[2]
def quad(c,al,z,w,h):a=c-al*w/2;b=c+al*w/2;return [[*a,z-h/2],[*b,z-h/2],[*b,z+h/2],[*a,z+h/2]]
# how much of a wall's top is in the clear: nothing nearer rises above it at the same bearing
def clear(i,down):
    y=Y[i]+down/Rho[i]*1800;near=(Rho<Rho[i]-20)&(np.abs(X-X[i])<(TOW[:,2]+TOW[i,2])*.5/np.minimum(Rho,Rho[i])*1800*.55);return not (Y[near]<y).any()
LED=[];used=[];LT=set()
for i in np.argsort(-(TOW[:,5]*(.7+.6*r.random(len(TOW))))*0+Rho*(.6+.8*r.random(len(TOW)))):
    if not(520<Rho[i]<2300 and 420<X[i]<2050 and TOW[i,2]>18):continue
    c,al,n,w=face(TOW[i],TOW[i,2],TOW[i,3]);h=min(TOW[i,5]*.45,r.uniform(16,22)+Rho[i]*.014);w=min(w*.84,h*r.choice([.55,.7,1.5]))
    if w<11 or not clear(i,h*.8+6) or any(abs(X[i]-a)<92 and abs(Y[i]-b)<80 for a,b in used):continue
    LED.append((quad(c,al,TOW[i,4]-h/2-5,w,h),len(LED)+1));used.append((X[i],Y[i]));LT.add(int(i))
    if len(LED)>=20:break
PAL=np.array([(5,.8,1.8),(1.0,3.2,5.0),(5,1.3,.5),(.8,4.2,3.4),(3.8,.9,4.6),(5,2.8,.8),(5,.5,.4)]);SIGN=[]
for i in r.permutation(len(TOW)):
    if int(i) in LT or not(420<Rho[i]<3000 and 380<X[i]<2075):continue
    c,al,n,w=face(TOW[i],TOW[i,2],TOW[i,3]);v=r.random()<.62;h,wd=(r.uniform(12,34),r.uniform(2.4,4.2)) if v else (r.uniform(3,6),min(w*.8,r.uniform(12,26)));z=TOW[i,4]-h/2-r.uniform(2,.25*TOW[i,5])
    if not clear(i,TOW[i,4]-z):continue
    SIGN.append((quad(c+al*r.uniform(-.38,.38)*max(w-wd,0),al,z,wd,h),(*(PAL[r.integers(7)]*r.uniform(.55,1.25)),.5)))
    if len(SIGN)>=230:break
WHEEL=dict(c=np.array([1852.,2970.]),z=G+165,R=122.)
BR=dict(a=np.array([2050.,2770.]),b=np.array([5400.,4500.]),z=G+48,tow=(.17,.39,.61,.83),h=205.)
def bridge():
    a,b,z=BR['a'],BR['b'],BR['z'];d=(b-a)/np.linalg.norm(b-a);n=np.array([-d[1],d[0]]);Ln=np.linalg.norm(b-a);V=[];Fc=[];Lq=[]
    def box(c,u,w,l,z0,z1):
        k=len(V)
        for zz in(z0,z1):
            for s,t in((-1,-1),(1,-1),(1,1),(-1,1)):p=c+u*l/2*s+np.array([-u[1],u[0]])*w/2*t;V.append([*p,zz])
        Fc.extend([[k,k+1,k+2,k+3],[k+4,k+5,k+6,k+7]]+[[k+i,k+(i+1)%4,k+4+(i+1)%4,k+4+i] for i in range(4)])
    box((a+b)/2,d,30,Ln,z-4,z);lamp=lambda p,zz,s,c:Lq.append(([[p[0]-s,p[1],zz-s],[p[0]+s,p[1],zz-s],[p[0]+s,p[1],zz+s],[p[0]-s,p[1],zz+s]],(*c,1.)))
    T=[0,*BR['tow'],1]
    for t in BR['tow']:
        for s in(-1,1):box(a+d*Ln*t+n*13*s,d,7,9,G,G+BR['h'])
        for zz in(z+30,G+BR['h']-20,G+BR['h']-3):box(a+d*Ln*t,n,8,28,zz,zz+6)
        lamp(a+d*Ln*t,G+BR['h']+5,3.2,(9,.5,.3))
        for q in np.linspace(z+8,G+BR['h']-8,9):
            for s in(-1,1):lamp(a+d*Ln*t+n*13*s-d*5.5,q,1.6,(3.2,4.4,7.5))
    for s in(-1,1):
        for u in np.linspace(0,1,230):
            j=min(int(np.searchsorted(T,u,side='right')-1),len(T)-2);f=(u-T[j])/(T[j+1]-T[j]);top=G+BR['h']-4;za,zb=(z+4 if j==0 else top),(z+4 if j==len(T)-2 else top);zz=za*(1-f)+zb*f-4*f*(1-f)*((top-z-16) if 0<j<len(T)-2 else 40);lamp(a+d*Ln*u+n*13*s,zz,1.5,(7.5,5.6,3.4))
        for u in np.arange(0,Ln,30):lamp(a+d*u+n*14.5*s,z+9,1.7,(9,4.8,2.0))
    return np.array(V,float),np.array(Fc),Lq
