from kings import *
def V(*a):return Vector(a)
def fbm(p,o=5):return noise.fractal(p,1.0,2.1,o,noise_basis='PERLIN_ORIGINAL')
def ridged(p,o=5):return noise.ridged_multi_fractal(p,1.0,2.0,o,1.0,2.0)
# --------- world and light
def sky(top='#2f74b8',hor='#cfdde6',clouds=.6,strength=1.0,sun=(-.55,-.62,.62),power=4.2,suncol='#ffe9c8',ang=.02,cloudcol='#ffffff',exposure=0,scale=1.6):
    w=bpy.data.worlds.new('w');bpy.context.scene.world=w;w.use_nodes=True;N=w.node_tree.nodes;L=w.node_tree.links;bg=next(n for n in N if n.type=='BACKGROUND')
    tc=N.new('ShaderNodeTexCoord');sx=N.new('ShaderNodeSeparateXYZ');L.new(tc.outputs['Generated'],sx.inputs[0])
    r=N.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.0;r.color_ramp.elements[0].color=srgb(hor);r.color_ramp.elements[1].position=.55;r.color_ramp.elements[1].color=srgb(top);L.new(sx.outputs['Z'],r.inputs[0])
    mp=N.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(1,1,3.2);L.new(tc.outputs['Generated'],mp.inputs[0]);nz=N.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=scale;nz.inputs['Detail'].default_value=9;nz.inputs['Roughness'].default_value=.58;nz.inputs['Distortion'].default_value=.35;L.new(mp.outputs[0],nz.inputs['Vector'])
    cr=N.new('ShaderNodeValToRGB');cr.color_ramp.elements[0].position=.50;cr.color_ramp.elements[1].position=.72;cr.color_ramp.elements[1].color=(clouds,)*3+(1,);L.new(nz.outputs['Fac'],cr.inputs[0])
    mx=N.new('ShaderNodeMix');mx.data_type='RGBA';L.new(cr.outputs['Color'],mx.inputs['Factor']);L.new(r.outputs['Color'],mx.inputs['A']);mx.inputs['B'].default_value=srgb(cloudcol);L.new(mx.outputs['Result'],bg.inputs[0]);bg.inputs[1].default_value=strength
    l=bpy.data.lights.new('sun','SUN');l.energy=power;l.angle=ang;l.color=srgb(suncol)[:3];o=bpy.data.objects.new('sun',l);o.rotation_euler=(-Vector(sun)).to_track_quat('-Z','Y').to_euler();bpy.context.scene.collection.objects.link(o)
HZ=dict(near=26,far=150,color='#c9d6dd',mx=.72,strength=.95)
def hz(m):
    if not m.get('hz'):add_haze(m,**HZ);m['hz']=1
    return m
def groundmat(name='ground',g1='#4f7a28',g2='#7f9a3c',d='#8a6a42',dirt=.56,snow=0):
    if name in _M_():return _M_()[name]
    m=mat(name,g1,rough=.95);nt=m.node_tree;N=nt.nodes;L=nt.links;b=next(n for n in N if n.type=='BSDF_PRINCIPLED');ge=N.new('ShaderNodeNewGeometry')
    def nzz(s,d_=5):
        n=N.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=s;n.inputs['Detail'].default_value=d_;L.new(ge.outputs['Position'],n.inputs['Vector']);return n.outputs['Fac']
    def ramp(f,a,b_):
        r=N.new('ShaderNodeMapRange');r.inputs['From Min'].default_value=a;r.inputs['From Max'].default_value=b_;L.new(f,r.inputs['Value']);return r.outputs['Result']
    def mix(f,a,b_):
        x=N.new('ShaderNodeMix');x.data_type='RGBA';L.new(f,x.inputs['Factor'])
        for k,v in(('A',a),('B',b_)):
            if isinstance(v,tuple):x.inputs[k].default_value=v
            else:L.new(v,x.inputs[k])
        return x.outputs['Result']
    c=mix(ramp(nzz(.35),.35,.65),srgb(g1),srgb(g2));c=mix(ramp(nzz(.16,7),dirt,dirt+.1),c,srgb(d));
    x=N.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs['Factor'].default_value=.55;L.new(c,x.inputs['A']);L.new(nzz(14),x.inputs['B']);c=x.outputs['Result']
    if snow:c=mix(ramp(nzz(.3,6),.62-snow*.4,.70-snow*.4),c,srgb('#eef2f6'))
    L.new(c,b.inputs['Base Color']);bp=N.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.6;bp.inputs['Distance'].default_value=.06;L.new(nzz(9,8),bp.inputs['Height']);L.new(bp.outputs['Normal'],b.inputs['Normal']);return hz(m)
