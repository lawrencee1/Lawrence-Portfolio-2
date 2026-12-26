"""Compose the loop.  film.py still T out.png [scale]   |   film.py video out.mp4 [scale] [from] [to]"""
import sys,subprocess,os,time;sys.path.insert(0,'..')
import cv2
from fx import *
HL=np.array((-1.25,16.6,-5.22));HY=math.radians(-4.);ZP=HL[2]-.07;SEAT=np.array([1.62,-.62,.115]);FY=math.radians(-28.)
rot=lambda p,a:np.stack([p[...,0]*math.cos(a)-p[...,1]*math.sin(a),p[...,0]*math.sin(a)+p[...,1]*math.cos(a),p[...,2]],-1)
seat=lambda p:rot(rot(np.asarray(p,float),FY)+SEAT,HY)+HL
f32=lambda a:np.asarray(a,np.float32);lum=lambda a:a@f32([.25,.6,.15]);ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def load(m):return np.load(f'cache/{m}.npz')
class Film:
    def __init__(s):
        A,S_,C,La,Rf=[load(k) for k in('all','set','city','lantern','refl')];g=lambda d,k,w:f32(d[k])*f32(w)
        mixs=lambda d:g(d,'sky',(.40,.44,.54))+g(d,'city',(.95,.80,.80))
        s.a_s,s.a_l,s.a_e,s.a_b=mixs(A),g(A,'lantern',(1.25,1.12,1.)),np.minimum(g(A,'eye',(.55,.44,.32)),5.),g(A,'bolt',(1,1,1));s.s_s,s.s_l,s.s_e,s.s_b=mixs(S_),g(S_,'lantern',(1.25,1.12,1.)),np.minimum(g(S_,'eye',(.55,.44,.32)),5.),g(S_,'bolt',(1,1,1))
        s.al=f32(A['alpha']);s.sl=f32(S_['alpha']);s.da=np.where(s.al>.5,f32(A['depth']),1e6).astype(np.float32);s.ds=np.where(s.sl>.5,f32(S_['depth']),1e6).astype(np.float32)
        k=((s.da<s.ds-.012)&(s.al>.35)).astype(np.uint8);k=cv2.morphologyEx(k,cv2.MORPH_OPEN,np.ones((3,3),np.uint8));s.km=cv2.GaussianBlur(k.astype(np.float32),(0,0),1.1);s.kd=np.clip(cv2.GaussianBlur(cv2.dilate(k,np.ones((25,25),np.uint8)).astype(np.float32),(0,0),4),0,1)
        s.yy,s.xx=[f32(q) for q in np.mgrid[:H,:W]]
        # how freely each part of the figure moves: hair tips and coat most, face and hands hardly at all
        hd,_=proj(seat([.02,-.13,.76]));s.hd=hd;dx,dy=s.xx-hd[0],s.yy-hd[1];s.wh=ss(20,150,dx+.35*dy)*ss(190,60,dy)*ss(-140,-40,dy);kn,_=proj(seat([-.02,-.42,.10]));s.wc=np.exp(-(((s.xx-kn[0])/120)**2+((s.yy-kn[1])/95)**2));bt,_=proj(seat([.02,-.05,.45]));s.wb=np.exp(-(((s.xx-bt[0])/120)**2+((s.yy-bt[1])/110)**2))
        # pool
        P=onplane(s.xx,s.yy,ZP);q=rot(P-HL,-HY);s.pq=q;D=((P-L)@_fw)[...];s.ins=(q[...,0]>-1.72)&(q[...,0]<1.77)&(q[...,1]>-1.37)&(q[...,1]<1.52)
        s.pm=np.clip((s.ds-D)/.018,0,1)*s.ins;s.pd=f32(D);s.pfront=(s.da<D-.004)&(s.km>.3);u=(q[...,0]+1.75)/3.6;v=(q[...,1]+1.45)/3.6;s.pu,s.pv=f32(u),f32(v)
        n=384;gy,gx=np.mgrid[:n,:n];pt=np.stack([(gx+.5)/n*3.6-1.75,(gy+.5)/n*3.6-1.45,np.full((n,n),-.07)],-1);hm=np.load('cache/palm.npy');s.pool=Pool(hm,None,n=n,foot=[(c+o)/3.6 for c,o in zip(rot(np.array([.39,-.66,0.]),FY)[:2]+SEAT[:2],(1.75,1.45))])
        s.rf=sum(f32(Rf[k])*w for k,w in(('sky',.5),('city',.9),('lantern',1.2),('eye',.55)));s.ra=f32(Rf['alpha']);s.rb=f32(Rf['bolt']);s.rk=s.rf.shape[1]/W
        # city
        s.c_s,s.c_c,s.c_b=g(C,'sky',(.24,.25,.33)),g(C,'city',(1.05,.92,.86)),g(C,'bolt',(.5,.5,.55));s.ca=f32(C['alpha']);s.cd=np.where(s.ca>.5,f32(C['depth']),1e6).astype(np.float32);s.hor=int(np.flatnonzero((s.ca>.5).mean(1)>.5)[0]);r=np.random.default_rng(2);s.wl=np.clip(lum(s.c_c)*2.2,0,1);s.cell=(f32(r.random((H//5+1,W//4+1))),r.integers(1,7,(H//5+1,W//4+1)))
        s.n1,s.n2=tile_noise(1024,6,1),tile_noise(1024,5,5);s.mt=np.zeros((H,W),np.float32);mx,my=int(W*.815),int(H*.075);yq,xq=np.mgrid[max(0,my-70):my+70,mx-70:mx+70];s.mt[yq,xq]=s.n1[(yq*3)%1024,(xq*3)%1024];s.bolt=bolt(21,W*.66,-60,W*.715,s.hor+30);s.rain=Rain();s.la=f32(La['lantern']);s.la=s.la*f32([.40,.30,.19])/(1+lum(s.la)*.035)[...,None]+f32(La['sky'])*.5;s.laa=f32(La['alpha']);s.hook=proj(seat([-.82,-.26,1.50]))[0];s.traffic();s.steam=[(x,y,k) for x,y,k in zip(r.uniform(0,W,60).astype(int),r.uniform(s.hor+40,H*.62,60).astype(int),r.random(60)) if s.sl[y,x]<.1 and s.cd[y,x]<3500][:16];s.splash_sites(r)
    def traffic(s):
        G=-428.;B=[((95,330),(560,2750),12.5),((-150,420),(-420,2700),11),((560,650),(1500,2500),12),((-60,1500),(1300,1250),13)];s.tr=[]
        for bi,(a,b,h) in enumerate(B):
            a,b=np.array(a,float),np.array(b,float);Ln=np.linalg.norm(b-a);d=(b-a)/Ln;nn=np.array([-d[1],d[0]])
            for lane in(-3,-2,-1,1,2,3):s.tr.append((a+nn*lane*h*.27,d*Ln,Ln,1 if lane>0 else -1,int(Ln/34),9+3*abs(lane)+bi,np.random.default_rng(bi*10+lane+9)))
        s.G=G
    def cars(s,im,t):
        X=[];C=[];A_=[];Wd=[]
        for o,d,Ln,sg,n,k,rg in s.tr:
            js=np.random.default_rng(k+n).random((k,2));i=np.arange(-k-1,n+k+1);sh=k*t/T;u=(i+sg*sh+js[(i)%k,0]*.7)/n
            ok=(u>=0)&(u<1)&(js[i%k,1]>.12);p=o+d*u[ok][:,None];xy,z=proj(np.concatenate([p,np.full((len(p),1),s.G)],1));xi,yi=xy.astype(int).T;v=(xi>=0)&(xi<W)&(yi>=0)&(yi<H);xi,yi,z,xy=xi[v],yi[v],z[v],xy[v];v=(z<s.cd[yi,xi]+14)&(s.sl[yi,xi]<.5);head=(d[1]*sg)<0
            X.append(xy[v]);C.append(np.tile([1.,.86,.62] if head else [1.,.10,.05],(v.sum(),1)));A_.append((1.5 if head else 1.1)*np.clip(900/z[v],.25,1.6)*np.exp(-z[v]/2600));Wd.append(np.clip(2.6*FO/z[v],.8,3.2))
        X=np.concatenate(X);splat(im,f32(X[:,0]),f32(X[:,1]),f32(X[:,0]*0+.5),f32(X[:,0]*0),f32(np.concatenate(A_)),f32(np.concatenate(C)),f32(np.concatenate(Wd)))
    def splash_sites(s,r):
        up=f32(load('all')['normal'])[...,2];ok=(s.al>.9)&(up>.45)&(s.da<16);y,x=np.nonzero(ok);w=1/s.da[y,x]**1.2;i=r.choice(len(y),5200,p=w/w.sum());s.sp=(x[i],y[i],s.da[y[i],x[i]],r.random(5200),r.integers(4,12,5200),r.random((5200,5)))
    def splashes(s,im,t,lit):
        x,y,z,ph,k,q=s.sp;a=((ph+k*t/T)%1.)*T/k;v=a<.16
        x,y,z,a,q=x[v],y[v],z[v],a[v],q[v];px=FO/z;c=lit[np.clip(y-3,0,H-1),x]*.9+f32([.05,.055,.075])
        for m in range(4):
            th=(q[:,m]-.5)*2.4;vx=np.sin(th)*.55;vy=(.9+.7*q[:,4-m]);X=x+vx*a*px;Y=y-(vy*a-4.9*a*a*1.6)*px;f=np.clip(1-a/.16,0,1);splat(im,f32(X),f32(Y),f32(vx*.012*px),f32(-(vy-16*a)*.012*px),f32(f*1.0),f32(c),f32(np.clip(.0016*px,.5,1.8)))
    def frame(s,t,h):
        fl=1+.035*cyc(t,23)+.03*cyc(t,37,1.)+.02*cyc(t,61,2.);ha=1+.03*cyc(t,9)+.02*cyc(t,31,.7);B=0.
        for a,b in((11.0,1.),(11.13,.45),(11.30,.8)):
            if t>=a:B+=b*math.exp(-(t-a)/.075)
        n=lambda sx,sy,vx,vy,st,a=s.n1:flow(a,H//2,W//2,sx,sy,vx,vy,t,T,st);up=lambda a:cv2.resize(a,(W,H),interpolation=cv2.INTER_LINEAR)
        # sky: haze lit by the city below, a veiled moon, rolling cloud, slow search beams
        y=np.clip(s.yy/s.hor,0,1.6);cl=up(n(1.,2.3,46,6,.62));c2=up(n(1.,2.0,80,10,1.5,s.n2));d=ss(.36,.70,cl*.72+c2*.28);m=np.hypot(s.xx-W*.815,s.yy-H*.075);moon=np.exp(-m/360)*.085+np.exp(-m/110)*.10+ss(62,59,m)*(.34+.30*s.mt)
        sky=(f32([.004,.006,.017])+f32([.040,.022,.034])*(y**2.4)[...,None])*(1+.5*d[...,None])+f32([.021,.019,.034])*d[...,None]*(.35+y[...,None])+f32([.62,.68,.82])*(moon*(1-.86*d))[...,None]
        for bx,k,p in((.13,1,0.),(.93,1,2.4)):
            an=.42*cyc(t,k,p)+(.20 if bx<.5 else -.25);ox,oy=bx*W,s.hor+60;u,v=s.xx-ox,oy-s.yy;w=np.abs(u*math.cos(an)-v*math.sin(an));al=u*math.sin(an)+v*math.cos(an);al=np.maximum(al,-60);sky+=f32([.32,.38,.55])*(np.exp(-(w/(9+al*.045))**2)*(al>0)*np.exp(-np.maximum(al,0)/900)*(.05+.34*d))[...,None]
        sky+=f32([.40,.46,.72])*(B*(.05+.85*d*np.exp(-((s.xx-W*.68)/620)**2)))[...,None]
        if B>.02:
            q=s.bolt;bl_=np.zeros_like(sky);splat(bl_,q[:,0],q[:,1],q[:,2],q[:,3],f32(q[:,4]*5.*min(B,1.)),np.tile(f32([[.72,.80,1.]]),(len(q),1)),f32(.8+2.0*q[:,4]));sky+=bl_*(1-.45*d)[...,None]
        # city: windows going on and off, traffic, haze drifting between the towers
        r0,r1=s.cell;tw=.5+.5*np.sin(TAU*(r1*t/T+r0*7));tw=np.where(r0>.80,.25+1.0*ss(.35,.65,tw),1+.10*(tw-.5));tw=f32(np.repeat(np.repeat(tw,5,0),4,1)[:H,:W]);c=s.c_s+s.c_c*(1+(tw-1)*s.wl)[...,None]+s.c_b*B*.75;s.cars(c,t)
        g=up(n(.8,2.6,70,4,.9,s.n2));dz=np.minimum(s.cd,9000);fg=1-np.exp(-(dz/4300)**1.45*(.45+1.0*g));air=f32([.047,.029,.042])+f32([.020,.012,.018])*g[...,None]+f32([.45,.5,.7])*B*.07;c=c*(1-fg[...,None])+air*fg[...,None];o=sky*(1-s.ca[...,None])+c*s.ca[...,None]
        for x,yy,k in s.steam:
            w0=int(26+30*k);h0=int(120+90*k);x0,x1,y0,y1=max(0,x-w0*3),min(W,x+w0*5),max(0,yy-h0),yy
            if y1-y0<20 or x1-x0<20:continue
            Y=(y1-s.yy[y0:y1,x0:x1])/h0;X=(s.xx[y0:y1,x0:x1]-x-w0*2.0*Y**1.4)/(w0*(.35+1.1*Y));q=flow(s.n1,y1-y0,x1-x0,1.,1.,-60.,900.,(t+k*T)%T,T,2.2);al=np.exp(-X*X)*ss(0,.12,Y)*ss(1.,.35,Y)*ss(.34,.72,q)*.55;o[y0:y1,x0:x1]=o[y0:y1,x0:x1]*(1-al[...,None])+f32([.125,.082,.090])*al[...,None]
        for x_,y_,k,p in((.05,.23,7,0),(.155,.205,9,1),(.80,.215,8,2),(.935,.24,7,3),(.985,.22,10,4)):
            xi,yi=int(x_*W),int(s.hor+(y_-.17)*H);e=max(0.,cyc(t,k,p))**6*1.6
            if s.sl[min(yi,H-1),xi]<.1:splat(o,f32([xi]),f32([yi]),f32([.1]),f32([0]),f32([e]),f32([[1.,.10,.06]]),f32([3.2]))
        # the set, with the figure moving a little in the wind
        A_=s.a_s+s.a_l*fl+s.a_e*ha+s.a_b*B*.30;S_=s.s_s+s.s_l*fl+s.s_e*ha+s.s_b*B*.30;wv=lambda k,p,l:np.sin(TAU*k*t/T+p-s.xx/l)
        gst=.65+.35*cyc(t,3,.4);dx=s.wh*gst*(5.0*wv(17,0,70.)+3.0*wv(29,1.3,38.))+s.wc*gst*(1.5*wv(11,2.,60.)+1.0*wv(19,.4,34.));dy=s.wh*gst*(3.4*wv(19,.8,60.)+2.0*wv(31,2.1,33.))+s.wc*gst*1.2*wv(13,1.,50.)+s.wb*1.3*cyc(t,5)
        mx,my=f32(s.xx-dx),f32(s.yy-dy);K=cv2.remap(np.dstack([A_*s.km[...,None],s.km])[...,:4],mx,my,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE);k=np.clip(K[...,3:],0,1);ba=A_*(1-s.kd[...,None])+S_*s.kd[...,None];bl=s.al*(1-s.kd)+s.sl*s.kd;o=o*(1-bl[...,None])+ba
        # the pool
        gx,gy=cv2.Sobel(h,cv2.CV_32F,1,0,ksize=3)/8*34,cv2.Sobel(h,cv2.CV_32F,0,1,ksize=3)/8*34;wn=flow(s.n2,384,384,1.,1.7,150.,60.,t,T,3.1);gx+=cv2.Sobel(wn,cv2.CV_32F,1,0,ksize=3)*.075;gy+=cv2.Sobel(wn,cv2.CV_32F,0,1,ksize=3)*.075
        y0=max(0,int(np.flatnonzero(s.pm.max(1)>0)[0])-2);Z=slice(y0,H);u,v=s.pu[Z]*384,s.pv[Z]*384;nx,ny=[cv2.remap(q,u,v,cv2.INTER_LINEAR) for q in(gx,gy)];z=s.pd[Z];off=FO/np.maximum(z,1)*.62;rx=(s.xx[Z]+nx*off*2.0)*s.rk;ry=(s.yy[Z]-ny*off*3.4)*s.rk
        R=cv2.remap(s.rf+s.rb*B*.5,f32(rx),f32(ry),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE);ra=cv2.remap(s.ra,f32(rx),f32(ry),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)[...,None];sk=(f32([.010,.011,.024])+f32([.060,.036,.050])*np.clip(.18-ny*1.5+nx*.5,0,1.6)[...,None])+f32([.4,.45,.6])*(B*np.clip(.05+.55*np.abs(nx)+.5*np.maximum(-ny,0),0,.6))[...,None];R=np.minimum(R,9.)+sk*np.clip(1-ra,0,1)
        gr=np.clip(1.15-np.abs(z)/9,.2,1);fr=(.10+.62*(1-np.clip(gr,0,1))+.16*np.clip(np.hypot(nx,ny),0,1.5))[...,None];deep=S_[Z]*f32([.10,.20,.23]);w=deep*(1-fr)+R*(fr+.16);pm=s.pm[Z][...,None];o[Z]=o[Z]*(1-pm)+w*pm
        o=o*(1-k)+K[...,:3]
        # the lantern on its hook
        an=.030*cyc(t,8)+.016*cyc(t,13,1.1);Mr=cv2.getRotationMatrix2D((float(s.hook[0]),float(s.hook[1])),math.degrees(an),1.);x0,x1,y0b=int(s.hook[0]-190),int(s.hook[0]+190),int(min(H,s.hook[1]+560));Mr[0,2]-=x0;la=cv2.warpAffine(np.dstack([s.la*fl,s.laa]),Mr,(x1-x0,y0b),flags=cv2.INTER_LINEAR);la[:max(0,int(s.hook[1])-6)]=0;o[:y0b,x0:x1]=o[:y0b,x0:x1]*(1-la[...,3:])+la[...,:3]
        s.splashes(o,t,np.minimum(o,2.5))
        # air in front, then rain at its true depth: it goes behind whatever is nearer
        mist=up(n(1.,2.2,95,8,.8));dn=np.minimum(s.da,60);fz=(1-np.exp(-np.maximum(dn-7,0)/150))*(.4+1.*mist)*s.al;o=o*(1-fz[...,None])+air*fz[...,None]
        X,Y,DX,DY,a,w_,D=s.rain.draw(t,.10+.018*cyc(t,2));xi,yi=np.clip(X,0,W-1).astype(int),np.clip(Y+DY*.5,0,H-1).astype(int);vis=(D<np.minimum(s.da[yi,xi],s.pd[yi,xi]*0+1e6))&(X>-40)&(X<W+40)&(Y>-200)&(Y<H+60);X,Y,DX,DY,a,w_,D=[q[vis] for q in(X,Y,DX,DY,a,w_,D)]
        lc=proj(seat([-.82,-.26,.98]))[0];r2=((X-lc[0])**2+(Y-lc[1])**2)/(330.**2);col=f32([.115,.120,.165])*(1+3.5*B)+f32([1.,.52,.18])*(1.0*fl/(1+3.2*r2)*np.exp(-np.abs(D-4.6)/3.2))[:,None]+f32([.10,.06,.07])*np.clip(Y/H,0,1)[:,None];rn=np.zeros_like(o);splat(rn,f32(X),f32(Y),f32(DX),f32(DY),f32(a),f32(col),f32(w_));o+=rn
        gl=np.hypot(s.xx-lc[0],s.yy-lc[1]);o+=f32([1.,.50,.17])*(fl*(.036*np.exp(-gl/150)+.015*np.exp(-gl/470))*(.7+.6*mist))[...,None]
        return o
def finish(o,i,scale=1.):
    b=np.zeros((H//2,W//2,3),np.float32);q=cv2.resize(np.minimum(o,14.),(W//2,H//2),interpolation=cv2.INTER_AREA)
    for k,sg in((.42,3),(.28,9),(.18,26),(.12,70)):
        f=max(1,int(sg/3));z=cv2.resize(q,None,fx=1/f,fy=1/f,interpolation=cv2.INTER_AREA);b+=k*cv2.resize(cv2.GaussianBlur(z,(0,0),sg/f),(W//2,H//2),interpolation=cv2.INTER_LINEAR)
    o=o*.86+cv2.resize(b,(W,H),interpolation=cv2.INTER_LINEAR)*.17;yy,xx=np.ogrid[-1:1:H*1j,-1:1:W*1j];o=o*(1-.24*np.clip((xx*xx*.8+yy*yy*.6),0,1.4)**1.4)[...,None].astype(np.float32)*2.05
    x=np.maximum(o,0);x=x*(2.51*x+.03)/(x*(2.43*x+.59)+.14);x=np.clip(x,0,1)**(1/2.2);m=lum(x)[...,None];x=m+(x-m)*1.04
    if scale!=1:x=cv2.resize(x,None,fx=scale,fy=scale,interpolation=cv2.INTER_AREA)
    g=np.random.default_rng(i).normal(0,.0075,x.shape[:2]).astype(np.float32)[...,None];return (np.clip(x+g*(1-x*.6),0,1)*255+.5).astype(np.uint8)
from cam import _f as _fw
if __name__=='__main__':
    m=sys.argv[1];s=Film();FPS=30
    if m=='still':
        for t_ in sys.argv[2].split(','):
            t=float(t_);n=s.pool.N;s.pool.h[:]=0;s.pool.p[:]=0
            for i in range(int(t*FPS)-300,int(t*FPS)+1):h=s.pool.frame(i%n)
            a=time.time();o=s.frame(t,h);im=finish(o,int(t*FPS));print('t',t,'seconds per frame',round(time.time()-a,2),flush=True);cv2.imwrite(sys.argv[3].replace('%',t_),im[...,::-1])
    else:
        sc=float(sys.argv[3]);N=int(T*FPS);w,h_=int(W*sc),int(H*sc);p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{w}x{h_}','-r',str(FPS),'-i','-','-c:v','libx264','-preset','slow','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',sys.argv[2]],stdin=subprocess.PIPE)
        for i in range(N):h=s.pool.frame(i)       # one silent loop so the water has settled into its cycle
        a=time.time()
        for i in range(N):
            p.stdin.write(finish(s.frame(i/FPS,s.pool.frame(i)),i,sc).tobytes())
            if i%20==0:print(i,round(time.time()-a),flush=True)
        p.stdin.close();p.wait();print('DONE',round(time.time()-a))
