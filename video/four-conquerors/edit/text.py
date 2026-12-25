"""all on-screen text as one .ass file"""
import re,sys
from cues import *
sys.path.insert(0,B+'page')
src=open(B+'page/build.py').read();i=src.index('S=[');d=0
for j in range(i+2,len(src)):
    d+=(src[j]=='[')-(src[j]==']')
    if d==0:break
S=eval(src[i+2:j+1])
def LT(h):
    """a paler version of a king's colour, readable on his own coat"""
    v=h.strip('&H#');return h.replace(v,''.join(f'{round(int(v[-6:][k:k+2],16)*.5+255*.5):02X}' for k in(0,2,4)))
NM=dict(suntzu='Sun Tzu',genghis='Genghis Khan',alexander='Alexander',napoleon='Napoleon');HX=dict(suntzu='#4fdca6',genghis='#6cc0ff',alexander='#c79bff',napoleon='#ff8a7d',gold='#ffc94a',paper='#f6efe0',ink='#0c0e13')
C=lambda h:'&H'+h[5:7]+h[3:5]+h[1:3]+'&'
def T(t):t=max(0,t);return f'{int(t//3600)}:{int(t//60%60):02d}:{t%60:05.2f}'
L=[]
def ev(a,b,style,text,layer=1):L.append(f'Dialogue: {layer},{T(a)},{T(b)},{style},,0,0,0,,{text}')
def box(a,b,x,y,w,h,col,alpha,layer=0,fade='',r=14):
    p=f'm {r} 0 l {w-r} 0 b {w} 0 {w} 0 {w} {r} l {w} {h-r} b {w} {h} {w} {h} {w-r} {h} l {r} {h} b 0 {h} 0 {h} 0 {h-r} l 0 {r} b 0 0 0 0 {r} 0'
    ev(a,b,'Draw',f'{{\\an7\\pos({x},{y})\\1c{C(col)}\\1a&H{alpha:02X}&{fade}\\p1}}{p}{{\\p0}}',layer)
def txt(a,b,x,y,t,font,size,col,an=7,fade='',extra='',layer=2,alpha=0,bord=0):ev(a,b,'Base',f'{{\\an{an}\\pos({x},{y})\\fn{font}\\fs{size}\\1c{C(col)}\\1a&H{alpha:02X}&\\bord{bord}\\3c&H0E0A08&{fade}{extra}}}{t}',layer)
CZ,BS='Cinzel','Barlow Semi Condensed SemiBold'
# subtitles
WEAK={'a','an','the','to','of','in','and','is','than','his','her','he','it','was','at','on','for','that','which','before','with','by','my','your','our','sun','gold','year','as','into','both','so','one','their','i','or','who','from'}
def chunks(ws,mx=47):
    """best breaks: even lines, at punctuation, never after a weak word"""
    n=len(ws);best=[0]+[1e9]*n;prev=[0]*(n+1)
    for j in range(1,n+1):
        for i in range(j-1,-1,-1):
            t=' '.join(w for w,_,_ in ws[i:j])
            if len(t)>mx:break
            inner=sum(1 for w,_,_ in ws[i:j-1] if w[-1] in '.!?');e=ws[j-1][0];c=best[i]+5+((max(0,30-len(t))/9)**2)*(.35 if e[-1] in '.!?' else 1)+inner*5+max(0,len(t)-42)*.5
            if e[-1] in '.!?':c-=2
            elif e[-1] in ',:;':c+=2
            else:c+=9 if e.lower() in WEAK else 5
            if j<n and ws[j][1]-ws[j-1][2]>.55 and e[-1] not in '.!?,:;':c-=2
            c+=sum(6 for k in range(i,j-1) if ws[k+1][1]-ws[k][2]>.9)
            if c<best[j]:best[j]=c;prev[j]=i
    o=[];j=n
    while j>0:o.append(ws[prev[j]:j]);j=prev[j]
    return o[::-1]
