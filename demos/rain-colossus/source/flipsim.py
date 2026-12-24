"""A FLIP/PIC liquid solver: particles carry the water, a staggered grid makes it incompressible.
Rain gathered by the face pours from the mouth, runs along the tongue and breaks up as it falls."""
import numpy as np,numba as nb,math,sys,time
from numba import njit,prange
from scipy.sparse import csr_matrix,diags
from scipy.sparse.linalg import cg
import head as H
from sdf import noise
J=dict(fastmath=True,cache=True)
@njit(parallel=True,**J)
def solid(lo,h,nx,ny,nz,P,S):
    o=np.empty((nx,ny,nz),np.float32)
    for i in prange(nx):
        for j in range(ny):
            for k in range(nz):o[i,j,k]=H.tongue(lo[0]+(i+.5)*h,lo[1]+(j+.5)*h,lo[2]+(k+.5)*h,P,S)
    return o
@njit(**J)
def splat(x,v,ax,n,h,out,wt):
    # faces of axis ax sit at integer positions along ax, at cell centres on the others
    ox=0.0 if ax==0 else .5;oy=0.0 if ax==1 else .5;oz=0.0 if ax==2 else .5
    for p in range(n):
        a=x[p,0]/h-ox;b=x[p,1]/h-oy;c=x[p,2]/h-oz;i=int(math.floor(a));j=int(math.floor(b));k=int(math.floor(c));a-=i;b-=j;c-=k
        if i<0 or j<0 or k<0 or i+1>=out.shape[0] or j+1>=out.shape[1] or k+1>=out.shape[2]:continue
        for q in range(8):
            I=q&1;K=(q>>1)&1;L=q>>2;w=(a if I else 1-a)*(b if K else 1-b)*(c if L else 1-c);out[i+I,j+K,k+L]+=w*v[p,ax];wt[i+I,j+K,k+L]+=w
@njit(**J)
def samp(g,a,b,c):
    i=int(math.floor(a));j=int(math.floor(b));k=int(math.floor(c));i=min(max(i,0),g.shape[0]-2);j=min(max(j,0),g.shape[1]-2);k=min(max(k,0),g.shape[2]-2);a=min(max(a-i,0.),1.);b=min(max(b-j,0.),1.);c=min(max(c-k,0.),1.)
    return ((g[i,j,k]*(1-a)+g[i+1,j,k]*a)*(1-b)+(g[i,j+1,k]*(1-a)+g[i+1,j+1,k]*a)*b)*(1-c)+((g[i,j,k+1]*(1-a)+g[i+1,j,k+1]*a)*(1-b)+(g[i,j+1,k+1]*(1-a)+g[i+1,j+1,k+1]*a)*b)*c
@njit(**J)
def vel(U,V,W,x,y,z):return samp(U,x,y-.5,z-.5),samp(V,x-.5,y,z-.5),samp(W,x-.5,y-.5,z)
@njit(parallel=True,**J)
def move(x,v,n,U,V,W,U0,V0,W0,sd,h,dt,fl):
    for p in prange(n):
        a,b,c=x[p,0]/h,x[p,1]/h,x[p,2]/h;u=vel(U,V,W,a,b,c);o=vel(U0,V0,W0,a,b,c)
        v[p,0]=(v[p,0]+u[0]-o[0])*fl+u[0]*(1-fl);v[p,1]=(v[p,1]+u[1]-o[1])*fl+u[1]*(1-fl);v[p,2]=(v[p,2]+u[2]-o[2])*fl+u[2]*(1-fl)
        k=dt/h*.5;m=vel(U,V,W,a+u[0]*k,b+u[1]*k,c+u[2]*k)
        x[p,0]+=m[0]*dt;x[p,1]+=m[1]*dt;x[p,2]+=m[2]*dt
        a,b,c=x[p,0]/h-.5,x[p,1]/h-.5,x[p,2]/h-.5;s=samp(sd,a,b,c)
        if s<.15*h:
            gx=samp(sd,a+.6,b,c)-samp(sd,a-.6,b,c);gy=samp(sd,a,b+.6,c)-samp(sd,a,b-.6,c);gz=samp(sd,a,b,c+.6)-samp(sd,a,b,c-.6);l=math.sqrt(gx*gx+gy*gy+gz*gz)+1e-9;gx/=l;gy/=l;gz/=l;q=.15*h-s
            x[p,0]+=gx*q;x[p,1]+=gy*q;x[p,2]+=gz*q;d=v[p,0]*gx+v[p,1]*gy+v[p,2]*gz
            if d<0:v[p,0]-=d*gx;v[p,1]-=d*gy;v[p,2]-=d*gz
