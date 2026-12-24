import bpy,bmesh,math,random,os
from mathutils import Vector,Matrix,Euler,noise
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
HERE=os.path.dirname(os.path.abspath(__file__));TEX=HERE+'/tex'
pi=math.pi
def srgb(h):
    h=h.lstrip('#');c=[int(h[i:i+2],16)/255 for i in(0,2,4)]
    return tuple((x/12.92 if x<=.04045 else((x+.055)/1.055)**2.4) for x in c)+(1,)
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global _M;_M={}
_M={}
HAZE=[None]
def mat(name,color,metal=0,rough=.4,coat=0,emit=0,bump=0,bscale=20,vary=0,haze=False,sheen=0,sss=0,wear=0):
    if name in _M:return _M[name]
    m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;N=nt.nodes;L=nt.links
    b=next(n for n in N if n.type=='BSDF_PRINCIPLED');out=next(n for n in N if n.type=='OUTPUT_MATERIAL')
    col=srgb(color) if isinstance(color,str) else color
    I=b.inputs;I['Base Color'].default_value=col;I['Metallic'].default_value=metal;I['Roughness'].default_value=rough
    I['Coat Weight'].default_value=coat;I['Coat Roughness'].default_value=.08;I['Sheen Weight'].default_value=sheen;I['Subsurface Weight'].default_value=sss
    if emit:I['Emission Color'].default_value=col;I['Emission Strength'].default_value=emit
    if vary or bump or wear:
        tc=N.new('ShaderNodeTexCoord');nz=N.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=bscale;nz.inputs['Detail'].default_value=6
        L.new(tc.outputs['Object'],nz.inputs['Vector'])
        if vary:
            mx=N.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs['Factor'].default_value=1
            rp=N.new('ShaderNodeValToRGB');rp.color_ramp.elements[0].position=.3;rp.color_ramp.elements[1].position=.7
            lo=1-vary;rp.color_ramp.elements[0].color=(lo,lo,lo,1);rp.color_ramp.elements[1].color=(1,1,1,1)
            L.new(nz.outputs['Fac'],rp.inputs['Fac']);mx.inputs['A'].default_value=col;L.new(rp.outputs['Color'],mx.inputs['B']);L.new(mx.outputs['Result'],I['Base Color'])
        if wear:
            mr=N.new('ShaderNodeMapRange');mr.inputs['From Min'].default_value=.35;mr.inputs['From Max'].default_value=.7;mr.inputs['To Min'].default_value=max(.05,rough-wear);mr.inputs['To Max'].default_value=min(1,rough+wear)
            L.new(nz.outputs['Fac'],mr.inputs['Value']);L.new(mr.outputs['Result'],I['Roughness'])
        if bump:
            bp=N.new('ShaderNodeBump');bp.inputs['Strength'].default_value=bump;bp.inputs['Distance'].default_value=.05;L.new(nz.outputs['Fac'],bp.inputs['Height']);L.new(bp.outputs['Normal'],I['Normal'])
    if haze:add_haze(m)
    _M[name]=m;return m
def add_haze(m,near=22,far=130,color='#c9d6dd',mx=.72,strength=.95):
    nt=m.node_tree;N=nt.nodes;L=nt.links;out=next(n for n in N if n.type=='OUTPUT_MATERIAL')
    src=out.inputs['Surface'].links[0].from_socket
    cd=N.new('ShaderNodeCameraData');mr=N.new('ShaderNodeMapRange');mr.inputs['From Min'].default_value=near;mr.inputs['From Max'].default_value=far;mr.inputs['To Max'].default_value=mx
    L.new(cd.outputs['View Distance'],mr.inputs['Value']);em=N.new('ShaderNodeEmission');em.inputs['Color'].default_value=srgb(color);em.inputs['Strength'].default_value=strength
    ms=N.new('ShaderNodeMixShader');L.new(mr.outputs['Result'],ms.inputs['Fac']);L.new(src,ms.inputs[1]);L.new(em.outputs['Emission'],ms.inputs[2]);L.new(ms.outputs['Shader'],out.inputs['Surface'])
def link(o,parent=None,coll=None):
    (coll or CUR[0] or bpy.context.scene.collection).objects.link(o)
    if parent:o.parent=parent
    return o
CUR=[None]
def coll(name,hidden=True):
    c=bpy.data.collections.new(name)
    if not hidden:bpy.context.scene.collection.children.link(c)
    return c
