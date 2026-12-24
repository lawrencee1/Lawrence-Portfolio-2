"""what is heard and shown, and when. times come from the recorded voices."""
import os,sys,json,re
sys.path.insert(0,'WORKDIR/blend');import plan
B='WORKDIR/'
W=json.load(open(B+'audio/words.json'));NARR=os.environ.get('NARR')=='local';LOC=json.load(open(B+'audio/words_local.json')) if NARR else {};W.update(LOC);ST={int(k):v for k,v in json.load(open(B+'edit/state.json')).items()}
SC={s:plan.scene(s) for s in plan.P};OFF={};t=0
for s in plan.P:OFF[s]=t;t+=SC[s]['dur']
BODY=t;END=6.0;TOTAL=BODY+END
def words(c):
    o=[];br=False
    for w,a,b in W[c]['words']:
        if '[' in w:br=True
        if not br:o.append((w.lower() if re.fullmatch(r'[A-Z]{3,}[.,!?]*',w) else w,a,b))
        if ']' in w:br=False
    return o
def at(c,phrase,end=False,nth=0):
    """absolute time of a phrase in a clip"""
    s='s'+c[1:3];n=lambda x:re.sub(r'[^a-z0-9]','',x.lower());L=words(c);P=[n(x) for x in phrase.split()];hit=[i for i in range(len(L)-len(P)+1) if [n(L[i+j][0]) for j in range(len(P))]==P]
    assert hit,(c,phrase);i=hit[nth];return OFF[s]+SC[s]['clips'][c]+(L[i+len(P)-1][2] if end else L[i][1])
def shot(i,d=0):
    for s,q in SC.items():
        for x in q['shots']:
            if x['id']==i:return OFF[s]+x['start']+d
    raise KeyError(i)
YEARS=[(OFF['s07'],1),(OFF['s08'],2),(at('n08','Year three'),3),(OFF['s09'],4),(OFF['s11'],5),(at('n11','In year six'),6),(OFF['s12'],7),(at('n12','By year eight'),8),(OFF['s13'],9),(at('n15','In year ten'),10),(at('n15','In year eleven'),11),(at('n15','Then comes year twelve'),12),(at('n16','Year thirteen'),13)]
HILL=[(OFF['s07'],None),(at('n07','first',True,1) if sum('first' in w.lower() for w,_,_ in words('n07'))>1 else at('n07','first',True),'genghis'),(at('n07','75 to 71',True),'alexander'),(at('n07','48 to 47',True),'napoleon'),(at('n08','from Napoleon',True),'genghis'),(at('n08','watered',True),'alexander'),(at('n08','takes it back',True),'genghis'),(at('n10','30 to 11'),None),(at('n11','Alexander takes'),'alexander'),(at('n11','before they mutiny'),None),(at('n11','up it',True),'suntzu'),(at('n16','wins back the Gold Hill',True),'napoleon')]
OUT={'genghis':(at('n10','out of the game'),4),'alexander':(at('n14','He did not get up',True),9),'napoleon':(shot('s16_talkD')+9.5,13)}
SCORE=[('n07','75 to 71','alexander',75,71,'genghis'),('n07','48 to 47','napoleon',48,47,'alexander'),('n10','30 to 11','napoleon',30,11,'genghis'),('n14','112 against 140','alexander',112,140,'suntzu'),('n15','61 to 78','napoleon',61,78,'suntzu'),('n15','27 to 59','napoleon',27,59,'suntzu')]
if __name__=='__main__':
    print(BODY,TOTAL);[print(f'{a:.1f}',b) for a,b in YEARS];[print(f'{a:.1f}',b) for a,b in HILL];print(OUT);[print(c,p,round(at(c,p),1)) for c,p,*_ in SCORE]
