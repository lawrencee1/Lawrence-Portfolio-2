import sys,collections;sys.path.insert(0,'.')
from engine import *
def bot(g,i,R,sty):
    k=g.k[i];o=dict(diary='x',tax='normal',marches=[],recruit={},build={});y=g.year+1
    if k['happy']<40:o['tax']='low';o['feast']=k['gold']>150
    mouths=k['people']+size(g.total(i));need=mouths>30*k['farms']*g.weather[y-1]
    if need or y<4:o['build']={'farm':min(3,k['gold']//150)}
    if R.random()<.3:o['build']['wall']=1
    gold=k['gold']-60*o['build'].get('farm',0)-120*o['build'].get('wall',0)
    if i=='napoleon':o['recruit']={'siege':gold//200,'infantry':int(gold*.4//5)}
    elif i=='genghis':o['recruit']={'cavalry':int(gold*.8//6)}
    else:o['recruit']={'siege':gold//320,'cavalry':int(gold*.3//12),'infantry':int(gold*.3//5)}
    foes=[j for j in g.alive() if j!=i]
    if not foes:return o
    h=k['home'];mine=h['infantry']+2.2*h['cavalry']
    if i=='suntzu':o['spy_on']=R.choice(foes);o['discord']=max(foes,key=g.power) if gold>200 else None
    weak=min(foes,key=lambda j:size(g.k[j]['home'])*(1+.5*g.k[j]['wall'])+.15*g.k[j]['people'])
    w=(size(g.k[weak]['home'])*1.2+.15*g.k[weak]['people'])*(1+.5*max(0,g.k[weak]['wall']-.5*h['siege']))
    ledx=1.4 if i=='alexander' else 1
    if mine*ledx>w*sty*1.25 and y>3:o['marches'].append(dict(**{'from':'home'},to=weak,infantry=int(h['infantry']*.85),cavalry=int(h['cavalry']*.85),siege=h['siege'],mode='attack',lead=True,forced_march=not g.hard[y-1]))
    elif g.hill!=i and mine>size(g.hill_army)*1.5*sty:o['marches'].append(dict(**{'from':'home'},to='hill',infantry=int(h['infantry']*.6),cavalry=int(h['cavalry']*.6),siege=0,lead=True))
    elif i=='genghis' and h['cavalry']>12:o['marches'].append(dict(**{'from':'home'},to=R.choice(foes),cavalry=h['cavalry']//2,mode='raid'))
    return o
if __name__=='__main__':
    C=collections.Counter();Y=collections.Counter();F=collections.Counter();N=1500
    for s in range(N):
        g=Game(s);R=random.Random(s*7+1);sty={i:R.uniform(.8,1.5) for i in IDS};w=None
        while w is None:w=g.resolve({i:bot(g,i,R,sty[i]) for i in g.alive()});[g.brief(i,{'suntzu':{'spy_on':'genghis'}}) for i in g.alive() if g.year<15] if s<30 else 0
        C[w]+=1;Y[g.year]+=1
        for e in g.log:F[e['type']]+=1
    print({k:round(v/N,2) for k,v in C.items()});print(sorted(Y.items()));print({k:round(v/N,2) for k,v in F.items()})
