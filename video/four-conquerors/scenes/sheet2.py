import sys,glob,os
from PIL import Image,ImageDraw
D='WORKDIR/out/anim/prev/'
out=sys.argv[1];w=int(sys.argv[2]);cols=int(sys.argv[3]);rows=[]
ims=[]
for n in sys.argv[4:]:
    for f in sorted(glob.glob(D+n+'/f*.png')):
        if f.endswith('tmp.png'):continue
        im=Image.open(f).convert('RGB');im=im.resize((w,int(im.height*w/im.width)));ImageDraw.Draw(im).text((4,3),n+' '+os.path.basename(f)[1:5],fill=(255,255,0));ims.append(im)
h=ims[0].height;R=(len(ims)+cols-1)//cols;S=Image.new('RGB',(w*cols,h*R))
for i,im in enumerate(ims):S.paste(im,((i%cols)*w,(i//cols)*h))
S.save(out,quality=88);print(S.size,len(ims))
