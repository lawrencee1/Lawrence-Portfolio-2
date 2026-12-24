"""renders queued sets one after another. usage: worker.py queuefile ; each line: setA s05 [names]"""
import sys,subprocess,os,time,fcntl
q=sys.argv[1];D='WORKDIR/blend'
while True:
    with open(q,'r+') as f:
        fcntl.flock(f,fcntl.LOCK_EX);L=[l for l in f.read().split('\n') if l.strip()]
        job=L.pop(0) if L else None;f.seek(0);f.truncate();f.write('\n'.join(L)+('\n' if L else ''))
    if not job:time.sleep(5);continue
    if job.strip()=='STOP':break
    f,s,*n=job.split();t=time.time();print('start',job,time.strftime('%H:%M'),flush=True)
    p=subprocess.run([D+'/../venv/bin/python','-W','ignore',f+'.py',s,n[0] if n else 'all','final'],cwd=D,env={**os.environ,'TH':'2'},capture_output=True,text=True)
    for l in (p.stdout+p.stderr).split('\n'):
        if l.startswith('>>') or 'Error' in l or 'MISSING' in l:print(l,flush=True)
    print('end',job,p.returncode,f'{(time.time()-t)/60:.1f} min',flush=True)