def empty(name='e',loc=(0,0,0),rot=(0,0,0),parent=None,scale=1):
    e=bpy.data.objects.new(name,None);e.location=loc;e.rotation_euler=rot;e.scale=(scale,)*3 if not hasattr(scale,'__len__') else scale;return link(e,parent)
def inst(c,loc=(0,0,0),rot=0,scale=1,parent=None):
    e=bpy.data.objects.new('i_'+c.name,None);e.instance_type='COLLECTION';e.instance_collection=c;e.location=loc;e.rotation_euler=rot if hasattr(rot,'__len__') else(0,0,rot);e.scale=(scale,)*3 if not hasattr(scale,'__len__') else scale;return link(e,parent)
def from_bm(bm,m,parent=None,loc=(0,0,0),rot=(0,0,0),scale=(1,1,1),smooth=35,bevel=0,seg=3,sub=0,name='o'):
    me=bpy.data.meshes.new(name);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free()
    if smooth:
        me.shade_smooth()
        if smooth<180:me.set_sharp_from_angle(angle=math.radians(smooth))
    ms=m if isinstance(m,(list,tuple)) else [m]
    for x in ms:me.materials.append(x)
    o=bpy.data.objects.new(name,me);o.location=loc;o.rotation_euler=rot;o.scale=scale if hasattr(scale,'__len__') else(scale,)*3
    if bevel:
        b=o.modifiers.new('b','BEVEL');b.width=bevel;b.segments=seg;b.limit_method='ANGLE';b.angle_limit=math.radians(32);b.harden_normals=False
    if sub:
        s=o.modifiers.new('s','SUBSURF');s.levels=sub;s.render_levels=sub
    return link(o,parent)
def ball(m,r=1,loc=(0,0,0),scale=(1,1,1),parent=None,seg=40,rot=(0,0,0),**k):
    bm=bmesh.new();bmesh.ops.create_uvsphere(bm,u_segments=seg,v_segments=seg//2,radius=r);return from_bm(bm,m,parent,loc,rot,scale,smooth=180,**k)
def cyl(m,r1,r2,h,loc=(0,0,0),rot=(0,0,0),parent=None,seg=36,bevel=.012,scale=(1,1,1),**k):
    bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r1,radius2=r2,depth=h);return from_bm(bm,m,parent,loc,rot,scale,bevel=bevel,**k)
def box(m,s,loc=(0,0,0),rot=(0,0,0),parent=None,bevel=.02,taper=None,**k):
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1)
    for v in bm.verts:
        if taper and v.co.z>0:v.co.x*=taper[0];v.co.y*=taper[1]
        v.co=Vector((v.co.x*s[0],v.co.y*s[1],v.co.z*s[2]))
    return from_bm(bm,m,parent,loc,rot,bevel=bevel,**k)
def lathe(m,prof,loc=(0,0,0),rot=(0,0,0),parent=None,seg=48,scale=(1,1,1),smooth=40,arc=None,wave=None,**k):
    bm=bmesh.new();rows=[]
    n=seg if arc is None else seg+1
    for r,z in prof:
        row=[]
        for i in range(n):
            a=2*pi*i/seg if arc is None else arc[0]+(arc[1]-arc[0])*i/seg
            rr=r*(1+(wave[0]*math.cos(wave[1]*a) if wave else 0))
            row.append(bm.verts.new((rr*math.cos(a),rr*math.sin(a),z)))
        rows.append(row)
    for a,b in zip(rows,rows[1:]):
        for i in range(seg if arc is None else seg):
            j=(i+1)%n
            try:bm.faces.new((a[i],a[j],b[j],b[i]))
            except ValueError:pass
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5)
    o=from_bm(bm,m,parent,loc,rot,scale,smooth=smooth,**k);return o
def torus(m,R,r,loc=(0,0,0),rot=(0,0,0),parent=None,scale=(1,1,1),seg=56,ms=14):
    bm=bmesh.new();rows=[]
    for i in range(seg):
        a=2*pi*i/seg;rows.append([bm.verts.new(((R+r*math.cos(b))*math.cos(a),(R+r*math.cos(b))*math.sin(a),r*math.sin(b))) for b in[2*pi*j/ms for j in range(ms)]])
    for i in range(seg):
        for j in range(ms):bm.faces.new((rows[i][j],rows[(i+1)%seg][j],rows[(i+1)%seg][(j+1)%ms],rows[i][(j+1)%ms]))
    return from_bm(bm,m,parent,loc,rot,scale,smooth=180)
