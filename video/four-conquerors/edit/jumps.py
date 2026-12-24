"""frames where something changes at once (a king swaps, a thing appears), so no in-between frame should be made there"""
import sys,os
import numpy as np
from PIL import Image
def jumps(fr):
    s=[np.asarray(Image.fromarray(f).resize((320,180),Image.BOX)).astype('f4') for f in fr];n=len(s)
    # share of small blocks that change strongly from one frame to the next
    r=np.array([(np.abs(s[i+1]-s[i]).mean(2).reshape(18,10,32,10).mean((1,3))>26).mean() for i in range(n-1)]);o=[]
    for i in range(n-1):
        w=np.r_[r[max(0,i-4):i],r[i+1:i+5]]
        if len(w) and r[i]>.02 and r[i]>2.6*np.median(w)+.012 and r[i]>=1.6*np.sort(w)[-2]:o.append((i,round(float(r[i]),3),round(float(np.median(w)),3)))
    return o
if __name__=='__main__':
    D='WORKDIR/out/anim/'
    from concurrent.futures import ProcessPoolExecutor
    def one(i):
        fs=sorted(f for f in os.listdir(D+i) if f[0]=='f' and f.endswith('.png'));return i,jumps([np.asarray(Image.open(f'{D}{i}/{f}').convert('RGB').resize((640,360),Image.BOX)) for f in fs])
    ids=sys.argv[1:] or sorted(x for x in os.listdir(D) if x[0]=='s' and x[3:4]=='_' and os.path.isdir(D+x))
    with ProcessPoolExecutor(3) as p:
        for i,j in p.map(one,ids):
            if j:print(i,[(a,round(a/12,2),b,c) for a,b,c in j])
