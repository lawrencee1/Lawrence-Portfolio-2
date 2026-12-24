"""finish shots as soon as they are fully rendered. stops when all are done"""
import time,subprocess
from cut import *
def newest(i):
    m=[]
    for d in([D+i,D+i+'h'] if i in HALF else [D+i]):
        if not os.path.isdir(d):return 9e18
        m.append(max((os.path.getmtime(d+'/'+f) for f in os.listdir(d) if f.endswith('.png')),default=9e18))
    return max(m)
def good(i):
    """finished, and made from the frames that are on disk now"""
    o=OUT+i+'.ok';return os.path.exists(OUT+i+'.mp4') and os.path.exists(o) and float(open(o).read() or 0)>=newest(i)
ids=[x['id'] for q in SC.values() for x in q['shots']]
while True:
    todo=[i for i in ids if not good(i)]
    if not todo:print('ALL DONE',flush=True);break
    r=[i for i in todo if ready(i)]
    if not r:time.sleep(20);continue
    try:n=newest(r[0]);make(r[0]);open(OUT+r[0]+'.ok','w').write(repr(n))
    except Exception as e:print('ERROR',r[0],repr(e),flush=True);time.sleep(30)