@njit(**J)
def system(cnt,sol,idx,U,V,W,h,dt,rest):
    nx,ny,nz=cnt.shape;n=0
    for i in range(1,nx-1):
        for j in range(1,ny-1):
            for k in range(1,nz-1):
                if cnt[i,j,k]>0 and not sol[i,j,k]:idx[i,j,k]=n;n+=1
    r=np.zeros(n);D=np.zeros(n);I=np.empty(n*6,np.int64);C=np.empty(n*6,np.int64);m=0
    for i in range(1,nx-1):
        for j in range(1,ny-1):
            for k in range(1,nz-1):
                q=idx[i,j,k]
                if q<0:continue
                r[q]=-((U[i+1,j,k]-U[i,j,k])+(V[i,j+1,k]-V[i,j,k])+(W[i,j,k+1]-W[i,j,k]))+max(0.0,cnt[i,j,k]-rest)/rest*.25*h/dt*.35
                for a,b,c in((i-1,j,k),(i+1,j,k),(i,j-1,k),(i,j+1,k),(i,j,k-1),(i,j,k+1)):
                    if sol[a,b,c]:continue
                    D[q]+=1;t=idx[a,b,c]
                    if t>=0:I[m]=q;C[m]=t;m+=1
    return n,r,D,I[:m],C[:m]
@njit(**J)
def project(P,idx,sol,U,V,W):
    nx,ny,nz=idx.shape
    for i in range(1,nx):
        for j in range(1,ny):
            for k in range(1,nz):
                b=idx[i,j,k];pb=P[b] if b>=0 else 0.0
                for ax in range(3):
                    a_=(i-(ax==0),j-(ax==1),k-(ax==2));a=idx[a_];g=(U if ax==0 else V if ax==1 else W)
                    if sol[i,j,k] or sol[a_]:g[i,j,k]=0
                    elif a>=0 or b>=0:g[i,j,k]-=pb-(P[a] if a>=0 else 0.0)
@njit(parallel=True,**J)
def spread(g,w):
    o=g.copy();m=w.copy();nx,ny,nz=g.shape
    for i in prange(1,nx-1):
        for j in range(1,ny-1):
            for k in range(1,nz-1):
                if w[i,j,k]<=0:
                    s=0.0;c=0
                    for a,b,d in((i-1,j,k),(i+1,j,k),(i,j-1,k),(i,j+1,k),(i,j,k-1),(i,j,k+1)):
                        if w[a,b,d]>0:s+=g[a,b,d];c+=1
                    if c:o[i,j,k]=s/c;m[i,j,k]=1
    return o,m
@njit(**J)
def count(x,n,h,c):
    for p in range(n):
        i,j,k=int(x[p,0]/h),int(x[p,1]/h),int(x[p,2]/h)
        if 0<=i<c.shape[0] and 0<=j<c.shape[1] and 0<=k<c.shape[2]:c[i,j,k]+=1
@njit(**J)
def surf(x,n,h,R,shape,rad):
    """Zhu and Bridson surface: distance to the locally averaged particle position"""
    A=np.zeros(shape,np.float32);X=np.zeros((*shape,3),np.float32);r=int(R/h)+1
    for p in range(n):
        ci,cj,ck=int(x[p,0]/h),int(x[p,1]/h),int(x[p,2]/h)
        for i in range(max(0,ci-r),min(shape[0],ci+r+1)):
            for j in range(max(0,cj-r),min(shape[1],cj+r+1)):
                for k in range(max(0,ck-r),min(shape[2],ck+r+1)):
                    d=((i*h-x[p,0])**2+(j*h-x[p,1])**2+(k*h-x[p,2])**2)/(R*R)
                    if d<1:w=(1-d)**3;A[i,j,k]+=w;X[i,j,k,0]+=w*x[p,0];X[i,j,k,1]+=w*x[p,1];X[i,j,k,2]+=w*x[p,2]
    F=np.full(shape,np.float32(rad))
    for i in range(shape[0]):
        for j in range(shape[1]):
            for k in range(shape[2]):
                a=A[i,j,k]
                if a>1e-4:F[i,j,k]=min(rad,math.sqrt((i*h-X[i,j,k,0]/a)**2+(j*h-X[i,j,k,1]/a)**2+(k*h-X[i,j,k,2]/a)**2)-rad)
    return F
