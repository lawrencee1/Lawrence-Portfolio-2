"""find frames where a snowflake passes very close to the camera. usage: flakes.py shot ... ; add --fix to patch them from the neighbouring frame"""
import sys,os
import numpy as np
from PIL import Image,ImageFilter
from concurrent.futures import ProcessPoolExecutor
D='WORKDIR/out/anim/'
def one(s):
    d=D+s+'/';fs=sorted(f for f in os.listdir(d) if f[0]=='f' and f.endswith('.png') and 'tmp' not in f);o=[]
    L=[np.asarray(Image.open(d+f).convert('RGB').resize((320,180),Image.BOX)).astype('i2') for f in fs]
    for i,a in enumerate(L):
        nb=[L[j] for j in(i-1,i+1) if 0<=j<len(L)]
        g=a.min(2);df=np.min([g-b.min(2) for b in nb],0);m=((df>18)&(a.max(2)-g<26)&(g>150)).astype('u1')*255
        e=np.asarray(Image.fromarray(m).filter(ImageFilter.MinFilter(15)))
        if e.any():
            y,x=np.nonzero(e);o.append((i,4*int(x.min())-60,4*int(y.min())-60,4*int(x.max())+60,4*int(y.max())+60))
    return s,o
if __name__=='__main__':
    ids=[a for a in sys.argv[1:] if a[0]!='-']
    with ProcessPoolExecutor(2) as p:
        for s,o in p.map(one,ids):print(s,o)
    if '--fix' in sys.argv:
        for s in ids:
            B=one(s)[1];bad=[q[0] for q in B]
            for i,x0,y0,x1,y1 in B:
                n=[j for j in(i-1,i+1) if os.path.exists(f'{D}{s}/f{j:04d}.png') and j not in bad][0]
                a=Image.open(f'{D}{s}/f{i:04d}.png').convert('RGB');b=Image.open(f'{D}{s}/f{n:04d}.png').convert('RGB')
                m=Image.new('L',a.size,0);m.paste(255,(max(0,x0-60),max(0,y0-60),min(a.width,x1+60),min(a.height,y1+60)));a.paste(b,(0,0),m.filter(ImageFilter.GaussianBlur(5)));a.save(f'{D}{s}/f{i:04d}.png');print('patched',s,i,'from',n)