def tube(m,pts,r=.03,parent=None,loc=(0,0,0),rot=(0,0,0),taper=None,cyclic=False,res=5,smooth=True):
    cu=bpy.data.curves.new('t','CURVE');cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=res;cu.use_fill_caps=True;cu.resolution_u=10
    if smooth:
        s=cu.splines.new('NURBS');s.points.add(len(pts)-1);s.order_u=min(4,len(pts));s.use_endpoint_u=not cyclic
    else:
        s=cu.splines.new('POLY');s.points.add(len(pts)-1)
    s.use_cyclic_u=cyclic
    for i,p in enumerate(pts):
        s.points[i].co=(*p,1);s.points[i].radius=1 if taper is None else taper[i] if hasattr(taper,'__len__') else 1+(taper-1)*i/(len(pts)-1)
    cu.materials.append(m);o=bpy.data.objects.new('t',cu);o.location=loc;o.rotation_euler=rot;return link(o,parent)
def plate(m,pts,th,loc=(0,0,0),rot=(0,0,0),parent=None,bevel=.01,scale=(1,1,1),curve=0,**k):
    """2D outline in XZ, thickness in Y. curve bends it back around z."""
    bm=bmesh.new();vs=[bm.verts.new((x,-th/2,z)) for x,z in pts];f=bm.faces.new(vs)
    r=bmesh.ops.extrude_face_region(bm,geom=[f]);bmesh.ops.translate(bm,verts=[v for v in r['geom'] if isinstance(v,bmesh.types.BMVert)],vec=(0,th,0))
    if curve:
        for v in bm.verts:v.co.y+=curve*v.co.x**2
    return from_bm(bm,m,parent,loc,rot,scale,bevel=bevel,**k)
def between(m,a,b,r1,r2=None,parent=None,bevel=.01,seg=24):
    a,b=Vector(a),Vector(b);d=b-a;q=d.to_track_quat('Z','Y').to_euler();return cyl(m,r1,r2 if r2 is not None else r1,d.length,(a+b)/2,q,parent,seg=seg,bevel=bevel)
def cloth(m,w1,w2,h,parent=None,loc=(0,0,0),rot=(0,0,0),folds=5,depth=.05,sweep=.35,nx=48,nz=30,seed=0,trim=None,round_=.0,jag=0):
    """hanging cape: top at z=0, falls to -h, flares w1->w2, sweeps back in +y"""
    bm=bmesh.new();rows=[]
    for j in range(nz+1):
        t=j/nz;row=[]
        for i in range(nx+1):
            s=i/nx*2-1;w=(w1+(w2-w1)*t**.8)/2;x=s*w
            y=sweep*t**1.7*h+depth*(.25+t)*math.cos(s*pi*folds+seed)+.35*w1*(s*s)*-(1-t)*round_
            z=-h*t*(1-.04*math.cos(s*pi*folds+seed)*t)
            y+=.03*noise.noise(Vector((x*3,z*2,seed)))
            row.append(bm.verts.new((x,y,z)))
        rows.append(row)
    for j in range(nz):
        for i in range(nx):
            f=bm.faces.new((rows[j][i],rows[j][i+1],rows[j+1][i+1],rows[j+1][i]))
            if trim and(j>=nz-2 or i<1 or i>=nx-1):f.material_index=1
    o=from_bm(bm,[m,trim] if trim else m,parent,loc,rot,smooth=180);s=o.modifiers.new('sol','SOLIDIFY');s.thickness=.018;return o
