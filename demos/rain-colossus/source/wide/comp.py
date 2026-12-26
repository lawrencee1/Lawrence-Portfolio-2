"""Clip in front, city behind.  comp.py still DIR n1,n2 | comp.py video DIR out.mp4"""
import sys,time;from fg import *
from concurrent.futures import ThreadPoolExecutor
# 20 s out of a 10 s clip: stretches of it, always joined where the falling water is at the same point of its cycle
SEG=[(0,0,294),(240,270,404),(180,388,479),(420,456,584),(360,568,659)]     # (offset, first, last): clip frame = output frame - offset
def plan(n):
    """which clip frames make output frame n, and how much of each"""
    m=n+600 if n<59 else n;o=[]
    for k,(d,a,b) in enumerate(SEG):
        q=n if k==0 else (m if k==4 else n)
        if not a<=q<=b:continue
        w=1.
        if k>0:prev=SEG[k-1][2];w=ss(a,prev,q)
        if k<4:nx=SEG[k+1][1];w*=1-ss(nx,b,q)
        o.append([q-d,float(w)])
    if n<59:                                                                 # the loop's own join: last stretch fades into the first
        w=float(ss(0,24,n));o=[[n,w]]+([[n+600-SEG[4][0],1-w]] if w<1 else [])
    t=sum(w for _,w in o);return [(i,w/t) for i,w in o if w/t>1e-3]
class Comp:
    def __init__(s,h):
        s.F=Fore(h);F_=s.F;s.h=h;s.W=h*16//9;s.D=np.where(F_.A>.5,F_.D,21.).astype(f32)
        tip=[F_.grab(i,s.D) for i in range(262,300,4)];s.tip=np.median(np.stack([a for a,_ in tip]),0).astype(f32);c=np.mean([b for _,b in tip],0);print('fingertip cover',float(F_.x[c>.6].max()));s.edge=np.clip((c-.3)/.4,0,1)
    def fore(s,n):
        F_=s.F;P=plan(n);ang=sum(F_.tr[i][2]*w for i,w in P);im=0;m=0
        for i,w in P:
            a,ok=F_.grab(i,s.D);k=cv2.erode(ok.astype(f32),np.ones((9,9)));k=cv2.GaussianBlur(k,(0,0),5)[...,None];a=a*k+s.tip*(1-k);l=F_.lantern(ang)
            if len(P)>1:b,_=F_.grab(i,np.full_like(s.D,HD),F_.tr[i][2]-ang);q=cv2.GaussianBlur(cv2.dilate(l,np.ones((7,7))),(0,0),2)[...,None]*(1-F_.A[...,None]);a=a*(1-q)+b*q
            wa=F_.water(F_.tr[i][3]);im=im+a*w;m=m+np.maximum(np.maximum(F_.A,l),wa)*w
        return im,m
    def frame(s,n,B):
        im,m=s.fore(n);w=im.shape[1];o=B.astype(f32)/255;m=m[...,None];g=im*m;q=cv2.resize(np.pad(np.maximum(g-.30,0),((0,0),(0,w//3),(0,0))),None,fx=.125,fy=.125,interpolation=cv2.INTER_AREA);k=s.h/2160
        gl=cv2.GaussianBlur(q,(0,0),4*k)*.10+cv2.GaussianBlur(q,(0,0),14*k)*.12;gl=cv2.resize(gl,(w+w//3,s.h),interpolation=cv2.INTER_LINEAR);z=o[:,:w+w//3];z+=gl*(1-z)*(1-np.pad(m,((0,0),(0,w//3),(0,0))));o[:,:w]=o[:,:w]*(1-m)+g;return (np.clip(o,0,1)*255+.5).astype(np.uint8)
rd=lambda d,n:cv2.imread(f'{d}/{n:04d}.jpg')[...,::-1]
if __name__=='__main__':
    d=sys.argv[2]
    if sys.argv[1]=='plan':
        for n in(0,12,30,270,282,300,396,410,470,500,576,599):print(n,[(i,round(w,2)) for i,w in plan(n)])
    elif sys.argv[1]=='still':
        L=[int(v) for v in sys.argv[3].split(',')];b=rd(d,L[0]);c=Comp(b.shape[0])
        for n in L:t=time.time();o=c.frame(n,rd(d,n));cv2.imwrite(f'out/c{n}.png',o[...,::-1]);print(n,plan(n),round(time.time()-t,2),'s')
    else:
        h=rd(d,0).shape[0];c=Comp(h);W=h*16//9;p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{h}','-r','30','-i','-','-c:v','libx264','-preset','veryfast','-crf','10','-pix_fmt','yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-vf','scale=out_color_matrix=bt709','-movflags','+faststart',sys.argv[3]],stdin=subprocess.PIPE);X=48
        def one(n):
            b=rd(d,n).astype(f32)
            if n<X:k=float(ss(0,X,n+.5));b=b*k+rd(d,600+n).astype(f32)*(1-k)
            return c.frame(n,b)
        t=time.time()
        with ThreadPoolExecutor(3) as e:
            q=[]
            for n in range(600):
                q.append(e.submit(one,n))
                if len(q)>=5:p.stdin.write(q.pop(0).result().tobytes())
                if n%50==0:print(n,round(time.time()-t),flush=True)
            for r in q:p.stdin.write(r.result().tobytes())
        p.stdin.close();p.wait();print('DONE',round(time.time()-t))