def _M_():
    import kit;return kit._M
def terrain(size=260,n=170,amp=1.4,flat=9,m=None,center=(0,0),fn=None,name='ground'):
    bm=bmesh.new();g=[]
    for j in range(n+1):
        r=[]
        for i in range(n+1):
            u,v=i/n*2-1,j/n*2-1;x=center[0]+math.copysign(abs(u)**1.9,u)*size/2;y=center[1]+math.copysign(abs(v)**1.9,v)*size/2
            r.append(bm.verts.new((x,y,H(x,y,amp,flat) if fn is None else fn(x,y))))
        g.append(r)
    for j in range(n):
        for i in range(n):bm.faces.new((g[j][i],g[j][i+1],g[j+1][i+1],g[j+1][i]))
    return from_bm(bm,m or groundmat(),smooth=180,name=name)
def H(x,y,amp=1.4,flat=9):
    d=max(0,math.hypot(x,y)-flat);k=min(1,d/22);return amp*k*(fbm(V(x*.045,y*.045,3.1),4)+.25)+.05*fbm(V(x*.5,y*.5,1),3)
def scatter(c,pts,name='sc'):
    """c: collection, pts: (loc,rotz,scale). one real instance each"""
    for p,r,s in pts:inst(c,p,r,s)
def facescatter(src,pts,name='fs'):
    """fast: one mesh of tris, src object instanced on faces. pts: loc,normal,rot,scale"""
    bm=bmesh.new()
    for p,nrm,r,s in pts:
        q=Vector(nrm).to_track_quat('Z','Y').to_matrix()@Matrix.Rotation(r,3,'Z');k=s*1.0
        vs=[bm.verts.new(Vector(p)+q@Vector((k*math.cos(a),k*math.sin(a),0))) for a in(0,2*pi/3,4*pi/3)];bm.faces.new(vs)
    me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free();o=bpy.data.objects.new(name,me);link(o);o.instance_type='FACES';o.use_instance_faces_scale=True;o.instance_faces_scale=1/1.1398;o.show_instancer_for_render=False;src.parent=o;src.location=(0,0,0);return o
def grass(center,rx,ry,n,height=.2,seed=1,cols=('#5c8a2c','#86a53f','#3f6a22'),hfn=H,mask=None,avoid=()):
    rnd=random.Random(seed)
    for k,c in enumerate(cols):
        m=hz(mat('blade'+c,c,rough=.75,sss=0));bm=bmesh.new()
        for i in range(13):
            a=rnd.uniform(0,2*pi);d=rnd.uniform(0,.34);x,y=d*math.cos(a),d*math.sin(a);h=height*rnd.uniform(.5,1.25);b=rnd.uniform(0,2*pi);w=.016;L_=rnd.uniform(.03,.13)
            p=[V(x-w*math.sin(b),y+w*math.cos(b),0),V(x+w*math.sin(b),y-w*math.cos(b),0),V(x+w*.7*math.sin(b)+L_*.35*math.cos(b),y-w*.7*math.cos(b)+L_*.35*math.sin(b),h*.6),V(x-w*.7*math.sin(b)+L_*.35*math.cos(b),y+w*.7*math.cos(b)+L_*.35*math.sin(b),h*.6),V(x+L_*math.cos(b),y+L_*math.sin(b),h)]
            v=[bm.verts.new(q) for q in p];bm.faces.new((v[0],v[1],v[2],v[3]));bm.faces.new((v[3],v[2],v[4]))
        src=from_bm(bm,m,smooth=0,name='tuft');pts=[]
        while len(pts)<n//len(cols):
            x=center[0]+rnd.uniform(-1,1)*rx;y=center[1]+rnd.uniform(-1,1)*ry
            dens=fbm(V(x*.3,y*.3,7),3)
            if dens<-.12 and rnd.random()<.8:continue
            if any((x-a)**2+(y-b)**2<r*r for a,b,r in avoid):continue
            if mask and not mask(x,y):continue
            pts.append(((x,y,hfn(x,y)-.01),(0,0,1),rnd.uniform(0,6.28),rnd.uniform(.55,1.25)))
        facescatter(src,pts)
