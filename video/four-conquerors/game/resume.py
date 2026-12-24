import sys,json,os,time;sys.path.insert(0,'.')
from engine import *
m=json.load(open('match_voided_ending.json'));g=Game(m['seed']);last={};D='table';hist=[]
for O in m['orders']:
    for i in g.alive():g.brief(i,last)
    last=O;w=g.resolve(O);hist.append(O)
a=[e for e in g.log if e['type'] in('battle','fall','march','raid')];b=[e for e in m['log'] if e['type'] in('battle','fall','march','raid') and not(e['type']=='fall' and e.get('how')=='collapse')]
print('replay identical:',json.dumps(a)==json.dumps(b),'winner after y10:',w)
for i in IDS:
    p=f'{D}/{i}/over.txt'
    if os.path.exists(p):os.remove(p)
while w is None:
    y=g.year+1;al=g.alive()
    for i in al:
        open(f'{D}/{i}/.tmp','w').write(g.brief(i,last));os.rename(f'{D}/{i}/.tmp',f'{D}/{i}/brief_{y}.txt')
    t=time.time();O={}
    while len(O)<len(al) and time.time()-t<500:
        for i in al:
            p=f'{D}/{i}/orders_{y}.json'
            if i not in O and os.path.exists(p):
                try:O[i]=json.load(open(p))
                except Exception as e:print('bad',i,e)
        time.sleep(.5)
    for i in al:
        if i not in O:print('MISSED',i,y,flush=True)
    last=O;hist.append(O);prev=set(al);w=g.resolve(O)
    for i in prev-set(g.alive()):open(f'{D}/{i}/brief_{y+1}.txt','w').write("OUT")
    json.dump(dict(seed=m['seed'],weather=g.weather,hard=g.hard,log=g.log,orders=hist,winner=w),open('match.json','w'),indent=1)
    print('year',y,{i:(g.power(i) if g.k[i]['alive'] else 'out') for i in IDS},'hill',g.hill,flush=True)
for i in IDS:open(f'{D}/{i}/over.txt','w').write(f'GAME OVER. Winner: {NAME.get(w,w)}')
print('WINNER',w)
