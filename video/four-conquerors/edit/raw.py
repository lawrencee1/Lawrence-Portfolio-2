"""sheet of rendered frames. usage: raw.py out.jpg cols shot ..."""
import sys,os
from PIL import Image,ImageDraw
D='WORKDIR/out/anim/';C=int(sys.argv[2]);T=[]
for i in sys.argv[3:]:
    n=len([f for f in os.listdir(D+i) if f[0]=='f' and f.endswith('.png')])
    for k in(.08,.36,.64,.92):T.append((i,int(k*n)))
w=1920//C;h=w*9//16;W=Image.new('RGB',(1920,h*((len(T)+C-1)//C)))
for q,(i,k) in enumerate(T):
    im=Image.open(f'{D}{i}/f{k:04d}.png').convert('RGB').resize((w,h),3);ImageDraw.Draw(im).text((4,2),f'{i} {k}',fill=(255,255,0));W.paste(im,((q%C)*w,(q//C)*h))
W.save(sys.argv[1],quality=88)