# --------- plants, rocks
def tree(name='tree',leaf='#4f8a2f',leaf2='#76a83b',h=3.2,seed=1,blobs=9,spread=1.25,leaves=6400):
    old=CUR[0];c=coll(name);CUR[0]=c;rnd=random.Random(seed);bark=hz(mat('bark','#6e4a2c',rough=.9,bump=.6,bscale=14,vary=.35))
    tube(bark,[(0,0,-.1),(.05,.02,h*.3),(-.04,.05,h*.6),(0,0,h*.85)],.2,taper=[1.35,.85,.7,.4]);
    B=[]
    for i in range(blobs):
        a=2*pi*i/blobs*1.9+rnd.random();d=spread*(.25+.65*rnd.random()) if i else 0;z=h*(.72+.42*rnd.random()) if i else h*1.12;r=rnd.uniform(.62,.95)*(1.15 if i==0 else 1);B.append((V(d*math.cos(a),d*math.sin(a),z),r))
        if i%2:tube(bark,[(0,0,h*.45),(d*.5*math.cos(a),d*.5*math.sin(a),h*.62),(d*math.cos(a),d*math.sin(a),z)],.07,taper=.5)
    core=hz(mat('coreD'+leaf,tuple(x*.42 for x in srgb(leaf)[:3])+(1,),rough=1));
    for p,r in B:ball(core,r*.80,p,(1,1,.85),seg=16)
    for k,cc in enumerate((leaf,leaf2)):
        m=hz(mat('leaf'+cc,cc,rough=.6));bm=bmesh.new()
        for i in range(4):
            q=Euler((rnd.uniform(-.7,.7),rnd.uniform(-.7,.7),rnd.uniform(0,6))).to_matrix();o_=V(rnd.uniform(-.05,.05),rnd.uniform(-.05,.05),rnd.uniform(0,.05));bm.faces.new([bm.verts.new(o_+q@V(*p)) for p in((0,-.075,0),(.036,0,.012),(0,.075,0),(-.036,0,.012))])
        src=from_bm(bm,m,smooth=0);pts=[]
        for i in range(leaves//2):
            p,r=rnd.choice(B);n=V(rnd.gauss(0,1),rnd.gauss(0,1),rnd.gauss(.25,1)).normalized()
            if k and n.z<-.1:continue
            pts.append((p+V(n.x,n.y,n.z*.85)*r*rnd.uniform(.84,1.03),(n+V(rnd.gauss(0,.4),rnd.gauss(0,.4),rnd.gauss(0,.4))).normalized(),rnd.uniform(0,6),rnd.uniform(.8,1.5)))
        facescatter(src,pts)
    CUR[0]=old;return c
def bush(name='bush',leaf='#4f8030',leaf2='#7ba143',seed=2):
    old=CUR[0];c=coll(name);CUR[0]=c;rnd=random.Random(seed);B=[(V(rnd.uniform(-.5,.5),rnd.uniform(-.35,.35),.25+rnd.uniform(0,.2)),rnd.uniform(.32,.5)) for _ in range(6)]
    for p,r in B:ball(hz(mat('coreD'+leaf,tuple(x*.42 for x in srgb(leaf)[:3])+(1,),rough=1)),r*.80,p,seg=14)
    for cc in(leaf,leaf2):
        bm=bmesh.new()
        for i in range(3):
            q=Euler((rnd.uniform(-.7,.7),rnd.uniform(-.7,.7),rnd.uniform(0,6))).to_matrix();bm.faces.new([bm.verts.new(q@V(*p)) for p in((0,-.07,0),(.034,0,.012),(0,.07,0),(-.034,0,.012))])
        src=from_bm(bm,hz(mat('leaf'+cc,cc,rough=.6)),smooth=0);pts=[]
        for i in range(1500):
            p,r=rnd.choice(B);n=V(rnd.gauss(0,1),rnd.gauss(0,1),rnd.gauss(.3,1)).normalized();pts.append((p+n*r,(n+V(rnd.gauss(0,.4),rnd.gauss(0,.4),0)).normalized(),rnd.uniform(0,6),rnd.uniform(.7,1.3)))
        facescatter(src,pts)
    CUR[0]=old;return c
def conifer(name='con',col='#1f4a36',h=3.6,seed=1,snow=False):
    old=CUR[0];c=coll(name);CUR[0]=c;rnd=random.Random(seed);bark=hz(mat('bark','#6e4a2c',rough=.9,bump=.6,bscale=14,vary=.35));cyl(bark,.13,.08,h*.5,(0,0,h*.22),seg=10)
    m=hz(mat('con'+col,col,rough=.85,vary=.4,bscale=5));sn=hz(mat('snow','#eef3f8',rough=.6))
    for i in range(6):
        t=i/5;r=h*.30*(1-t*.82);z=h*(.24+.72*t);bm=bmesh.new();n=22;top=bm.verts.new((0,0,z+h*.20));ring=[]
        for k in range(n):
            a=2*pi*k/n+rnd.uniform(-.06,.06);rr=r*(1.12 if k%2 else .74)*rnd.uniform(.92,1.08);ring.append(bm.verts.new((rr*math.cos(a),rr*math.sin(a),z-(.10*h*.3 if k%2 else -.02))))
        lo=bm.verts.new((0,0,z+.02))
        for k in range(n):bm.faces.new((top,ring[k],ring[(k+1)%n]));bm.faces.new((lo,ring[(k+1)%n],ring[k]))
        from_bm(bm,m,smooth=0)
        if snow:
            bm=bmesh.new();top=bm.verts.new((0,0,z+h*.215));ring=[bm.verts.new((r*.62*(1.1 if k%2 else .7)*math.cos(2*pi*k/n),r*.62*(1.1 if k%2 else .7)*math.sin(2*pi*k/n),z+h*.07)) for k in range(n)]
            for k in range(n):bm.faces.new((top,ring[k],ring[(k+1)%n]))
            from_bm(bm,sn,smooth=0)
    CUR[0]=old;return c
def rock(name='rock',col='#8b8578',seed=1,m=None):
    old=CUR[0];c=coll(name);CUR[0]=c;bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=3,radius=.5)
    for v in bm.verts:v.co*=1+.45*fbm(v.co*1.8+V(seed*3.3,0,0),3);v.co.z*=.7
    from_bm(bm,m or hz(mat('rock'+col,col,rough=.9,bump=.8,bscale=9,vary=.35)),smooth=25);CUR[0]=old;return c
