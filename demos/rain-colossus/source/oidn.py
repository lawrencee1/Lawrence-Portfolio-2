import ctypes as C,importlib.util,numpy as np,OpenEXR,os
L=os.path.join(importlib.util.find_spec('bpy').submodule_search_locations[0],'lib')
for n in('libtbb.so.12',):
    try:C.CDLL(f'{L}/{n}',mode=C.RTLD_GLOBAL)
    except OSError:pass
O=C.CDLL(f'{L}/libOpenImageDenoise.so.2');vp=C.c_void_p
O.oidnNewDevice.restype=vp;O.oidnNewDevice.argtypes=[C.c_int];O.oidnCommitDevice.argtypes=[vp];O.oidnNewFilter.restype=vp;O.oidnNewFilter.argtypes=[vp,C.c_char_p]
O.oidnSetSharedFilterImage.argtypes=[vp,C.c_char_p,vp,C.c_int,C.c_size_t,C.c_size_t,C.c_size_t,C.c_size_t,C.c_size_t];O.oidnSetFilterBool.argtypes=[vp,C.c_char_p,C.c_bool]
O.oidnCommitFilter.argtypes=[vp];O.oidnExecuteFilter.argtypes=[vp];O.oidnGetDeviceError.argtypes=[vp,C.POINTER(C.c_char_p)];O.oidnGetDeviceError.restype=C.c_int;O.oidnReleaseFilter.argtypes=[vp]
dev=O.oidnNewDevice(1);O.oidnCommitDevice(dev)
def run(color,alb=None,nrm=None,hdr=True,clean=False):
    im={b'color':color,b'albedo':alb,b'normal':nrm};im={k:np.ascontiguousarray(v,np.float32) for k,v in im.items() if v is not None};out=np.empty_like(im[b'color']);h,w=out.shape[:2]
    f=O.oidnNewFilter(dev,b'RT')
    for k,v in list(im.items())+[(b'output',out)]:O.oidnSetSharedFilterImage(f,k,v.ctypes.data_as(vp),3,w,h,0,0,0)
    O.oidnSetFilterBool(f,b'hdr',hdr);O.oidnSetFilterBool(f,b'cleanAux',clean);O.oidnCommitFilter(f);O.oidnExecuteFilter(f);e=C.c_char_p()
    if O.oidnGetDeviceError(dev,C.byref(e)):raise RuntimeError(e.value)
    O.oidnReleaseFilter(f);return out
def load(p):
    f=OpenEXR.File(p,separate_channels=True);d={}
    for q in f.parts:
        n=q.name().split('.',1)[1];c={k.rsplit('.',1)[1]:v.pixels for k,v in q.channels.items()}
        d[n]=np.stack([c[k] for k in('RGBA' if 'A' in c else 'RGB' if 'R' in c else 'XYZ') if k in c],-1).astype(np.float32) if len(c)>1 else list(c.values())[0].astype(np.float32)
    return d
def denoise(p,groups=('sky','city','lantern','eye','bolt')):
    d=load(p);al=np.clip(d['Denoising Albedo'],0,1);nr=d['Denoising Normal'];al=run(al,hdr=False);nr=run(nr,hdr=False)
    o={g:run(d['Combined_'+g],al,nr,clean=True) for g in groups if 'Combined_'+g in d}
    o['alpha']=d['Combined'][...,3];o['depth']=d.get('Depth');o['normal']=d['Normal'];o['albedo']=al;return o
