"""GOES-19 Norte. Corte RRQPE, ACHA, ACHT y GLM. Solo productos de NOAA."""
import base64
import concurrent.futures as cf
from datetime import datetime, timezone
import io
import json
from pathlib import Path
import re
import sys
import time
import zlib

import h5py
import numpy as np
from scipy.ndimage import gaussian_filter, maximum_filter
import glm_norte as glm

UTC = timezone.utc
RAIN = 'https://noaa-enterprise-rainrate-pds.s3.amazonaws.com/'
PRODUCTS = {'rr':'G19/ABI-L2-FLDK-RRQPE-AWIPS', 'h':'ABI-L2-ACHAF', 'c':'ABI-L2-ACHTF'}


def download(key):
    if key.startswith('G19/') or 'prefix=G19/' in key:
        for i in range(3):
            try:
                res = glm.requests.get(RAIN+key,timeout=(6,35))
                res.raise_for_status()
                return res.content
            except glm.requests.RequestException:
                if i==2: raise
                time.sleep(2)
    return glm.get(key)


def catalog(job):
    kind,hour=job
    fmt='%Y/%m/%d/%H/' if kind=='rr' else '%Y/%j/%H/'
    path=PRODUCTS[kind]+'/'+datetime.fromtimestamp(hour,UTC).strftime(fmt)
    try:
        xml=download('?list-type=2&prefix='+path).decode()
        entries={}
        for key in re.findall(r'<Key>([\w./-]+\.nc)</Key>',xml):
            stamp=re.search(r'_e(\d+)\d_c\d+\.nc$',key)
            if not (stamp and key.startswith(path) and '_g19_s' in key.lower()):continue
            end=int(datetime.strptime(stamp[1],('%Y%m%d' if kind=='rr' else '%Y%j')+'%H%M%S').replace(tzinfo=UTC).timestamp())
            entries[round(end/600)*600]=(end,key)
        return kind,entries
    except Exception as exc:
        print('Catálogo incompleto',path,type(exc).__name__)
        return kind,{}


def scalar(obj,k):
    return float(np.asarray(obj.attrs[k]).item())


def sample(job):
    kind,(end,key)=job
    data=download(key)
    with h5py.File(io.BytesIO(data),'r') as f:
        fin=datetime.fromisoformat(f.attrs['time_coverage_end'].decode()).timestamp()
        if abs(fin-end)>1: raise ValueError('Hora de imagen')
        g=f['goes_imager_projection']
        lon0=scalar(g,'longitude_of_projection_origin')
        if g.attrs['sweep_angle_axis']!=b'x' or abs(lon0+75)>1:raise ValueError('Proyección')
        a,b=scalar(g,'semi_major_axis'),scalar(g,'semi_minor_axis')
        H=a+scalar(g,'perspective_point_height')
        step=1 if kind=='rr' else 5
        y,x=np.mgrid[0:341:step,0:321:step]
        lon,lat=np.radians(-82.6+x*.02-lon0),np.radians(-2.8-y*.02)
        phi=np.arctan((b/a)**2*np.tan(lat))
        rc=b/np.sqrt(1-(1-(b/a)**2)*np.cos(phi)**2)
        sx=H-rc*np.cos(phi)*np.cos(lon)
        sy=-rc*np.cos(phi)*np.sin(lon)
        sz=rc*np.sin(phi)
        def index(axis,angle):
            v=f[axis]
            scale=scalar(v,'scale_factor')
            if not np.all(np.diff(v[:])==1): raise ValueError('Eje irregular')
            indices=np.rint((angle-scalar(v,'add_offset'))/scale-v[0]).astype(int)
            if indices.min()<0 or indices.max()>=len(v):raise ValueError('Coordenadas')
            return indices
        xx=index('x',np.arcsin(-sy/np.sqrt(sx*sx+sy*sy+sz*sz)))
        yy=index('y',np.arctan2(sz,sx))
        def read(v):
            return v[yy.min():yy.max()+1,xx.min():xx.max()+1][yy-yy.min(),xx-xx.min()]
        v=f[dict(rr='RRQPE',h='HT',c='TEMP')[kind]]
        raw,q=read(v),read(f['DQF'])
        lo,hi=v.attrs['valid_range']
        ok=(raw>=lo)&(raw<=hi)
        z=raw*scalar(v,'scale_factor')+scalar(v,'add_offset')
        if kind=='rr':
            if v.attrs['units']!=b'mm h-1':raise ValueError('Unidad RRQPE')
            ok &= ((q==0)|(q==64))&(z>=0)&(z<100.01)
            if not ok.any():raise ValueError('Sin tasa utilizable')
            r=np.where(ok,np.rint(z*10)+2000*(q==64),65535).astype('<u2')
            packed=zlib.compress(r.tobytes(),6)
        else:
            if v.attrs['units']!=(b'm' if kind=='h' else b'K'):raise ValueError('Unidad ABI')
            val=np.rint(z/100 if kind=='h' else z-273.15+110)
            packed=np.where(ok&(q==0)&(val>=0)&(val<255),val,255).astype('uint8').tobytes()
        return base64.b64encode(packed).decode()