for s in plan.P:
    si=int(s[1:])-1;Q=S[si][4];qi=0
    for c,st in SC[s]['clips'].items():
        o=OFF[s]+st;quote=c[0]=='q'
        if quote:
            who,lab,_=Q[qi];qi+=1;wd=W[c]['dur'];txt(o-.1,o+wd+.15,960,898,f'{NM[who].upper()}  ·  {lab.replace("Same diary","Diary, year 3").upper()}',BS,40,LT(HX[who]),8,'\\fad(180,150)','\\fsp2',bord=3)
        ch=chunks(words(c))
        for k,q in enumerate(ch):
            a=o+q[0][1]-.05;b=o+q[-1][2]+.35
            if k+1<len(ch):b=min(b,o+ch[k+1][0][1]-.05)
            t=' '.join(x[0] for x in q).replace('{','').replace('}','');t=re.sub(r'\s*—\s*',', ',t);ev(a,b,'Quote' if quote else 'Sub',t,3)
# opening title and king cards
a=shot('s01_look');txt(a+.6,a+5.9,960,150,'FOUR CONQUERORS',CZ,104,HX['paper'],5,'\\fad(500,300)','\\fsp8',bord=3);txt(a+1.1,a+5.9,960,236,'ONE HILL OF GOLD. ONE WINNER.',CZ,44,HX['gold'],5,'\\fad(500,300)','\\fsp6',bord=2.5)
for s,k,o in(('s02','suntzu','Win without fighting'),('s03','genghis','Submit or be destroyed'),('s04','alexander','Go further than anyone ever has'),('s05','napoleon','Impossible is not in my dictionary')):
    a=OFF[s]+.5;b=a+5.2;w=max(560,len(o)*22+70)
    ev(a,b,'Draw',f'{{\\an7\\move(-60,96,70,96,0,350)\\1c{C(HX["ink"])}\\1a&H38&\\fad(200,250)\\p1}}m 0 0 l {w} 0 l {w} 150 l 0 150{{\\p0}}',0);ev(a,b,'Draw',f'{{\\an7\\move(-60,96,70,96,0,350)\\1c{C(HX[k])}\\fad(200,250)\\p1}}m 0 0 l 9 0 l 9 150 l 0 150{{\\p0}}',1)
    for y,t,f,z,c in((112,('Alexander the Great' if k=='alexander' else NM[k]).upper(),CZ,56,HX['paper']),(182,'His order: '+o.lower(),BS,40,HX[k])):ev(a,b,'Base',f'{{\\an7\\move(-24,{y},106,{y},0,350)\\fn{f}\\fs{z}\\1c{C(c)}\\bord0\\fad(200,250)}}{t}',2)
# year tag and standings, from year 1 on
def seg(E,a,b):
    """value of a step list over [a,b)"""
    v=None
    for t,x in E:
        if t<=a+1e-6:v=x
    return v
hud0,hud1=OFF['s07']+.3,OFF['s17']-.05;hide=[(shot('s14_last')-.02,shot('s14_last')+SC['s14']['shots'][-1]['dur']),(shot('s13_crash')+2.4,OFF['s14'])]
pts=sorted({hud0,hud1,*[t for t,_ in YEARS],*[t for t,_ in HILL],*[v[0] for v in OUT.values()],*[x for h in hide for x in h]});pts=[p for p in pts if hud0<=p<=hud1];HARD={5,9,12}
KS=('suntzu','genghis','alexander','napoleon');X0,CW=784,268
for a,b in zip(pts,pts[1:]):
    if b-a<.02 or any(h[0]-.01<=a<h[1]-.01 for h in hide):continue
    y=seg(YEARS,a,b) or 1;hl=seg(HILL,a,b);new=any(abs(a-t)<.01 for t,_ in YEARS);box(a,b,60,44,250,84,HX['ink'],0x40);txt(a,b,185,86,f'YEAR {y}',CZ,48,HX['gold'],5,'\\fscx118\\fscy118\\t(0,260,\\fscx100\\fscy100)' if new or a==hud0 else '')
    if y in HARD:box(a,b,60,136,250,40,HX['ink'],0x40,r=8);txt(a,b,185,156,'HARD WINTER',BS,27,'#cfe6ff',5,'','\\fsp2')
    box(a,b,X0,44,CW*4+4,84,HX['ink'],0x40)
    for i,k in enumerate(KS):
        x=X0+26+i*CW;out=k in OUT and a>=OUT[k][0]-.01;n=25 if y==1 else ST[y-1][k]['soldiers'];col=HX[k];al=0x90 if out else 0;txt(a,b,x,53,'Genghis' if k=='genghis' else NM[k],BS,34,col,7,alpha=al)
        if out:txt(a,b,x,90,f'Out, year {OUT[k][1]}',BS,27,'#ff9c8f',7);ev(a,b,'Draw',f'{{\\an7\\pos({x-4},{73})\\1c{C("#ff9c8f")}\\p1}}m 0 0 l {len("Genghis" if k=="genghis" else NM[k])*16+10} 0 l {len("Genghis" if k=="genghis" else NM[k])*16+10} 4 l 0 4{{\\p0}}',3)
        else:txt(a,b,x,90,f'{n} soldiers',BS,27,HX['paper'],7,alpha=0x18)
        if hl==k:
            nw=any(abs(a-t)<.01 for t,_ in HILL);box(a,b,x-10,136,190,40,HX['gold'],0x08,layer=1,fade='\\fscy140\\t(0,200,\\fscy100)' if nw else '',r=8);txt(a,b,x+85,156,'HAS THE HILL',BS,26,HX['ink'],5,'','\\fsp1')
