"""Surface relief and corrosion masks for the cast-bronze parts, written per vertex."""
from sdf import *
import head as H
KIND={0:'head',1:'tongue',2:'hand',3:'hat'}
@njit(**J)
def field(k,x,y,z,P,S):
    if k==0:return H.head(x,y,z)
    if k==1:return H.tongue(x,y,z,P,S)
    return 0.0
def _late():
    import hand as A
    @njit(**J)
    def f2(k,x,y,z,P,S):
        if k==2:return A.hand(x,y,z)
        if k==3:return A.hat(x,y,z)
        return field(k,x,y,z,P,S)
    return f2
def finish(path,v,f,k):
    fn=_late()
    @njit(parallel=True,fastmath=True)
    def run(v,k,P,S):
        n=len(v);N=np.empty((n,3),np.float32);A=np.empty((n,4),np.float32);D=np.empty(n,np.float32)
        for i in prange(n):
            x=float(v[i,0]);y=float(v[i,1]);z=float(v[i,2]);e=.006
            gx=fn(k,x+e,y,z,P,S)-fn(k,x-e,y,z,P,S);gy=fn(k,x,y+e,z,P,S)-fn(k,x,y-e,z,P,S);gz=fn(k,x,y,z+e,P,S)-fn(k,x,y,z-e,P,S)
            l=math.sqrt(gx*gx+gy*gy+gz*gz)+1e-12;gx/=l;gy/=l;gz/=l
            N[i,0]=gx;N[i,1]=gy;N[i,2]=gz
            # hollow / proud, at two scales
            c1=1-fn(k,x+gx*.10,y+gy*.10,z+gz*.10,P,S)/.10;c2=1-fn(k,x+gx*.35,y+gy*.35,z+gz*.35,P,S)/.35
            cav=min(1.0,max(0.0,.9*c1+.8*c2))
            e1=1+fn(k,x-gx*.06,y-gy*.06,z-gz*.06,P,S)/.06
            edge=min(1.0,max(0.0,e1*1.6))
            disp=0.0;seam=0.0
            # cast in panels: courses and staggered uprights
            if k!=1:
                if k==0: a=math.atan2(y,x)*2.3;b=z
                elif k==3: a=math.atan2(y/2.42,x/3.02)*2.7;b=z+.18
                else: a=math.atan2(z+.4,y)*1.4;b=x
                ch=1.02 if k!=3 else 1.27;cw=1.35
                wob=.012*noise(x*2,y*2,z*2)
                r=math.floor(b/ch);fb=(b/ch-r);db=min(fb,1-fb)*ch+wob
                a2=a+cw*.5*(r%2);fa=a2/cw-math.floor(a2/cw);da=min(fa,1-fa)*cw+wob
                fade=1.0
                if k==2: fade=0.0 if (x>-.0) else 1.0
                sd=min(abs(db),abs(da));seam=math.exp(-(sd/.011)**2)*fade
                disp-=.016*seam
                # plates sit very slightly proud or shy of each other
                disp+=.007*(h3(int(math.floor(a2/cw)),int(r),k)-.5)*fade
                # rivets
                for q in range(2):
                    dd=db if q==0 else da;al=a if q==0 else b
                    s=al/.17-math.floor(al/.17)-.5
                    rr=math.sqrt((s*.17)**2+(abs(dd)-.062)**2)
                    if rr<.024: disp+=.013*math.sqrt(1-(rr/.024)**2)*fade
            # fractures
            wx=x+.16*noise(x*2.1,y*2.1,z*2.1);wy=y+.16*noise(x*2.1+5,y*2.1,z*2.1);wz=z+.16*noise(x*2.1,y*2.1+5,z*2.1)
            f1,f2,cid=vor(wx*.62+k*3.7,wy*.62,wz*.62)
            m=min(1.0,max(0.0,(noise(x*.7+11,y*.7,z*.7)+.12)*3.0))
            w=.010+.010*max(0.0,noise(x*5,y*5,z*5))
            crack=math.exp(-((f2-f1)/.62/w/1.6)**2)*m
            f1b,f2b,_c=vor(wx*2.3+9,wy*2.3,wz*2.3)
            m2=min(1.0,max(0.0,(noise(x*1.1+31,y*1.1,z*1.1)-.12)*4.0))
            crack2=math.exp(-((f2b-f1b)/2.3/.006)**2)*m2
            disp-=(.030*crack+.010*crack2)*(1.0 if k!=1 else .6)
            # spalled patches: the skin has come away
            sp=fbm(x*1.5+50,y*1.5,z*1.5,4);sp=min(1.0,max(0.0,(sp-.20)*14.0))*(1.0 if k!=1 else 0.0)
            disp-=.011*sp
            # casting unevenness and pitting
            disp+=.012*fbm(x*2.2,y*2.2,z*2.2,3)+.0045*fbm(x*11,y*11,z*11,3)
            pit=noise(x*26,y*26,z*26);disp-=.004*max(0.0,pit-.35)*3
            # hammered drapery of old runs
            st=fbm(x*3.4,y*3.4,z*.42,4)
            D[i]=disp;A[i,0]=cav;A[i,1]=edge;A[i,2]=min(1.0,seam+crack+.8*crack2);A[i,3]=min(1.0,max(0.0,.5+st*1.1))
            if k==0:
                bd=H.chain(x,abs(y),z,H.BROW,.12)
                if bd<.03: A[i,0]=max(A[i,0],min(1.0,(.03-bd)/.03)*1.0);A[i,3]=.0;A[i,1]*=.3
            if sp>.5:A[i,1]=min(1.0,A[i,1]+.18)
        return N,A,D
    N,A,D=run(v,k,H.TC,H.TS)
    np.savez(path,v=(v+N*D[:,None]).astype(np.float32),f=f,a=A)
