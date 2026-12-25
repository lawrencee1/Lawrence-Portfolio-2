"""join finished shots, burn the text, add the sound. usage: join.py out.mp4 [crf] | join.py --part s05 out.mp4 (one scene)"""
import subprocess,sys,os
from cues import *
from PIL import Image,ImageFilter,ImageEnhance
SH=B+'edit/shots/'
def dur(f):return float(subprocess.run(['ffprobe','-v','error','-count_packets','-select_streams','v','-show_entries','stream=nb_read_packets','-of','csv=p=0',f],capture_output=True,text=True).stdout)/24
part=sys.argv[2] if sys.argv[1]=='--part' else None;out=sys.argv[3] if part else sys.argv[1];crf='19' if part else (sys.argv[2] if len(sys.argv)>2 else '19')
L=[];bad=[]
for s in ([part] if part else plan.P):
    for x in SC[s]['shots']:
        f=SH+x['id']+'.mp4'
        if not os.path.exists(f):bad.append(x['id']);continue
        d=dur(f)
        if abs(d-x['dur'])>.03:bad.append((x['id'],d,x['dur']))
        L.append(f)
if bad:print('PROBLEM',bad);sys.exit(1)
if not part:
    im=Image.open(B+'out/anim/s17_wide/f0060.png').convert('RGB').resize((1920,1080),3).filter(ImageFilter.GaussianBlur(26));im=ImageEnhance.Brightness(im).enhance(.22);im.save(B+'edit/end.png')
    subprocess.run(['ffmpeg','-v','error','-y','-loop','1','-r','24','-i',B+'edit/end.png','-t',str(END),'-vf',f'fade=in:0:14,fade=out:st={END-.7}:d=0.6,format=yuv420p','-c:v','libx264','-preset','veryfast','-crf','13','-g','48','-video_track_timescale','24000',SH+'end.mp4'],check=True);L.append(SH+'end.mp4')
open(B+'edit/list.txt','w').write(''.join(f"file '{f}'\n" for f in L))
o=OFF[part] if part else 0;vf=f"setpts=PTS+{o}/TB,ass=text.ass:fontsdir=../audio/fonts,setpts=PTS-{o}/TB";a=['-ss',str(o),'-t',str(SC[part]['dur'])] if part else []
r=subprocess.run(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i',B+'edit/list.txt',*a,'-i',B+'edit/mix'+{'local':'_local','none':'_none'}.get(os.environ.get('NARR'),'')+'.wav','-map','0:v','-map','1:a','-vf',vf,'-c:v','libx264','-preset',os.environ.get('PRESET','medium') if not part else 'veryfast','-crf',crf,'-pix_fmt','yuv420p','-r','24','-c:a','aac','-b:a','192k','-movflags','+faststart','-shortest',out],cwd=B+'edit');print(r.returncode,out,os.path.getsize(out)//1e6,'MB')
