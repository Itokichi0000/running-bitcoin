#!/usr/bin/env python3
"""Numeric look comparison: python3 tools/look.py img [img ...]  -> exposure, contrast, saturation, colour of shadows / mids / highlights, sky and roof regions, sharpness.
Compare ours with stills of the reference taken at the same kind of place."""
import sys, subprocess, numpy as np
def load(f, w=960, h=540):
    raw = subprocess.run(['ffmpeg','-v','error','-i',f,'-vf',f'scale={w}:{h}:flags=area','-frames:v','1','-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout
    return np.frombuffer(raw,np.uint8).reshape(h,w,3).astype(np.float32)/255
def desc(a):
    Y=a@np.array([.2126,.7152,.0722]); mx=a.max(2); mn=a.min(2); S=(mx-mn)/(mx+1e-4); p=np.percentile(Y,[2,25,50,75,98])
    def tone(m): c=a[m].mean(0) if m.any() else np.zeros(3); return '%3d %3d %3d'%tuple(c*255)
    lo,hi=np.percentile(Y,[25,80]); gx=np.abs(np.diff(Y,axis=1)).mean()*100
    return ' '.join('%.2f'%v for v in p)+'  sat %.2f  shad %s  mid %s  high %s  sky %s  roof %s  detail %.2f'%(S.mean(),tone(Y<lo),tone((Y>=lo)&(Y<hi)),tone(Y>=hi),'%3d %3d %3d'%tuple(a[10:90,400:560].reshape(-1,3).mean(0)*255),'%3d %3d %3d'%tuple(a[430:520,330:430].reshape(-1,3).mean(0)*255),gx)
print(' '*24+'Y2   Y25  Y50  Y75  Y98')
for f in sys.argv[1:]: print(f.split('/')[-1][:22].ljust(23),desc(load(f)))
