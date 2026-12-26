"""GOES-19 GLM (NOAA). Paquetes de 20 s por fecha UTC. Solo destellos de buena calidad."""
import concurrent.futures as cf
import datetime as dt
import io, json, re, sys, time, threading
from pathlib import Path
import h5py, numpy as np, requests

BASE='https://noaa-goes19.s3.amazonaws.com/'
UTC=dt.timezone.utc
local=threading.local()

def get(key):
    if not hasattr(local,'s'):
        local.s=requests.Session()
    for i in range(3):
        try:
            r=local.s.get(BASE+key,timeout=(5,12))
            r.raise_for_status()
            return r.content
        except requests.RequestException:
            if i==2: raise
            time.sleep(1+i)

def index(hour):
    path=dt.datetime.fromtimestamp(hour,UTC).strftime('GLM-L2-LCFA/%Y/%j/%H/')
    xml=get('?list-type=2&prefix='+path).decode()
    keys={}
    for key,t,z in re.findall(r'<Key>(GLM-L2-LCFA/[\w./-]+_G19_s(\d{13})0_e(\d{13})0_c\d+\.nc)</Key>',xml):
        stamp=lambda v:int(dt.datetime.strptime(v,'%Y%j%H%M%S').replace(tzinfo=UTC).timestamp())
        if key.startswith(path) and stamp(z)-stamp(t)==20:
            keys[stamp(t)]=key
    return keys

def read(pair):
    t,key=pair
    try:
        raw=get(key)
        with h5py.File(io.BytesIO(raw)) as f:
            if abs(float(f['product_time'][()])+946728000-t)>.5:raise ValueError('fecha')
            lat,lon,q=(f[k][:] for k in ('flash_lat','flash_lon','flash_quality_flag'))
            stamp=f['flash_time_offset_of_first_event']
            sec=stamp[:].view('uint16')*float(stamp.attrs['scale_factor'][0])+float(stamp.attrs['add_offset'][0])
            if not (len(lat)==len(lon)==len(q)==len(sec)==f['flash_count'][()]):raise ValueError('dimensiones')
            sel=(q==0)&(lat>=-11.5)&(lat<=-1)&(lon>=-84)&(lon<=-75)&(sec>=-5)&(sec<=20.01)
            rows=[[round(float(s)*1000),round(float(a)*10000),round(float(b)*10000)] for s,a,b in zip(sec[sel],lat[sel],lon[sel])]
        return str(t),rows
    except Exception as exc:
        print('Omitido',t,type(exc).__name__,str(exc)[:85])
        return str(t),None

def update(out,end):
    start=end-3*3600-120
    old=json.loads(out.read_text()) if out.exists() else {}
    packets={k:v for k,v in old.get('packets',{}).items() if start<=int(k)<end}
    keys={}
    for hour in range(start//3600*3600,end,3600):
        if all(str(t) in packets for t in range(max(start,hour),min(end,hour+3600),20)):continue
        try:keys.update(index(hour))
        except requests.RequestException:print('Sin catálogo',hour)
    pending=[(t,k) for t,k in sorted(keys.items(),reverse=True) if start<=t<end and str(t) not in packets]
    with cf.ThreadPoolExecutor(max_workers=10) as pool:
        for k,v in pool.map(read,pending):
            if v is not None:packets[k]=v
    last=max(map(int,packets),default=0)+20
    if last<=old.get('until',0) and len(packets)<=len(old.get('packets',{})):return
    if last<end-1800 or len(packets)<180:raise RuntimeError('Cobertura insuficiente')
    print('GLM',len(packets),'intervalos',sum(map(len,packets.values())),'destellos',dt.datetime.fromtimestamp(last,UTC))
    for name,a,b in [('Piura',-5.2,-80.63),('Sullana',-4.9,-80.69),('Tumbes',-3.55,-80.39),('Chiclayo',-6.79,-79.83),('Trujillo',-8.09,-79.1)]:
        print(name,'a 50 km',sum((lat/10000-a)**2+(lon/10000-b)**2<.45**2 for v in packets.values() for _,lat,lon in v))
    producto = dict(version=1,until=last,packets=packets)
    # La ausencia de otro sensor nunca interrumpe el archivo de destellos.
    if abs(time.time()-end)<300:
        try:
            from pinar_noaa import indicadores
            producto["norte"] = indicadores()
        except Exception as exc:
            print("Sensores regionales no disponibles",type(exc).__name__)
    out.write_text(json.dumps(producto,separators=(',',':'),sort_keys=True))

if __name__=='__main__':
    end=int(dt.datetime.fromisoformat(sys.argv[2]).timestamp()) if len(sys.argv)>2 and sys.argv[2]!='--sample' else int(time.time())
    update(Path(sys.argv[1]),end//20*20)