# ---------- faces -------------
SMALL=[False]
def face_tex(name,color,eye='open',brow=0,mouth='smile',pupil='round',lid=0,look=(0,0),browcol=None):
    p=f'{TEX}/face_{name}.png';W=1024;im=Image.new('RGB',(W,W),(0,0,0));d=ImageDraw.Draw(im);c=color;dim=tuple(int(x*.35) for x in c)
    for s in(-1,1):
        cx=512+s*190;cy=440
        if eye=='closed':
            d.arc((cx-105,cy-60,cx+105,cy+110),200,340,fill=c,width=30)
        elif eye=='happy':
            d.arc((cx-100,cy-40,cx+100,cy+150),195,345,fill=c,width=34)
        else:
            rx,ry={'open':(98,118),'wide':(112,138),'narrow':(108,92),'half':(104,100)}[eye]
            d.ellipse((cx-rx,cy-ry,cx+rx,cy+ry),fill=c)
            lx,ly=cx+look[0]*40,cy+look[1]*40
            if pupil=='round':
                d.ellipse((lx-46,ly-56,lx+46,ly+56),fill=(0,0,0));d.ellipse((lx+4,ly-42,lx+34,ly-12),fill=c)
            elif pupil=='slit':d.ellipse((lx-22,ly-78,lx+22,ly+78),fill=(0,0,0))
            elif pupil=='star':
                pts=[(lx+math.sin(i*pi/8)*(66 if i%2==0 else 25),ly-math.cos(i*pi/8)*(74 if i%2==0 else 28)) for i in range(16)];d.polygon(pts,fill=(0,0,0))
            elif pupil=='small':d.ellipse((lx-26,ly-30,lx+26,ly+30),fill=(0,0,0))
            if lid:   # black lid, tilt with brow
                t=brow*70;y0=cy-ry+lid*2*ry
                d.polygon([(cx-140,cy-190),(cx+140,cy-190),(cx+140,y0+(-t if s>0 else t)),(cx-140,y0+(t if s>0 else -t))],fill=(0,0,0))
        if brow is not None and browcol!=False:
            t=brow*46;by=cy-(168 if eye!='closed' else 90)+ (abs(brow)*22 if brow>0 else 0)
            y1,y2=(by-t,by+t) if s<0 else (by+t,by-t)
            d.line([(cx-100,y1),(cx+100,y2)],fill=browcol or c,width=32)
            for xx,yy in((cx-100,y1),(cx+100,y2)):d.ellipse((xx-16,yy-16,xx+16,yy+16),fill=browcol or c)
    mx,my=512,700
    if mouth=='smile':d.arc((mx-120,my-110,mx+120,my+60),30,150,fill=c,width=28)
    elif mouth=='smirk':d.line([(mx-90,my+22),(mx-20,my+34),(mx+50,my+18),(mx+110,my-30)],fill=c,width=28,joint='curve')
    elif mouth=='grin':
        d.chord((mx-150,my-120,mx+150,my+95),0,180,fill=c)
        for i in range(-2,3):d.line([(mx+i*50,my-20),(mx+i*50,my+100)],fill=(0,0,0),width=9)
    elif mouth=='open':d.ellipse((mx-55,my-50,mx+55,my+70),fill=c)
    elif mouth=='shout':d.chord((mx-120,my-150,mx+120,my+110),0,180,fill=c)
    elif mouth=='pout':d.arc((mx-90,my-5,mx+90,my+120),205,335,fill=c,width=28)
    elif mouth=='t1':d.rounded_rectangle((mx-62,my-2,mx+62,my+42),22,fill=c)
    elif mouth=='t2':d.ellipse((mx-78,my-30,mx+78,my+66),fill=c)
    elif mouth=='t3':d.chord((mx-104,my-128,mx+104,my+112),0,180,fill=c);d.chord((mx-60,my+30,mx+60,my+100),0,180,fill=dim)
    elif mouth=='o':d.ellipse((mx-46,my-34,mx+46,my+58),fill=c)
    elif mouth=='none':pass
    elif mouth=='flat':d.line([(mx-75,my+20),(mx+75,my+20)],fill=c,width=28)
    if SMALL[0]:im=im.resize((512,512),Image.LANCZOS);W=512
    a=np.asarray(im).astype(float)/255;g=np.asarray(im.filter(ImageFilter.GaussianBlur(26*W/1024))).astype(float)/255
    yy=np.arange(W)[:,None,None];scan=.86+.14*((yy//(7 if W>600 else 4))%2)
    o=np.clip(a*scan+.5*g,0,1);Image.fromarray((o*255).astype('uint8')).save(p);return p
def face_mat(name,path,strength=3.2,tint=(.004,.005,.008,1)):
    m=bpy.data.materials.new('face_'+name);m.use_nodes=True;N=m.node_tree.nodes;L=m.node_tree.links;b=next(n for n in N if n.type=='BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value=tint;b.inputs['Roughness'].default_value=.12;b.inputs['Coat Weight'].default_value=1;b.inputs['Coat Roughness'].default_value=.03
    t=N.new('ShaderNodeTexImage');t.image=bpy.data.images.load(path,check_existing=False);t.extension='CLIP';uv=N.new('ShaderNodeUVMap');uv.uv_map='f';L.new(uv.outputs['UV'],t.inputs['Vector'])
    L.new(t.outputs['Color'],b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=strength;return m
def screen(m,w,h,parent,loc,depth=.12,rot=(0,0,0),e=2.6):
    """superellipse glass dome facing -Y with planar uv"""
    bm=bmesh.new();n=64;R=20;uv=bm.loops.layers.uv.new('f');rows=[]
    def se(a):
        c,s=math.cos(a),math.sin(a);return(math.copysign(abs(c)**(2/e),c),math.copysign(abs(s)**(2/e),s))
    for j in range(1,R+1):
        t=j/R;rows.append([bm.verts.new((se(2*pi*i/n)[0]*w*t,-depth*(1-t**2.4),se(2*pi*i/n)[1]*h*t)) for i in range(n)])
    c=bm.verts.new((0,-depth,0))
    fs=[bm.faces.new((c,rows[0][(i+1)%n],rows[0][i])) for i in range(n)]
    for a,b in zip(rows,rows[1:]):
        for i in range(n):fs.append(bm.faces.new((a[i],a[(i+1)%n],b[(i+1)%n],b[i])))
    for f in fs:
        for l in f.loops:l[uv].uv=(.5+l.vert.co.x/(2*w),.5+l.vert.co.z/(2*w)+.02)
    o=from_bm(bm,m,parent,loc,rot,smooth=180);return o
def rim(m,w,h,r,parent,loc,rot=(0,0,0),e=2.6):
    pts=[]
    for i in range(48):
        a=2*pi*i/48;c,s=math.cos(a),math.sin(a);pts.append((math.copysign(abs(c)**(2/e),c)*w,0,math.copysign(abs(s)**(2/e),s)*h))
    return tube(m,pts,r,parent,loc,rot,cyclic=True)
def fur(m,R,r,loc,parent,n=170,scale=(1,1,1),length=.09,seed=1,rot=(0,0,0),thick=.022):
    """ring of tufts"""
    rnd=random.Random(seed);bm=bmesh.new()
    for i in range(n):
        a=2*pi*rnd.random();b=2*pi*rnd.random();c=Vector(((R+r*math.cos(b))*math.cos(a),(R+r*math.cos(b))*math.sin(a),r*math.sin(b)))
        nrm=Vector((math.cos(b)*math.cos(a),math.cos(b)*math.sin(a),math.sin(b)-.35)).normalized()
        q=nrm.to_track_quat('Z','Y').to_matrix().to_4x4();L_=length*rnd.uniform(.7,1.4)
        bmesh.ops.create_cone(bm,cap_ends=False,segments=5,radius1=thick*rnd.uniform(.8,1.5),radius2=0,depth=L_,matrix=Matrix.Translation(c+nrm*L_*.35)@q)
    o=from_bm(bm,m,parent,loc,rot,scale,smooth=180);torus(m,R,r,loc,rot,parent,scale);return o
def hand(m,joint,p,parent,r=.075,curl=.6,dirv=(0,-.3,-1)):
    e=empty('hand',p,Vector(dirv).to_track_quat('-Z','Y').to_euler(),parent)
    ball(m,r,(0,0,-.02),(1,.8,1.1),e)
    for x in(-.6,0,.6):
        tube(m,[(x*r,-.01,-.06),(x*r*1.15,-.035,-.11),(x*r*1.1,-.075*curl-.03,-.13),(x*r,-.12*curl-.01,-.105)],.021,e,taper=.8)
    tube(m,[(r*.8,-.01,-.01),(r*1.3,-.05,-.05),(r*1.05,-.09,-.085)],.021,e);return e
def arm(parent,sh,el,ha,c1,joint,c2,handm,r=.075,cuff=None,**hk):
    ball(joint,r*.95,sh,parent=parent);between(c1,sh,el,r*.92,r*.8,parent);ball(joint,r*.86,el,parent=parent)
    d=(Vector(ha)-Vector(el));w=Vector(el)+d*.82;between(c2,Vector(el)+d*.08,w,r*.85,r*1.15,parent)
    if cuff:between(cuff,Vector(el)+d*.72,Vector(el)+d*.9,r*1.25,r*1.45,parent)
    return hand(handm,joint,ha,parent,dirv=d,**hk)
