"""Shot plan: every cut is tied to a moment in a recorded voice clip. shot refs may borrow another scene's set ('s07.lead')."""
import json
W=json.load(open('WORKDIR/audio/words.json'))
FPS=12;PRE,GAP,POST=.5,.5,.7
# scene: (clips, [(shot, clip, time in clip, loop seconds or 0)], extra seconds at the end)
P={
's01':(['n01'],[('wake','n01',None,0),('pan','n01',8.4,0),('look','n01',17.5,0)],.6),
's02':(['n02','q02a'],[('fly','n02',None,0),('read','n02',5.9,0),('march','n02',12.1,3),('talk','q02a',-.3,0)],0),
's03':(['n03','q03a'],[('wide','n03',None,0),('bow','n03',6.4,0),('ride','n03',10.5,0),('lean','n03',15.3,0),('talk','q03a',-.3,0)],0),
's04':(['n04','q04a'],[('wide','n04',None,0),('s07.lead','n04',6.8,0),('sign','n04',12.7,0),('worry','n04',15.9,0),('talk','q04a',-.3,0)],0),
's05':(['n05','q05a'],[('boom','n05',None,0),('count','n05',6.4,0),('josie','n05',11.7,0),('talk','q05a',-.3,0)],0),
's06':(['n06'],[('orbit','n06',None,0),('gate','n06',7.7,0),('post','n06',14.2,0)],.2),
's07':(['n07','q07a'],[('race','n07',None,0),('clash','n07',5.1,0),('guns','n07',11.8,0),('hurt','n07',17.1,0),('s02.beans','n07',22.1,0),('talk','q07a',-.3,0)],0),
's08':(['n08','q08a','q08b'],[('swap','n08',None,0),('hold','n08',7.0,0),('low','n08',11.4,0),('s02.still','n08',17.9,0),('s12.talkA','q08a',-.3,0),('s12.talkB','q08b',-.3,0)],0),
's09':(['n09','q09a','q09b'],[('wide','n09',None,0),('nap','n09',8.4,0),('wheels','n09',14.6,0),('pass','n09',18.1,0),('talkG','q09a',-.3,0),('talkN','q09b',-.3,0)],0),
's10':(['n10','q10a','q10b'],[('fire','n10',None,0),('fall','n10',5.3,0),('late','n10',10.5,0),('jade','n10',16.9,4),('talkA','q10a',-.3,0),('talkG','q10b',-.3,0)],0),
's11':(['n11','q11a'],[('s08.alex','n11',None,0),('s07.home','n11',7.1,4),('s08.empty','n11',13.3,0),('climb','n11',16.4,0),('talk','q11a',-.3,0)],0),
's12':(['n12','q12a','q12b'],[('nothing','n12',None,4),('forge','n12',7.3,0),('s11.hungry','n12',14.3,4),('chess','n12',21.4,0),('s05.pace','q12a',-.3,0),('s04.sulk','q12b',-.3,0)],0),
's13':(['n13','q13a','q13b'],[('wall','n13',None,4),('s14.brush','n13',4.5,0),('charge','n13',11.8,0),('front','n13',17.6,0),('s12.talkC','q13a',-.3,0),('ready','q13b',-.3,0),('crash','q13b',9.6,0)],2.6),
's14':(['n14','q14a','q14b'],[('alone','n14',None,4),('helmet','n14',6.9,0),('leave','n14',11.5,0),('sun','q14a',-.3,0),('last','q14b',-.5,0)],1.2),
's15':(['n15','q15a'],[('s13.guns','n15',None,0),('stroll','n15',5.5,0),('camp','n15',10.4,4),('march','n15',16.5,0),('talk','q15a',-.3,0)],0),
's16':(['n16','q16a'],[('down','n16',None,0),('plant','n16',7.7,0),('glass','n16',15.7,0),('view','n16',18.8,0),('face','n16',23.9,0),('s12.talkD','q16a',-.3,0)],0),
's17':(['n17','q17a','q17b'],[('win','n17',None,0),('hats','n17',2.3,0),('nod','n17',11.3,0),('wide','n17',16.2,0),('pour','q17a',-.3,0),('s05.bye','q17b',-.3,0)],.4),
}
def scene(s):
    clips,cuts,ex=P[s];T={};t=PRE
    for c in clips:T[c]=t;t+=W[c]['dur']+GAP
    end=t-GAP+POST+ex;L=[]
    for r,c,at,lp in cuts:L.append([r,0 if at is None else round((T[c]+at)*FPS)/FPS,lp])
    out=[]
    for i,(r,a,lp) in enumerate(L):
        b=L[i+1][1] if i+1<len(L) else round(end*FPS)/FPS;st,nm=(r.split('.') if '.' in r else (s,r));out.append(dict(id=f'{s}_{nm}',set=st,fn=nm,start=a,dur=b-a,loop=lp,frames=round((min(lp,b-a) if lp else b-a)*FPS),T={c:round(T[c]-a,3) for c in clips}))
    return dict(clips=T,shots=out,dur=round(end*FPS)/FPS)
if __name__=='__main__':
    N=0;D=0;by={}
    for s in P:
        q=scene(s);n=sum(x['frames'] for x in q['shots']);N+=n;D+=q['dur']
        for x in q['shots']:by[x['set']]=by.get(x['set'],0)+x['frames']
        print(s,round(q['dur'],1),n,' '.join(f"{x['fn']}:{x['dur']:.1f}" for x in q['shots']))
    print('total frames',N,'video',f'{D//60:.0f}:{D%60:04.1f}');print(by)