# battle scores
for c,p,A,x,y,Dn in SCORE:
    a=at(c,p)-.05;b=max(at(c,p,True)+1.5,a+2.3);pop='\\fscx150\\fscy150\\t(0,180,\\fscx100\\fscy100)\\fad(60,220)';win=x>y
    if c=='n14':b=at('n14','The wall holds')+.9
    dy=0 if c=='n14' else 474
    box(a,b,520,222+dy,880,176,HX['ink'],0x38,fade='\\fad(80,220)');txt(a,b,735,294+dy,str(x),CZ,132,HX[A],5,pop,alpha=0 if win else 0x50);txt(a,b,960,300+dy,':',CZ,96,HX['gold'],5,'\\fad(60,220)');txt(a,b,1185,294+dy,str(y),CZ,132,HX[Dn],5,pop,alpha=0x50 if win else 0);txt(a,b,735,370+dy,NM[A],BS,38,HX[A],5,'\\fad(60,220)');txt(a,b,1185,370+dy,NM[Dn],BS,38,HX[Dn],5,'\\fad(60,220)')
# winner and end card
a=OFF['s17']+.45;txt(a,a+2.35,960,150,'SUN TZU WINS',CZ,120,HX['gold'],5,'\\fscx130\\fscy130\\t(0,220,\\fscx100\\fscy100)\\fad(60,200)','\\fsp8',bord=4)
e=BODY+.4;z=TOTAL-.1
for y,t,f,q,c,dl in((380,'SUN TZU',CZ,120,HX['suntzu'],0),(490,'LAST KING STANDING',CZ,54,HX['gold'],.3),(610,'13 years. 14 battles. He started two of them.',BS,46,HX['paper'],.8),(700,'Each king was played by a separate AI with one order.',BS,38,'#b9b4a8',1.3),(752,'Nobody wrote their moves.',BS,38,'#b9b4a8',1.3)):txt(e+dl,z,960,y,t,f,q,c,5,'\\fad(400,400)')
H='''[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Sub,Barlow Semi Condensed SemiBold,56,&H00F2F6F8,&H0,&H00100C0A,&H80000000,0,0,0,0,100,100,0.4,0,1,3.6,1.2,2,160,160,66,1
Style: Quote,Barlow Semi Condensed SemiBold,56,&H00BFEBFF,&H0,&H00100C0A,&H80000000,0,0,0,0,100,100,0.4,0,1,3.6,1.2,2,160,160,66,1
Style: Base,Barlow Semi Condensed SemiBold,40,&H00F2F6F8,&H0,&H00100C0A,&H0,0,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1
Style: Draw,Barlow Semi Condensed SemiBold,20,&H00FFFFFF,&H0,&H0,&H0,0,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
'''
open(B+'edit/text.ass','w').write(H+'\n'.join(L)+'\n');print(len(L),'text events')
if len(sys.argv)>1:
    for l in L:
        if ',Sub,' in l or ',Quote,' in l:print(l.split(',')[1],l.split(',,0,0,0,,')[1])
