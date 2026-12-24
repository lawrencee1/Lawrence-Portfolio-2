"""contact sheet from finished shots of the given scenes. usage: look.py out.jpg s03 [s04 ...]"""
import sys,os,subprocess
from cues import *
from PIL import Image,ImageDraw
T=[]
for s in sys.argv[2:]:
    for x in SC[s]['shots']:
        f=B+f"edit/shots/{x['id']}.mp4"
        if not os.path.exists(f):print('not finished yet',x['id']);continue
        for k in((.12,.5,.88) if x['dur']>3 else (.2,.8)):T.append((x['id'],f,x['dur']*k))
P=[subprocess.Popen(['ffmpeg','-v','error','-ss',f'{t:.2f}','-i',f,'-frames:v','1','-vf','scale=480:-1','-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE) for _,f,t in T]
W=Image.new('RGB',(1920,270*((len(T)+3)//4)))
for i,((n,_,t),p) in enumerate(zip(T,P)):
    im=Image.frombytes('RGB',(480,270),p.stdout.read());ImageDraw.Draw(im).text((4,2),f'{n} {t:.1f}s',fill=(255,255,0));W.paste(im,((i%4)*480,(i//4)*270))
W.save(sys.argv[1],quality=88)
