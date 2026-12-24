import sys,json,os,time,pickle;sys.path.insert(0,'.')
from engine import *
SEED=int(sys.argv[1]);D='table'
g=Game(SEED);last={}
for i in IDS:os.makedirs(f'{D}/{i}',exist_ok=True)
w=None;allorders=[]
while w is None:
    y=g.year+1;al=g.alive()
    for i in al:
        open(f'{D}/{i}/.tmp','w').write(g.brief(i,last));os.rename(f'{D}/{i}/.tmp',f'{D}/{i}/brief_{y}.txt')
    pend=not g.k['napoleon']['alive']
    t=time.time();O={}
    while len(O)<len(al) and time.time()-t<420:
        for i in al:
            p=f'{D}/{i}/orders_{y}.json'
            if i not in O and os.path.exists(p):
                try:O[i]=json.load(open(p))
                except Exception as e:print('bad',i,e)
        time.sleep(.5)
    for i in al:
        if i not in O:g.ev('missed_orders',who=i);print('MISSED',i,y,flush=True)
    last=O;allorders.append(O);prev=set(al);w=g.resolve(O)
    for i in prev-set(g.alive()):open(f'{D}/{i}/brief_{y+1}.txt','w').write("OUT: "+json.dumps([e for e in g.log if e['year']==y and e['type'] in('fall','battle','alexander_dies','collapse')]))
    json.dump(dict(seed=SEED,weather=g.weather,hard=g.hard,log=g.log,orders=allorders,winner=w),open('match.json','w'),indent=1)
    print('year',y,'done',{i:(g.power(i) if g.k[i]['alive'] else 'out') for i in IDS},'hill',g.hill,flush=True)
for i in IDS:open(f'{D}/{i}/over.txt','w').write(f'GAME OVER. Winner: {NAME.get(w,w)}')
print('WINNER',w)
