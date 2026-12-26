"""Everything that moves behind the footage, as data for the page."""
import json,numpy as np,math
import extras as X
A,B=X.A,X.B;G=X.G
lines=[]
def line(a,b,h,lanes,gap,k,s=1.):
    a,b=np.array(a,float),np.array(b,float);d=b-a;L=float(np.linalg.norm(d));n=np.array([-d[1],d[0]])/L
    for q in lanes:lines.append(dict(a=[*(a+n*h*q)],b=[*(b+n*h*q)],z=G+1.6,L=L,dir=1 if q>0 else -1,gap=gap,k=k,s=s))
for a,b,h in [((95,330),(560,2750),12.5),((-150,420),(-420,2700),11),((560,650),(1500,2500),12),((-60,1500),(1300,1250),13),((760,640),(2700,2560),13),((1500,1050),(3900,2300),12)]:line(a,b,h,(-.72,-.45,-.2,.2,.45,.72),40,9)
br=X.BR;n0=len(lines);line(br['a'],br['b'],12,(-.7,-.25,.25,.7),42,9,1.5)
for l in lines[n0:]:l['z']=br['z']+2
st=np.concatenate([A['streets'],B['streets']])[:,:2];cells=sorted({(int(round(c[0]/94)),int(round(c[1]/74))) for c in st})
J=dict(G=G,lines=lines,cells=cells,rot=[X.ca,X.sa],beac=np.round(np.concatenate([A['beac'],B['beac']]),1).tolist(),wheel=dict(c=X.WHEEL['c'].tolist(),z=X.WHEEL['z'],R=X.WHEEL['R']))
r=np.random.default_rng(8);T,Xs,Ys,Rh=X.TOW,X.X,X.Y,X.Rho;pl=[]
for i in r.permutation(len(T)):
    if 450<Rh[i]<2400 and 420<Xs[i]<2050 and X.clear(i,4) and all(math.hypot(Xs[i]-a,Ys[i]-b)>95 for a,b,*_ in pl):pl.append((float(Xs[i]),float(Ys[i]),float(Rh[i]),float(r.random()),float(r.uniform(.7,1.4))))
    if len(pl)>=26:break
J['plumes']=pl;c=[i for i in np.argsort(-T[:,4]) if 900<Rh[i]<2300];J['beams']=[[float(Xs[i]),float(Ys[i])] for i in (min(c,key=lambda i:abs(Xs[i]-q)) for q in(820,1390,1900))]
json.dump(J,open('page/live.json','w'));print('lines',len(lines),'street cells',len(cells),'plumes',len(pl),'beams',J['beams'])
