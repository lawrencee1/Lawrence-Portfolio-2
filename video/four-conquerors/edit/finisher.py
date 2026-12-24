"""finish shots as soon as they are fully rendered. stops when all are done"""
import time,subprocess
from cut import *
ids=[x['id'] for q in SC.values() for x in q['shots']]
while True:
    todo=[i for i in ids if not (os.path.exists(OUT+i+'.mp4') and os.path.exists(OUT+i+'.ok'))]
    if not todo:print('ALL DONE',flush=True);break
    r=[i for i in todo if ready(i)]
    if not r:time.sleep(20);continue
    try:make(r[0]);open(OUT+r[0]+'.ok','w').write('1')
    except Exception as e:print('ERROR',r[0],repr(e),flush=True);time.sleep(30)
