"""Base human: load the open body mesh, apply shape targets, pose it with the default rig."""
import json,numpy as np,os
P=os.environ.get('MHDATA','makehuman-data/package');D=P+'/public/data'
J=json.load(open(D+'/models/human_full_size.json'));V0=np.array(J['vertices'],np.float64).reshape(-1,3)
TL=json.load(open(P+'/src/json/targets/target-list.json'))['targets'];NAMES=[k.replace('data/targets/','').replace('.target','') for k in TL]
MATN=[m.get('DbgName') for m in J['materials']]
def faces():
    f=J['faces'];i=0;Q=[];U=[];G=[]
    while i<len(f):
        t=f[i];q=t&1;n=4 if q else 3;i+=1;a=f[i:i+n];i+=n;m=-1
        if t&2:m=f[i];i+=1
        u=[-1]*n
        if t&4:i+=1
        if t&8:u=f[i:i+n];i+=n
        if t&16:i+=1
        if t&32:i+=n
        if t&64:i+=1
        if t&128:i+=n
        Q.append(a if q else a+[a[2]]);U.append(u if q else u+[u[2]]);G.append(m)
    return np.array(Q),np.array(U),np.array(G)
def targets():
    return np.memmap(D+'/targets/targets.bin',np.int16,'r').reshape(-1,len(V0),3)
if __name__=='__main__':
    T=targets();print('targets',T.shape,'names',len(NAMES));Q,U,G=faces();print('faces',Q.shape,'uv max',U.max(),len(J['uvs'][0])//2,'groups',{MATN[g]:int((G==g).sum()) for g in np.unique(G)[:14]})
    for order,nm in(('list',NAMES),('sorted',sorted(NAMES))):
        s=0;n=0
        for i,k in enumerate(nm[:len(T)]):
            if k.startswith(('nose/','armslegs/r-foot','armslegs/l-hand')):
                d=np.abs(T[i]).max(1)>3
                if d.any():
                    y=V0[d,1].mean();ok=(y>6 if k.startswith('nose') else y<-6 if 'foot' in k else True);s+=ok;n+=1
        print(order,s,n)
    print('scale hint',np.abs(T[:200]).max(),[k for k in NAMES if k.startswith('macrodetails')][:12],len([k for k in NAMES if k.startswith('expression')]))
