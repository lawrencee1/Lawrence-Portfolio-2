"""The giant: a calm bronze face with closed eyes, hair cast as rolling waves, and a halo of lamps."""
import sys;sys.path.insert(0,'.');sys.path.insert(0,'..')
from head_test import *
from sdf import tube
GS=20.5
GIANT={**macro(sex=.45,asian=.45,cauc=.20,afr=.35,age=.92,muscle=.4),'head/head-oval':.5,'mouth/mouth-lowerlip-volume-inflate':.5,'mouth/mouth-upperlip-volume-inflate':.4,'nose/nose-scale-vert-incr':.35,
 **sym('cheek','cheek-volume-inflate',.25),**sym('eyes','eye-size-big',.5),'expression/units/caucasian/eye-left-closure':1.0,'expression/units/caucasian/eye-right-closure':1.0,**sym('ears','ear-lobe-max',.9)}
def catmull(P,n):
    P=np.asarray(P,float);Q=np.concatenate([[2*P[0]-P[1]],P,[2*P[-1]-P[-2]]]);o=[]
    for i in range(len(P)-1):
        t=np.linspace(0,1,n,endpoint=False)[:,None];a,b,c,d=Q[i:i+4];o.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-3*c+d-a)*t**3))
    return np.concatenate(o+[P[-1:]])
def lock(path,w0,w1,ridges=5):
    """a cast lock of hair: a swept, ridged ribbon that ends in a curl"""
    n=len(path);T=np.gradient(path,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);up=path-np.array([0,.0,.0]);up=up-(up*T).sum(1,keepdims=True)*T;up/=np.maximum(np.linalg.norm(up,axis=1,keepdims=True),1e-6);sd=np.cross(T,up)
    m=40;a=np.linspace(0,2*np.pi,m,endpoint=False);s=np.linspace(0,1,n)[:,None];w=(w0*(1-s)+w1*s)*np.sin(np.clip(s*6,0,1)*np.pi/2);r=1+.10*np.cos(a*ridges*2)[None]*(np.sin(a)[None]>-.2)
    v=path[:,None]+sd[:,None]*(np.cos(a)[None]*r*w)[...,None]+up[:,None]*(np.sin(a)[None]*r*w*.62)[...,None]
    i,j=np.meshgrid(np.arange(n-1),np.arange(m),indexing='ij');k=(j+1)%m;return v.reshape(-1,3),np.stack([i*m+j,i*m+k,(i+1)*m+k,(i+1)*m+j],-1).reshape(-1,4)
def giant(loc,yaw,tilt=0,lamps=14):
    p,used,q,uv=human_mesh(GIANT);e=(p[J['metadata']['joint_pos_idxs']['eye.L____head']].mean(0)+p[J['metadata']['joint_pos_idxs']['eye.R____head']].mean(0))/2
    v=(p[used]-e)*GS;keep=(v[q][:,:,2].mean(1)>-9.5)&(np.abs(v[q][:,:,0]).mean(1)<6.6);E=empty(loc,yaw,None);E.rotation_euler=(math.radians(tilt),0,math.radians(yaw))
    m=bronze('giantskin',patina=.60,tint=(1.0,.97,.92),scale=1.1);o=mkmesh('gface',v,q[keep],m,attrs={'mask':np.tile([.35,.4,.3],(len(v),1))});o.parent=E;s=o.modifiers.new('s','SUBSURF');s.levels=s.render_levels=3
    rg=np.random.default_rng(11);hv=[];hf=[];n0=0;C=np.array([0,1.75,.55]);R=np.array([1.62,2.05,2.30])
    for row,(th0,cnt) in enumerate(((.18,9),(.42,13),(.70,17),(1.00,19),(1.32,19),(1.66,17),(2.0,15))):
        for i in range(cnt):
            ph=(i+.5*(row%2)+rg.normal()*.12)/cnt*2*np.pi;th=th0+rg.normal()*.03;P=[]
            for k in range(9):
                s=k/8;t=th+s*.50+.0*s;a=ph+.30*np.sin(s*5.2+ph*2)*np.sign(np.sin(ph)+1e-3)*(.5+.5*s);lift=1.02+.05*np.sin(s*np.pi)+.13*s**4;P.append(C+R*lift*np.array([np.sin(t)*np.cos(a),np.sin(t)*np.sin(a),np.cos(t)]))
            end=P[-1];d=P[-1]-P[-2];d/=np.linalg.norm(d);u=(end-C)/np.linalg.norm(end-C)
            for k in range(1,9):an=k*.62;r=.20*(1-k*.085);end=end+d*np.cos(an)*r*1.0+u*np.sin(an)*r*1.0;P.append(end)
            P=catmull(P,7);mid=P[len(P)//4]
            if mid[1]<.15 and mid[2]<1.75 and abs(mid[0])<1.5:continue
            if (P[:60:6,1]<-.12).any() and mid[2]<2.0:continue
            a,b=lock(P,.40,.07);hv.append(a);hf.append(b+n0);n0+=len(a)
    hv=np.concatenate(hv);h=mkmesh('ghair',hv,np.concatenate(hf),bronze('ghairm',patina=.72,tint=(.90,1.0,1.02),scale=1.3),attrs={'mask':np.tile([.4,.3,.3],(len(hv),1))});h.parent=E
    # halo
    HR,cy,cz=3.75,2.35,.95;br=simple('halo',(.62,.40,.14),.30,metal=1.0,bump=(9,.01));a=np.linspace(0,2*np.pi,241);rng=[]
    for r,t in((HR,.075),(HR-.42,.045)):
        vv,ff=tube(np.stack([np.cos(a)*r,np.full(241,cy),np.sin(a)*r+cz],1),t,16);mkmesh('ring',vv,ff,br).parent=E
    gl=simple('hglass',(1,.7,.35),.3,emit=((1,.56,.20),46))
    for i in range(lamps*3):
        t=i/(lamps*3)*2*np.pi;c,s=np.cos(t),np.sin(t);vv,ff=tube(np.array([[c*(HR-.42),cy,s*(HR-.42)+cz],[c*HR,cy,s*HR+cz]]),.02,8);mkmesh('spoke',vv,ff,br).parent=E
    for i in range(lamps):
        t=(i+.5)/lamps*2*np.pi;bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=12,radius=.125,location=(np.cos(t)*(HR+.20),cy,np.sin(t)*(HR+.20)+cz));o=bpy.context.object;o.scale=(1,1,1.35);bpy.ops.object.shade_smooth();o.data.materials.append(gl);o.parent=E;o.lightgroup='eye'
    return E
if __name__=='__main__':
    reset();giant((0,0,0),0);lights();s=bpy.context.scene;cam=camera(560,640,36);cycles(24,True);s.view_settings.exposure=1.3;s.render.image_settings.file_format='PNG'
    for i,a in enumerate((8,52)):
        r=math.radians(a);L=Vector((math.sin(r)*15,-math.cos(r)*15,-1.5));cam.location=L;cam.rotation_euler=(Vector((0,.6,-.3))-L).to_track_quat('-Z','Y').to_euler();s.render.filepath=os.path.abspath(f'out/g{i}.png');bpy.ops.render.render(write_still=True)