# --------- gold hill
def goldrock():
    r=hz(mat('hillrock','#7a4b30',rough=.92,bump=1.0,bscale=5,vary=.5));g=hz(mat('goldvein','#ffc02a',metal=.75,rough=.24,emit=.22));return r,g
def goldhill(loc=(0,20,0),R=11,Hh=12,seed=3,parent=None,shards=110,sub=7):
    e=empty('goldhill',loc,parent=parent);rk,gd=goldrock();bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1);S=V(seed*7.1,2.3,0)
    for v in bm.verts:
        d=v.co.copy()
        ang=math.atan2(d.y,d.x);z=d.z;r=math.hypot(d.x,d.y)
        prof=(1-max(0,z))**.62 if z>0 else 1.05
        n=ridged(V(d.x*1.5,d.y*1.5,d.z*.55)*1.25+S,5);n2=fbm(d*3.2+S,4)
        f=1+.20*(n-1.1)+.13*n2
        rr=R*(.30+.70*prof)*f if z<.985 else R*.2
        k=r/max(1e-5,math.hypot(d.x,d.y));cx,cy=(d.x/max(r,1e-4),d.y/max(r,1e-4)) if r>1e-4 else(0,0)
        rad=min(1,r*1.25)**.8*rr
        v.co=V(cx*rad,cy*rad*.86,max(-1.2,Hh*(max(0,z)**1.05)*(1+.16*(n-1.1)+.10*n2)+(z*1.5 if z<0 else 0)))
    bm.faces.ensure_lookup_table()
    for f in bm.faces:
        c=f.calc_center_median();q=V(c.x*.15,c.y*.15,c.z*.055)+S;w=abs(fbm(q+.5*V(fbm(q*2.2,3),fbm(q*2.2+V(9,1,2),3),0),3))
        if w<(.042+.034*(c.z/Hh))*(.6+.9*max(0,fbm(c*.45+S,2)+.35)) and c.z>.3:f.material_index=1
        elif c.z>Hh*.80 and w<.15:f.material_index=1
    veins=[f for f in bm.faces if f.material_index==1];rnd=random.Random(seed);pick=rnd.sample(veins,min(shards,len(veins)));P=[(f.calc_center_median().copy(),f.normal.copy()) for f in pick]
    r=bmesh.ops.extrude_face_region(bm,geom=veins);nv=[v for v in r['geom'] if isinstance(v,bmesh.types.BMVert)];bmesh.ops.delete(bm,geom=veins,context='FACES_ONLY')
    bm.normal_update()
    for v in nv:v.co+=v.normal*(.10+.34*max(0,fbm(v.co*1.3,2)+.25))
    for f in bm.faces:
        if any(v in set() for v in f.verts):pass
    S_=set(nv)
    for f in bm.faces:
        if any(v in S_ for v in f.verts):f.material_index=1
    from_bm(bm,[rk,gd],e,smooth=0)
    for c,n in P:
        d=(n+V(rnd.gauss(0,.35),rnd.gauss(0,.35),.35)).normalized();L_=rnd.uniform(.35,1.15);q=d.to_track_quat('Z','Y').to_euler();cyl(gd,.13*L_+.05,.0,L_,c+d*L_*.3,q,e,seg=5,bevel=0,smooth=0)
    return e