def match(a,b,x,y):
    if not 18<=x<303 or not 18<=y<323:return
    block=a[y-10:y+11,x-10:x+11]
    if not np.isfinite(block).all() or block.std()<.15:return
    win=np.lib.stride_tricks.sliding_window_view(b[y-17:y+18,x-17:x+18],(21,21))
    s=np.mean((win-win.mean(axis=(2,3),keepdims=True))*(block-block.mean()),axis=(2,3))/(win.std(axis=(2,3))*block.std()+1e-8)
    if not np.any(np.isfinite(s)):return
    i,k=np.unravel_index(np.nanargmax(s),s.shape)
    if s[i,k]<.62 or min(i,k)<=0 or max(i,k)>=14:return
    return np.array([7-k,7-i])


def track(frames):
    smooth=[]
    for i,f in enumerate(frames):
        v=np.frombuffer(zlib.decompress(base64.b64decode(f['rr'])),dtype='<u2').reshape(341,321)
        a=np.log1p(np.where(v==65535,np.nan,(v%2000)/10))
        p=gaussian_filter(a,1.35)
        smooth.append(p)
        ys,xs=np.where((p==maximum_filter(p,size=19))&(p>=np.log1p(2.5)))
        f['cores']=[]
        for x,y in sorted(zip(xs.tolist(),ys.tolist()),key=lambda xy:-p[xy[1],xy[0]]):
            if len(f['cores'])>=12:break
            if any(max(abs(x-u),abs(y-v))<=9 for u,v,_ in f['cores']):continue
            motion=None
            if i>=2 and all(abs(frames[k]['t']-frames[k-1]['t']-600)<=5 for k in (i-1,i)):
                a=match(p,smooth[i-1],x,y)
                if a is not None:
                    b=match(smooth[i-1],smooth[i-2],x-a[0],y-a[1])
                    if b is not None and np.linalg.norm(a-b)<=2.5 and a.dot(b)>0:
                        motion=((a+b)/2).tolist()
            f['cores'].append([x,y,motion])


def lightning(frames):
    windows={}
    for f in frames:
        stop=f['t']//20*20
        if f.get('missing',30)>0:windows[stop]=list(range(stop-600,stop,20))
    if not windows:return
    wanted=set(sum(windows.values(),[]))
    keys={}
    for h in sorted({k//3600*3600 for k in wanted}):
        try:keys.update(glm.index(h))
        except Exception as exc:print('Falta catálogo GLM',h,type(exc).__name__)
    with cf.ThreadPoolExecutor(9) as pool:
        packets={int(k):v for k,v in pool.map(glm.read,[(k,keys[k]) for k in sorted(wanted,reverse=True) if k in keys]) if v is not None}
    for f in frames:
        times=windows.get(f['t']//20*20)
        if not times:continue
        missing=sum(k not in packets for k in times)
        if missing>f.get('missing',30):continue
        f['missing']=missing
        f['fl']=[[lon/10000,lat/10000] for k in times for ms,lat,lon in packets.get(k,[])
                 if -826000<=lon<=-762000 and -96000<=lat<=-28000]


def main(path,now):
    old=json.loads(path.read_text()) if path.exists() else {}
    slots={round(f['t']/600)*600:f for f in old.get('frames',[]) if now-10800<=f['t']<=now}
    keys={name:{} for name in PRODUCTS}
    with cf.ThreadPoolExecutor(5) as pool:
        jobs=[(kind,now-3600*i) for kind in PRODUCTS for i in range(4)]
        for kind,entries in pool.map(catalog,jobs):keys[kind].update(entries)
        # Recuperar hasta seis barridos por pasada, comenzando con el más reciente.
        new=[t for t,(end,_) in keys['rr'].items() if now-10800<=end<=now and t not in slots]
        todo=sorted(new,reverse=True)[:6]
        todo.extend(t for t,f in slots.items() if f.get('incomplete'))
        pending={}
        for t in todo:
            end=slots[t]['t'] if t in slots else keys['rr'][t][0]
            for k in PRODUCTS:
                if t in slots and k not in slots[t]['incomplete']:continue
                if t in keys[k] and abs(keys[k][t][0]-end)<=3:
                    pending[t,k]=pool.submit(sample,(k,keys[k][t]))
        for t in todo:
            f=slots.get(t) or dict(t=keys['rr'][t][0],fl=[],missing=30,incomplete=['rr','h','c'])
            for k in list(f['incomplete']):
                if (t,k) in pending:
                    try:
                        f[k]=pending[t,k].result()
                        f['incomplete'].remove(k)
                    except Exception as exc:print('Sin producto',t,k,type(exc).__name__,str(exc)[:90])
            if 'rr' not in f:continue
            for k in f['incomplete']:f[k]=base64.b64encode(bytes([255])*4485).decode()
            slots[t]=f
    frames=[slots[t] for t in sorted(slots)[-18:]]
    if not frames or now-frames[-1]['t']>3600:raise RuntimeError('RRQPE atrasado. Se mantiene la publicación anterior.')
    lightning(frames)
    track(frames)
    print('Corte UTC',datetime.fromtimestamp(frames[-1]['t'],UTC),'barridos',len(frames),
          'GLM faltantes',[f['missing'] for f in frames],'ABI faltantes',[f['incomplete'] for f in frames])
    if old.get('frames')==frames:return
    if old and old['frames'][-1]['t']>frames[-1]['t']:raise ValueError('Se impide retroceso')
    data=dict(version=1,generated=int(time.time()),frames=frames)
    tmp=path.with_suffix('.tmp')
    tmp.write_text(json.dumps(data,separators=(',',':')))
    tmp.replace(path)


if __name__=='__main__':main(Path(sys.argv[1]),int(time.time()))
