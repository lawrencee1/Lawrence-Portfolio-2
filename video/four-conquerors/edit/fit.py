"""fit own narration recordings to the picture. usage: fit.py folder_with_n01.wav... [n05 ...]
each sentence starts where the old one started, so the picture still matches. writes audio/local/nXX.wav and audio/words_local.json"""
import sys,os,glob,json,re,subprocess
import numpy as np
B='WORKDIR/';SR=48000
def rd(f,af=None):return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,*(['-af',af] if af else []),'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,'f4').copy()
def tempo(a,r):
    if abs(r-1)<.01:return a
    p=subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-af',f'atempo={r:.4f}','-f','f32le','-'],input=a.astype('f4').tobytes(),capture_output=True).stdout;return np.frombuffer(p,'f4').copy()
def sents(ws):
    out=[];cur=[]
    for w in ws:
        if w[0].startswith('['):continue
        cur.append(w)
        if re.search(r'[.!?]["\']?$',w[0]):out.append(cur);cur=[]
    if cur:out.append(cur)
    return out
def pieces(a,want):
    """cut a recording into len(want) sentences at its pauses, choosing the pauses that best match the expected lengths"""
    h=480;k=len(a)//h;r=np.sqrt((a[:k*h].reshape(k,h)**2).mean(1)+1e-12);on=r>np.percentile(r,95)*.06;i=np.where(on)[0];s0,s1=i[0],i[-1]+1;gaps=[];j=s0
    while j<s1:
        if not on[j]:
            e=j
            while not on[e]:e+=1
            if e-j>=9:gaps.append((j,e))
            j=e
        else:j+=1
    n=len(want)
    if len(gaps)<n-1:return None
    # speech time only (pauses removed) up to every frame, so slow or fast readers still match
    v=np.cumsum(on.astype('f4'));V=lambda q:float(v[min(k-1,max(0,q))]-v[s0]);tot=V(s1);sc=tot/sum(want);G=[(a0,b0,V(a0),b0-a0) for a0,b0 in gaps];INF=1e9
    C=[[INF]*len(G) for _ in range(n-1)];P=[[0]*len(G) for _ in range(n-1)];dv=lambda l,q:abs(l-want[q]*sc)/(12+.25*want[q]*sc)
    for q in range(n-1):
        for g,(x,y,pos,ln) in enumerate(G):
            c=-min(ln,60)/40
            if q==0:C[q][g]=c+dv(pos,0)
            else:
                for z in range(g):
                    t=C[q-1][z]+c+dv(pos-G[z][2],q)
                    if t<C[q][g]:C[q][g]=t;P[q][g]=z
            if q==n-2:C[q][g]+=dv(tot-pos,n-1)
    if n==1:return [(s0*h,s1*h)]
    g=int(np.argmin(C[-1]));cut=[g]
    for q in range(n-2,0,-1):g=P[q][g];cut.append(g)
    cut=cut[::-1];e=[s0]+[G[c][1] for c in cut];f=[G[c][0] for c in cut]+[s1];return [(max(0,x*h-960),min(len(a),y*h+1920)) for x,y in zip(e,f)]
def voiced(name,S):
    """spoken length of each original sentence, without the pause after it"""
    a=rd(B+f'audio/raw/{name}.mp3');h=480;k=len(a)//h;r=np.sqrt((a[:k*h].reshape(k,h)**2).mean(1));on=r>np.percentile(r,95)*.06;out=[]
    for s in S:
        i,j=int(s[0][1]*100),min(k,int(s[-1][2]*100)+1);z=np.where(on[i:j])[0];out.append((z[-1]+1)/100 if len(z) else s[-1][2]-s[0][1])
    return out
def fit(name,src):
    W=json.load(open(B+'audio/words.json'))[name];S=sents(W['words']);a=rd(src,'highpass=f=70');D=W['dur']
    want=voiced(name,S);pc=pieces(a,want)
    if pc is None:print(name,'too few pauses found, needs a look');return None
    out=np.zeros(int((D+3)*SR),'f4');ws=[];rates=[];pos=0
    for q,(s,(x,y)) in enumerate(zip(S,pc)):
        seg=a[x:y];st=max(s[0][1],pos);nx=S[q+1][0][1] if q+1<len(S) else D+.6;room=max(.3,nx-st-.10);ln=len(seg)/SR;r=float(np.clip(max(ln/room,min(1.,ln/want[q])),.88,1.25));seg=tempo(seg,r);ln=len(seg)/SR;f=240;seg[:f]*=np.linspace(0,1,f);seg[-f:]*=np.linspace(1,0,f);i=int(st*SR);seg=seg[:len(out)-i];out[i:i+len(seg)]+=seg;k=(ln-.05)/want[q];o=s[0][1];ws+=[[w[0],st+min(w[1]-o,want[q])*k,st+min(w[2]-o,want[q])*k] for w in s];pos=st+ln;rates.append(round(r,2))
    os.makedirs(B+'audio/local',exist_ok=True);end=max(D,pos+.05);subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-',B+f'audio/local/{name}.wav'],input=out[:int(end*SR)].tobytes());print(name,'speed per sentence',rates,f'length {end:.1f}s, was {D:.1f}s');return dict(voice='local',dur=end,words=ws)
if __name__=='__main__':
    d=sys.argv[1];only=sys.argv[2:];p=B+'audio/words_local.json';J=json.load(open(p)) if os.path.exists(p) else {}
    for f in sorted(glob.glob(d+'/**/*',recursive=True)):
        m=re.search(r'n(\d\d)\b',os.path.basename(f).lower())
        if not m or not f.lower().endswith(('.wav','.mp3','.m4a','.flac','.ogg','.aac')):continue
        n='n'+m[1]
        if only and n not in only:continue
        r=fit(n,f)
        if r:J[n]=r
    json.dump(J,open(p,'w'))