def mountains(R=95,n=22,h=(16,34),arc=(0,pi),seed=5,col='#7d7f83',snow=.55,center=(0,0)):
    rnd=random.Random(seed);m=mat('mtn'+col,col,rough=.95,bump=.6,bscale=.35,vary=.4);
    if not m.get('snowed'):
        nt=m.node_tree;N=nt.nodes;L=nt.links;b=next(x for x in N if x.type=='BSDF_PRINCIPLED');src=b.inputs['Base Color'].links[0].from_socket;ge=N.new('ShaderNodeNewGeometry');sx=N.new('ShaderNodeSeparateXYZ');L.new(ge.outputs['Position'],sx.inputs[0]);sn=N.new('ShaderNodeSeparateXYZ');L.new(ge.outputs['Normal'],sn.inputs[0])
        a=N.new('ShaderNodeMath');a.operation='MULTIPLY_ADD';a.inputs[1].default_value=.045;a.inputs[2].default_value=-.55-(1-snow);L.new(sx.outputs['Z'],a.inputs[0]);b2=N.new('ShaderNodeMath');b2.operation='ADD';L.new(a.outputs[0],b2.inputs[0]);L.new(sn.outputs['Z'],b2.inputs[1]);r=N.new('ShaderNodeMapRange');r.inputs['From Min'].default_value=.45;r.inputs['From Max'].default_value=.62;L.new(b2.outputs[0],r.inputs['Value']);x=N.new('ShaderNodeMix');x.data_type='RGBA';L.new(r.outputs[0],x.inputs['Factor']);L.new(src,x.inputs['A']);x.inputs['B'].default_value=srgb('#eef3f8');L.new(x.outputs['Result'],b.inputs['Base Color']);m['snowed']=1;add_haze(m,**{**HZ,'mx':min(.86,HZ['mx']+.06)})
    for i in range(n):
        a=arc[0]+(arc[1]-arc[0])*(i+rnd.uniform(.2,.8))/n;d=R*rnd.uniform(.85,1.25);hh=rnd.uniform(*h);w=hh*rnd.uniform(.75,1.15);bm=bmesh.new();k=34;g=[];sx_=rnd.uniform(0,90)
        for j in range(k+1):
            row=[]
            for l in range(k+1):
                x,y=(l/k*2-1),(j/k*2-1);rr=math.hypot(x,y);f=max(0,1-rr)**1.15;z=hh*f*(.62+.42*ridged(V(x*1.6+sx_,y*1.6,1),5)*.8);row.append(bm.verts.new((x*w,y*w,z-1.5)))
            g.append(row)
        for j in range(k):
            for l in range(k):bm.faces.new((g[j][l],g[j][l+1],g[j+1][l+1],g[j+1][l]))
        from_bm(bm,m,loc=(center[0]+d*math.cos(a),center[1]+d*math.sin(a),0),smooth=30)
