"""Night facades: albedo, emission and roughness/height, 0.1 m per pixel, 204.8 m square, every window different."""
import numpy as np,cv2,sys
from multiprocessing import Pool
S=2048
def smooth(r,n,k):
    a=r.random((n,n)).astype(np.float32);return cv2.resize(a,(S,S),interpolation=cv2.INTER_CUBIC) if k else a
WARM=[(1,.60,.27),(1,.70,.38),(1,.52,.20),(1,.80,.55),(.92,.93,1.0),(.75,.88,1.0),(1,.74,.44),(1,.62,.30)]
def make(i):
    r=np.random.default_rng(100+i);kind=['resi','glass','resi','office','resi2','glass','office','hotel','resi2','band','resi','glass'][i]
    alb=np.zeros((S,S,3),np.float32);em=np.zeros((S,S,3),np.float32);aux=np.zeros((S,S,3),np.float32) # r rough, g metal/glass, b height
    fh={'resi':30,'resi2':29,'glass':40,'office':37,'hotel':32,'band':36}[kind]
    ww={'resi':16,'resi2':22,'glass':15,'office':26,'hotel':34,'band':48}[kind]
    gx={'resi':12,'resi2':10,'glass':2,'office':6,'hotel':14,'band':3}[kind]
    wh={'resi':14,'resi2':16,'glass':35,'office':24,'hotel':17,'band':17}[kind]
    wall=np.array({'resi':(.30,.27,.26),'resi2':(.36,.30,.25),'glass':(.05,.055,.065),'office':(.20,.20,.21),'hotel':(.27,.23,.20),'band':(.34,.33,.32)}[kind])*r.uniform(.7,1.15)
    alb[:]=wall;aux[...,0]=.72;aux[...,2]=.5
    st=cv2.resize(r.random((8,220)).astype(np.float32),(S,S),interpolation=cv2.INTER_CUBIC);st2=cv2.resize(r.random((64,64)).astype(np.float32),(S,S),interpolation=cv2.INTER_CUBIC)
    alb*=(.55+.45*st+.25*st2)[...,None]
    lit={'resi':.27,'resi2':.30,'glass':.15,'office':.20,'hotel':.32,'band':.17}[kind]
    y=2
    fl=0
    while y+fh<=S:
        x=gx//2
        officefloor=r.random()<(.10 if kind in('glass','office','band') else 0);fc=np.array(WARM[r.integers(3,6)]);fb=r.uniform(.35,1.0)
        if kind in('resi','resi2') and fl%18==17:   # refuge floor
            alb[y:y+fh]*=.25;y+=fh;fl+=1;continue
        # slab edge / spandrel
        alb[y:y+3]*=1.25;aux[y:y+3,:,2]=.8
        col=0
        while x+ww<=S:
            y0=y+ (fh-wh)//2+1;y1=y0+wh;x0=x;x1=x+ww
            g=r.uniform(.6,1.25);alb[y0:y1,x0:x1]=np.array((.018,.022,.028))*g;aux[y0:y1,x0:x1,0]=.07;aux[y0:y1,x0:x1,1]=1;aux[y0:y1,x0:x1,2]=.2
            on=(r.random()<.86) if officefloor else (r.random()<lit*(1.25 if kind[:4]=='resi' else .55))
            if on:
                c=fc if officefloor else np.array(WARM[r.choice(8,p=[.24,.17,.15,.10,.09,.05,.10,.10])]);b=(fb if officefloor else r.lognormal(-.75,.62))
                h,w=y1-y0,x1-x0;yy,xx=np.mgrid[0:h,0:w].astype(np.float32);yy/=h;xx/=w
                # a ceiling light inside, brighter near the top, furniture dark low down
                cx=r.uniform(.2,.8);g_=(.40+.75*np.exp(-((xx-cx)**2/.10+(yy-.12)**2/.16)))*(1-.45*np.clip((yy-.62)/.38,0,1)*r.uniform(.3,1))
                if r.random()<.55:   # curtains or a part-drawn blind
                    q=r.random()
                    if q<.4:e=r.uniform(.15,.4);g_*=np.where((xx<e)|(xx>1-e*r.uniform(.4,1)),.34+.10*np.sin(xx*70),1)
                    elif q<.75:g_*=np.where(yy<r.uniform(.2,.8),.42,1)
                    else:g_*=.5+.12*np.sin(xx*60)
                if r.random()<.2:
                    a=r.integers(0,max(1,w-4));t=r.integers(h//3,h);g_[t:,a:a+r.integers(2,6)]*=.15
                em[y0:y1,x0:x1]=np.maximum(em[y0:y1,x0:x1],(g_*b)[...,None]*c)
            # frames
            for k in range(0,ww+1,max(5,ww//(2 if kind!='band' else 6))):
                xk=min(x0+k,S-1);em[y0:y1,xk:xk+1]*=.18;alb[y0:y1,xk:xk+1]=wall*.5;aux[y0:y1,xk:xk+1,0]=.5;aux[y0:y1,xk:xk+1,2]=.6
            if kind[:4]=='resi':
                if r.random()<.42:   # air-conditioner on the wall
                    a=x1+1;alb[y1-7:y1-1,a:a+7]=.42*r.uniform(.5,1);aux[y1-7:y1-1,a:a+7,2]=1;alb[y1-1:y1+4,a+2:a+4]*=.5
                if kind=='resi2' and col%4==0:alb[y1:y1+4,x0-2:x1+2]=wall*1.5;aux[y1:y1+4,x0-2:x1+2,2]=1
            x+=ww+gx*(1 if kind[:4]!='resi' or col%4 else 3);col+=1
        y+=fh;fl+=1
    if kind in('glass','office'):   # vertical fins
        for x in range(0,S,60 if kind=='glass' else 128):alb[:,x:x+3]=wall*2.0;em[:,x:x+3]*=.05;aux[:,x:x+3,2]=1;aux[:,x:x+3,0]=.35
    if kind=='resi':
        for x in range(0,S,216):alb[:,x:x+26]*=.42;em[:,x:x+26]*=0.0;aux[:,x:x+26,2]=0
    em=np.clip(em,0,4)
    cv2.imwrite(f'tex/f{i}_a.png',(np.clip(alb,0,1)**(1/2.2)*255).astype(np.uint8)[...,::-1])
    cv2.imwrite(f'tex/f{i}_e.png',(np.clip(em/4,0,1)**(1/2.2)*255).astype(np.uint8)[...,::-1])
    cv2.imwrite(f'tex/f{i}_x.png',(np.clip(aux,0,1)*255).astype(np.uint8)[...,::-1]);return i
if __name__=='__main__':
    with Pool(4) as p:print(p.map(make,range(12)))
