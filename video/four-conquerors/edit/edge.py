"""find cropped shots where something crosses the edge of the crop, which would leave a piece behind on the still background"""
import sys
from cut import *
def chk(sid):
    d=D+sid+'/';bx=json.load(open(d+'box.json'))['box'];pl=np.asarray(Image.open(d+'plate.png').convert('RGB')).astype('f4');fs=sorted(f for f in os.listdir(d) if f[0]=='f' and f.endswith('.png'));w0=0;out={}
    for f in fs[::2]+fs[-1:]:
        a=np.asarray(Image.open(d+f).convert('RGB')).astype('f4');h,w=a.shape[:2];x=min(round(bx[0]*W0),W0-w);y=min(round((1-bx[3])*H0),H0-h);p=pl[y:y+h,x:x+w];e=np.abs(a-p).mean(2)
        for nm,s,on in(('left',e[:,2:18],x>0),('right',e[:,-18:-2],x+w<W0),('top',e[2:18].T,y>0),('bottom',e[-18:-2].T,y+h<H0)):
            if not on:continue
            k=len(s)//16*16;v=s[:k].reshape(-1,16,16).mean((1,2));m=float(v.max())
            if m>out.get(nm,(0,))[0]:out[nm]=(round(m,1),f[1:5],int(v.argmax()*16+(y if nm in('left','right') else x)))
    return out
if __name__=='__main__':
    ids=sys.argv[1:] or [x for x in sorted(os.listdir(D)) if re.match(r's\d\d_',x) and os.path.exists(D+x+'/box.json') and os.path.exists(D+x+'/plate.png')]
    from concurrent.futures import ThreadPoolExecutor
    for i,o in zip(ids,ThreadPoolExecutor(3).map(chk,ids)):print(('CHECK ' if max(v[0] for v in o.values())>14 else 'ok    ')+i,o,flush=True)
