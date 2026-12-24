import json,random,os,sys,time,math,copy
IDS=['suntzu','genghis','alexander','napoleon']
NAME={'suntzu':'Sun Tzu','genghis':'Genghis Khan','alexander':'Alexander','napoleon':'Napoleon'}
U=['infantry','cavalry','siege']
def army(i=0,c=0,s=0): return {'infantry':i,'cavalry':c,'siege':s}
def size(a): return a['infantry']+a['cavalry']+3*a['siege']
def add(a,b):
    for u in U:a[u]+=b[u]
def sub(a,b):
    for u in U:a[u]-=b[u]
def num(x):
    try:return max(0,int(x))
    except Exception:return 0
class Game:
    def __init__(g,seed):
        g.r=random.Random(seed); g.year=0; g.hill=None; g.hill_army=army(); g.transit=[]; g.log=[]; g.letters=[]
        g.k={i:dict(alive=True,people=100,gold=300,food=180,happy=60,farms=4,markets=1,wall=1,home=army(20,5,0),away=0,zero=0,oath=[],fallen=None,returned=False,castles=[NAME[i]],diary='',holder=None,vassal_of=None) for i in IDS}
        g.weather=[]; g.hard=[]
        for y in range(1,16):
            g.weather.append(round(max(.3,1.02-.047*(y-1)+g.r.uniform(-.07,.07)),2)); g.hard.append(g.r.random()<(.1+.03*y))
    def ev(g,t,**k): g.log.append(dict(year=g.year,type=t,**k))
    def alive(g): return [i for i in IDS if g.k[i]['alive']]
    def total(g,i):
        a=copy.deepcopy(g.k[i]['home'])
        if g.hill==i:add(a,g.hill_army)
        for t in g.transit:
            if t['who']==i:add(a,t['army'])
        return a
    def power(g,i):
        k=g.k[i];a=g.total(i)
        return round(k['people']+3*(a['infantry']+a['cavalry'])+20*a['siege']+k['gold']/10+(100 if g.hill==i else 0))
    def strength(g,i,a,defending,castle=False,wall=0,foe=None,lead=False):
        s=a['infantry']*(1.2 if defending else 1)+a['cavalry']*(1.5 if defending else 2.2)+a['siege']*(5 if i=='napoleon' else 3)
        if lead and i=='alexander': s*=1.4
        if foe and foe in g.k[i]['oath']: s*=1.25
        if castle and not defending:
            if i=='suntzu':s*=.8
            if i=='napoleon' and g.hard[g.year-1]:s*=.75
        return s*g.r.uniform(.85,1.15)
    def cut(g,a,f):
        for u in U:a[u]=max(0,int(round(a[u]*(1-f))))
    def happy(g,i,d): g.k[i]['happy']=max(0,min(100,g.k[i]['happy']+d))
    def fall(g,loser,victor,how,policy='spare'):
        L=g.k[loser];
        if not L['alive']:return
        L['alive']=False;L['fallen']=g.year;L['holder']=victor
        if g.hill==loser: g.hill=None;g.hill_army=army();g.ev('hill_empty')
        g.transit=[t for t in g.transit if t['who']!=loser]
        if victor:
            V=g.k[victor]
            if how=='submit':
                V['gold']+=L['gold'];V['food']+=L['food'];V['people']+=L['people'];add(V['home'],L['home']);V['farms']+=L['farms'];V['markets']+=L['markets']; L['vassal_of']=victor
            elif policy=='burn':
                V['gold']+=L['gold'];V['food']+=L['food'];V['people']+=int(L['people']*.1)
                for j in g.alive():
                    if j!=victor:g.happy(j,-10)
            else:
                V['gold']+=L['gold']//2;V['food']+=L['food']//2;V['people']+=int(L['people']*.6);V['farms']+=L['farms']//2;g.happy(victor,-4)
            nm='Alexandria-in-'+{'suntzu':'the-East','genghis':'the-Steppe','napoleon':'the-West'}.get(loser,'') if victor=='alexander' else NAME[loser]
            V['castles'].append(nm)
        g.ev('fall',who=loser,by=victor,how=how,policy=policy if how=='siege' else None,loot=dict(gold=L['gold'],food=L['food'],people=L['people']))
        L['left']=dict(people=L['people']); L['home']=army(); L['gold']=L['food']=0
    def alex_risk(g,lead):
        if not lead or not g.k['alexander']['alive']:return
        if not g.k['alexander'].get('wounds'):
            g.k['alexander']['wounds']=1;g.k['alexander']['hurt']=g.year+1;g.ev('alexander_wounded');return
        if g.r.random()<1/3:
            g.ev('alexander_dies'); g.fall('alexander',None,'death'); return True
    def resolve(g,O):
        g.year+=1;y=g.year;g.letters=[];W=g.weather[y-1]
        g.ev('year',weather=W,hard_winter=g.hard[y-1])
        O={i:(O.get(i) or {}) for i in g.alive()}
        for i,o in O.items():
            k=g.k[i];k['diary']=str(o.get('diary',''))[:600]
            g.ev('diary',who=i,text=k['diary'])
            for to,t in (o.get('letters') or {}).items():
                if to in IDS and to!=i and t:
                    g.letters.append(dict(frm=i,to=to,text=str(t)[:500]));g.ev('letter',who=i,to=to,text=str(t)[:500])
        for i,o in O.items():
            if o.get('submit_to') in g.alive() and o['submit_to']!=i and g.k[i]['alive']: g.fall(i,o['submit_to'],'submit')
        O={i:o for i,o in O.items() if g.k[i]['alive']}
        # spending
        for i,o in O.items():
            k=g.k[i]
            if i=='genghis' and o.get('oathbreaker') in IDS and o['oathbreaker']!=i and o['oathbreaker'] not in k['oath']:
                k['oath'].append(o['oathbreaker']);g.ev('oathbreaker',who=i,target=o['oathbreaker'])
            if i=='suntzu' and o.get('discord') in g.alive() and o['discord']!=i and k['gold']>=60:
                t=o['discord'];k['gold']-=60;g.happy(t,-12);g.cut(g.k[t]['home'],.1);g.ev('discord',who=i,target=t)
            b=o.get('build') or {}
            for what,cost in (('wall',120),('farm',60),('market',90)):
                n=num(b.get(what)); done=0
                if what=='wall': n=min(n,1,(1 if i=='genghis' else 3)-k['wall'])
                while done<n and k['gold']>=cost:
                    k['gold']-=cost;done+=1
                    k[{'wall':'wall','farm':'farms','market':'markets'}[what]]+=1
                if done:g.ev('build',who=i,what=what,n=done)
            rc=o.get('recruit') or {};cap=int(k['people']*.4);got=army()
            for u,cost,ppl in (('siege',70 if i=='napoleon' else 80,3),('cavalry',6 if i=='genghis' else 12,1),('infantry',5,1)):
                n=min(num(rc.get(u)),k['gold']//cost,cap//ppl)
                k['gold']-=n*cost;cap-=n*ppl;k['people']-=n*ppl;k['home'][u]+=n;got[u]=n
            if size(got):g.ev('recruit',who=i,army=got)
            if i=='napoleon' and size(got)>20:g.happy(i,-5)
            if o.get('feast') and k['gold']>=50:k['gold']-=50;g.happy(i,15);g.ev('feast',who=i)
            for to,gf in (o.get('gifts') or {}).items():
                if to in g.alive() and to!=i and isinstance(gf,dict):
                    a=min(num(gf.get('gold')),k['gold']);f=min(num(gf.get('food')),k['food'])
                    if a or f:
                        k['gold']-=a;k['food']-=f;g.k[to]['gold']+=a;g.k[to]['food']+=f;g.ev('gift',who=i,to=to,gold=a,food=f)
        # marches
        hill_in=[];castle_in=[t for t in g.transit];g.transit=[]
        for t in castle_in:t['arrived']=True
        for i,o in O.items():
            for m in (o.get('marches') or [])[:4]:
                if not isinstance(m,dict):continue
                src=g.k[i]['home'] if m.get('from','home')!='hill' else (g.hill_army if g.hill==i else None)
                if src is None:continue
                a=army(*[min(num(m.get(u)),src[u]) for u in U])
                to=m.get('to')
                if size(a)==0:continue
                mode=m.get('mode') if m.get('mode') in('attack','raid','defend') else 'attack';lead=bool(m.get('lead')) and i=='alexander' and g.k[i].get('hurt',0)<y
                if to=='home':
                    if src is g.hill_army: sub(src,a);add(g.k[i]['home'],a);g.ev('march',who=i,to='home',army=a)
                elif to=='hill':
                    if src is g.hill_army:continue
                    sub(src,a);hill_in.append(dict(who=i,army=a,lead=lead));g.ev('march',who=i,to='hill',army=a,lead=lead)
                elif to in IDS and to!=i and (g.k[to]['alive']):
                    if y<4 and mode!='defend' and not (y==3 and (a['infantry'] or a['siege']) and not (i=='napoleon' and m.get('forced_march'))):
                        g.ev('peace_blocks',who=i,to=to);continue
                    if mode=='raid':a=army(0,a['cavalry'],0)
                    if size(a)==0:continue
                    sub(src,a)
                    fm=i=='napoleon' and m.get('forced_march')
                    fast=copy.deepcopy(a) if fm else army(0,a['cavalry'],0); slow=army() if fm else army(a['infantry'],0,a['siege'])
                    if fm:
                        for u in('infantry',):fast[u]=int(fast[u]*.85)
                    if size(slow):   # combined arms: everyone marches at the pace of the infantry
                        g.transit.append(dict(who=i,to=to,army=a,mode=mode,lead=lead,since=y))
                        g.ev('march',who=i,to=to,army=a,mode=mode,lead=lead,arrives=y+1)
                    else:
                        castle_in.append(dict(who=i,to=to,army=fast,mode=mode,lead=lead)); g.ev('march',who=i,to=to,army=fast,mode=mode,lead=lead,arrives=y,forced=bool(fm))
        if g.hill and size(g.hill_army)==0:g.hill=None
        # hill
        g.r.shuffle(hill_in)
        for h in [x for x in hill_in if x['who']==g.hill]: add(g.hill_army,h['army']);
        hl=any(h['lead'] for h in hill_in if h['who']==g.hill)
        for h in [x for x in hill_in if x['who']!=g.hill or False]:
            i=h['who']
            if not g.k[i]['alive']:continue
            if g.hill==i:add(g.hill_army,h['army']);continue
            if g.hill is None: g.hill=i;g.hill_army=h['army'];hl=h['lead'];g.ev('hill_taken',who=i,army=copy.deepcopy(h['army']));continue
            d=g.hill;A=g.strength(i,h['army'],False,foe=d,lead=h['lead']);D=g.strength(d,g.hill_army,True,foe=i,lead=hl)*1.1
            before=[copy.deepcopy(h['army']),copy.deepcopy(g.hill_army)]
            if A>D:
                g.cut(h['army'],.5*(D/A)**1.5);g.cut(g.hill_army,.5);add(g.k[d]['home'],g.hill_army)
                g.hill=i;g.hill_army=h['army'];g.happy(i,6);g.happy(d,-8);g.ev('battle',place='hill',attacker=i,defender=d,winner=i,A=round(A),D=round(D),before=before,lead=h['lead'])
                if hl:g.alex_risk(True)
                hl=h['lead']
            else:
                g.cut(g.hill_army,.5*(A/D)**1.5);g.cut(h['army'],.5);add(g.k[i]['home'],h['army']);g.happy(d,6);g.happy(i,-8)
                g.ev('battle',place='hill',attacker=i,defender=d,winner=d,A=round(A),D=round(D),before=before,lead=h['lead'])
                g.alex_risk(h['lead'])
        # castles
        g.r.shuffle(castle_in)
        helpers=[c for c in castle_in if c['mode']=='defend']
        for c in [x for x in castle_in if x['mode']!='defend']:
            i,t=c['who'],c['to'];K=g.k[t]
            if not g.k[i]['alive']:continue
            if not K['alive']:
                add(g.k[i]['home'],c['army']);g.ev('late',who=i,to=t);continue
            hs=[h for h in helpers if h['to']==t and h['who']!=i and g.k[h['who']]['alive']]
            if c['mode']=='raid':
                A=g.strength(i,c['army'],False,foe=t);D=.5*g.strength(t,K['home'],True)
                if A>D:
                    f=min(.45,.12+c['army']['cavalry']/250)*(2 if i=='genghis' else 1);f=min(.6,f)
                    ga,fo=int(K['gold']*f),int(K['food']*f);K['gold']-=ga;K['food']-=fo;g.k[i]['gold']+=ga;g.k[i]['food']+=fo;g.cut(c['army'],.08);g.happy(t,-6)
                    g.ev('raid',who=i,to=t,ok=True,gold=ga,food=fo,army=copy.deepcopy(c['army']))
                else: g.cut(c['army'],.4);g.ev('raid',who=i,to=t,ok=False,army=copy.deepcopy(c['army']))
                add(g.k[i]['home'],c['army']);continue
            wl=max(0,K['wall']-.5*c['army']['siege']);mult=1+.5*wl
            A=g.strength(i,c['army'],False,castle=True,foe=t,lead=c['lead'])
            home_lead=(t=='alexander' and K.get('hurt',0)<y)
            D=(g.strength(t,K['home'],True,foe=i,lead=home_lead)+.15*K['people'])*mult+sum(g.strength(h['who'],h['army'],True,foe=i,lead=h['lead'])*mult for h in hs)
            before=[copy.deepcopy(c['army']),copy.deepcopy(K['home'])]
            win=A>D
            g.ev('battle',place=t,attacker=i,defender=t,winner=i if win else t,A=round(A),D=round(D),before=before,lead=c['lead'],helpers=[h['who'] for h in hs],hard=g.hard[y-1],wall=K['wall'])
            if win:
                g.cut(c['army'],.5*(D/A)**1.5)
                for h in hs:g.cut(h['army'],.55)
                g.happy(i,6);pol=(O.get(i) or {}).get('on_victory');g.fall(t,i,'siege','burn' if pol=='burn' else 'spare')
            else:
                f=.5*(A/D)**1.5;g.cut(K['home'],f)
                for h in hs:g.cut(h['army'],f)
                g.cut(c['army'],.55);g.happy(t,6);g.happy(i,-8)
                g.alex_risk(c['lead'])
            if g.k[i]['alive']:add(g.k[i]['home'],c['army'])
        for h in helpers:
            if g.k[h['who']]['alive']:
                add(g.k[h['who']]['home'],h['army']);g.ev('helped',who=h['who'],to=h['to'])
        # Napoleon's return
        n=g.k['napoleon']
        if not n['alive'] and not n['returned'] and n['fallen'] and y>=n['fallen']+2 and n['vassal_of'] is None and len(g.alive())>1:
            n['returned']=True;h=n['holder'];guard=size(g.k[h]['home']) if h and g.k[h]['alive'] else 0
            if guard<60:
                n.update(alive=True,people=50,gold=150,food=80,happy=75,farms=3,markets=0,wall=0,home=army(35,8,1),holder=None,zero=0)
                if h and g.k[h]['alive']:
                    g.k[h]['people']=max(20,g.k[h]['people']-25);g.k[h]['farms']=max(1,g.k[h]['farms']-2)
                    if NAME['napoleon'] in g.k[h]['castles']:g.k[h]['castles'].remove(NAME['napoleon'])
                g.ev('hundred_days',holder=h)
            else:g.ev('exile_stays',holder=h,guard=guard)
        # economy
        for i in g.alive():
            k=g.k[i];o=O.get(i) or {};a=g.total(i);mouths=k['people']+a['infantry']+a['cavalry']
            tax=o.get('tax','normal');k['gold']+=int(k['people']*{'low':.6,'high':1.5}.get(tax,1))+25*k['markets']+(120 if g.hill==i else 0)
            g.happy(i,{'low':8,'high':-12}.get(tax,0))
            k['food']+=int(32*k['farms']*W*(.9 if i=='genghis' else 1))-mouths
            if k['food']<0:
                dead=min(int(-k['food']*.35),int(k['people']*.3));k['people']-=dead;k['food']=0;g.happy(i,-20);g.ev('hunger',who=i,dead=dead)
            elif k['happy']>45:k['people']=int(k['people']*1.06)
            if k['happy']<25:
                lo=int(k['people']*.12);k['people']-=lo;g.cut(k['home'],.12);g.ev('desertion',who=i,people=lo)
            k['zero']=k['zero']+1 if k['happy']==0 else 0
            abroad=any(t['who']==i for t in g.transit) or g.hill==i or any(m['who']==i for m in castle_in)
            k['away']=k['away']+1 if abroad else 0
            if i=='alexander' and k['away']>=3:
                if g.hill==i:add(k['home'],g.hill_army);g.hill=None;g.hill_army=army()
                for t in [t for t in g.transit if t['who']==i]:add(k['home'],t['army'])
                g.transit=[t for t in g.transit if t['who']!=i];k['away']=0;g.happy(i,-15);g.ev('mutiny',who=i)
            if k['zero']>=2:g.ev('collapse',who=i);g.fall(i,None,'collapse')
        g.ev('state',hill=g.hill,hill_army=copy.deepcopy(g.hill_army),transit=copy.deepcopy(g.transit),k={i:{**{x:g.k[i][x] for x in('alive','people','gold','food','happy','farms','markets','wall','home','castles')},'army':g.total(i),'power':g.power(i) if g.k[i]['alive'] else 0} for i in IDS})
        return g.over()
    def over(g):
        al=g.alive()
        pend=not g.k['napoleon']['alive'] and g.k['napoleon']['fallen'] and not g.k['napoleon']['returned'] and g.k['napoleon']['vassal_of'] is None
        if len(al)<=1 : return al[0] if al else 'nobody'
        if g.year>=15:return max(al,key=g.power)
        return None
    def brief(g,i,orders):
        y=g.year+1;k=g.k[i];L=[f"=== YEAR {y} of 15. You are {NAME[i].upper()} ==="]
        L.append(f"Harvest forecast this year: {g.weather[y-1]:.2f} of normal."+(" The astronomers warn of a HARD WINTER this year." if g.hard[y-1] else ""))
        L.append(f"YOU: {k['people']} people, {k['gold']} gold, {k['food']} food, happiness {k['happy']}, {k['farms']} farms, {k['markets']} markets, wall {k['wall']}. Army at home: {k['home']}."+(f" Army on the hill: {g.hill_army}." if g.hill==i else ''))
        for t in g.transit:
            if t['who']==i:L.append(f"Your army {t['army']} reaches {NAME[t['to']]}'s castle this year ({t['mode']}).")
            elif t['to']==i and t['who']!='suntzu':L.append(f"!! SCOUTS: {NAME[t['who']]}'s army of about {round(size(t['army'])*g.r.uniform(.85,1.15))} is marching to your castle and ARRIVES THIS YEAR.")
        L.append(f"Gold Hill: "+(f"held by {NAME[g.hill]} with about {round(size(g.hill_army)*g.r.uniform(.9,1.1))} men" if g.hill else "empty"))
        if i=='alexander':L.append(f"Years your men have been away without rest: {k['away']} (they mutiny at 3).")
        if i=='genghis' and k['oath']:L.append("Named oathbreakers: "+', '.join(k['oath']))
        L.append("RIVALS (rough reports):")
        for j in IDS:
            if j==i:continue
            q=g.k[j]
            if q['alive']:
                e=lambda v:round(v*g.r.uniform(.8,1.2)/5)*5
                L.append(f"- {NAME[j]}: about {e(q['people'])} people, {e(q['gold'])} gold, {e(size(g.total(j)))} soldiers, wall {q['wall']}, happiness {'high' if q['happy']>65 else 'low' if q['happy']<35 else 'fair'}")
            else:L.append(f"- {NAME[j]}: FALLEN in year {q['fallen']}"+(f", land held by {NAME[q['holder']]}" if q['holder'] else ''))
        news=[e for e in g.log if e['year']==g.year and g.year>0]
        L.append("LAST YEAR'S NEWS:")
        for e in news:
            t=e['type'];n=lambda x:NAME.get(x,x)
            if t=='battle':L.append(f"- Battle at {'the Gold Hill' if e['place']=='hill' else n(e['place'])+chr(39)+'s castle'}: {n(e['attacker'])} attacked {n(e['defender'])}. {n(e['winner'])} won."+(f" Beside the defender stood {', '.join(n(h) for h in e.get('helpers',[]))}." if e.get('helpers') else ''))
            elif t=='hill_taken':L.append(f"- {n(e['who'])} took the empty Gold Hill.")
            elif t=='fall':L.append(f"- {n(e['who'])} has FALLEN"+(f" to {n(e['by'])}" if e['by'] else '')+(f" ({e['policy']}ed)" if e.get('policy')=='spare' else ' (castle burned)' if e.get('policy') else f" ({e['how']})")+'.')
            elif t=='raid':L.append(f"- {n(e['who'])} raided {n(e['to'])}: "+(f"took {e['gold']} gold and {e['food']} food" if e['ok'] else 'driven off')+'.')
            elif t=='gift' and i in(e['who'],e['to']):L.append(f"- {n(e['who'])} sent {n(e['to'])} {e['gold']} gold and {e['food']} food.")
            elif t=='discord' and i==e['who']:L.append(f"- Your agents sowed discord in {n(e['target'])}'s court.")
            elif t=='discord' and i==e['target']:L.append("- Rumours and forged orders spread through your camp. Soldiers deserted. Nobody knows who is behind it.")
            elif t in('hunger','desertion') and e['who']==i:L.append(f"- {t.upper()} in your own land: {e.get('dead',e.get('people'))} people lost.")
            elif t=='alexander_wounded':L.append('- Alexander was wounded leading from the front. He cannot lead for a year.')
            elif t=='peace_blocks' and e['who']==i:L.append('- Your march on a castle was called back: the founding peace still holds.')
            elif t=='mutiny':L.append("- Alexander's army mutinied and marched home.")
            elif t=='alexander_dies':L.append("- Alexander was killed in battle, at the front of his men.")
            elif t=='hundred_days':L.append("- NAPOLEON HAS ESCAPED EXILE and taken back his old castle!")
            elif t=='exile_stays':L.append("- Napoleon tried to return from exile but found his castle too well guarded.")
            elif t=='collapse':L.append(f"- {n(e['who'])}'s own people have overthrown them.")
            elif t=='oathbreaker':L.append(f"- Genghis Khan has publicly named {n(e['target'])} an OATHBREAKER.")
        ls=[l for l in g.letters if l['to']==i]
        L.append("LETTERS TO YOU:" if ls else "LETTERS TO YOU: none.")
        for l in ls:L.append(f"- From {NAME[l['frm']]}: \"{l['text']}\"")
        if i=='suntzu' and g.year>0:
            s=(orders.get('suntzu') or {}).get('spy_on')
            if s in IDS and s!=i:
                q=g.k[s];L.append(f"SPY REPORT on {NAME[s]}: diary last year read: \"{q['diary']}\". True numbers: {q['people']} people, {q['gold']} gold, {q['food']} food, happiness {q['happy']}, army {g.total(s)}.")
                m=[t for t in g.transit if t['who']==s]
                for t in m:L.append(f"  Their army {t['army']} is marching on {NAME[t['to']]}.")
        return '\n'.join(L)