def main(h,warm,frames,fps=24,sub=5):
    from skimage.measure import marching_cubes
    from scipy.ndimage import gaussian_filter
    lo=np.array([2.20,-.80,-5.75]);hi=np.array([4.06,.80,-1.36]);nx,ny,nz=[int(q) for q in np.ceil((hi-lo)/h)];sd=solid(lo,h,nx,ny,nz,H.TC,H.TS);sol=sd<0
    X=np.zeros((900000,3));V_=np.zeros((900000,3));n=0;dt=1/fps/sub;rng=np.random.default_rng(2);rest=8.0;em=[(2.32,.34,-1.50,.075,1.25,.10),(2.32,-.36,-1.50,.085,1.30,-.16),(2.32,-.02,-1.52,.060,1.0,0)];t0=time.time();T=0.0;S=np.array([nx,ny,nz])
    for f in range(warm+frames):
        for s in range(sub):
            T+=dt
            for e,(x,y,z,r,v,vy) in enumerate(em):
                flow=1+.45*math.sin(T*(3.1+e)+e*2)+.25*math.sin(T*7.7+e);m=rng.poisson(max(0,flow)*np.pi*r*r*v*dt/h**3*8);
                if n+m>len(X):continue
                a=rng.random(m)*2*np.pi;q=r*np.sqrt(rng.random(m));X[n:n+m]=np.stack([x-lo[0]+rng.random(m)*v*dt,y-lo[1]+q*np.cos(a),z-lo[2]+q*np.sin(a)*.6],1);V_[n:n+m]=[v,vy,-.45];V_[n:n+m]+=rng.normal(size=(m,3))*.10;n+=m
            G=[];w=[]
            for ax in range(3):
                g=np.zeros((nx+1,ny+1,nz+1));wt=np.zeros_like(g);splat(X,V_,ax,n,h,g,wt);k=wt>0;g[k]/=wt[k];G.append(g);w.append(wt)
            O=[g.copy() for g in G];G[2][w[2]>0]-=9.81*dt
            cnt=np.zeros((nx,ny,nz),np.int32);count(X,n,h,cnt);idx=np.full((nx,ny,nz),-1,np.int64)
            # no flow through bronze
            for ax in range(3):
                m=np.zeros((nx+1,ny+1,nz+1),bool);m[:nx,:ny,:nz]|=sol;z=[slice(0,nx),slice(0,ny),slice(0,nz)];z[ax]=slice(1,S[ax]+1);m[tuple(z)]|=sol;G[ax][m]=0
            N,r,D,I,C=system(cnt,sol,idx,*G,h,dt,rest);D=np.maximum(D,1);A=csr_matrix((-np.ones(len(I)),(I,C)),shape=(N,N))+diags(D);p,_=cg(A,r,rtol=2e-3,maxiter=160,M=diags(1/D));project(p,idx,sol,*G)
            for ax in range(3):
                g,k=G[ax],w[ax]
                for _ in range(3):g,k=spread(g,k)
                G[ax]=g;o,k=O[ax],w[ax]
                for _ in range(2):o,k=spread(o,k)
                O[ax]=o
            move(X,V_,n,*G,*O,sd,h,dt,.96)
            keep=(X[:n]>h*1.2).all(1)&(X[:n]<(S-1.2)*h).all(1);k=keep.sum();X[:k]=X[:n][keep];V_[:k]=V_[:n][keep];n=k
        if f>=warm:
            hs=h*.62;sh=tuple(int(q*h/hs)+1 for q in S);F=surf(X,n,hs,h*1.9,sh,h*.80);F=gaussian_filter(F,.7);v,t,_,_=marching_cubes(F,0.0);np.savez(f'cache/w{f-warm:03d}.npz',v=(v*hs+lo).astype(np.float32),f=t[:,::-1].astype(np.int32))
        if f%12==0 or f==warm+frames-1:print(f,'particles',n,'cells',N,'maxv',round(float(np.abs(V_[:n]).max()),1),'t',round(time.time()-t0,1),flush=True)
if __name__=='__main__':main(float(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]))
