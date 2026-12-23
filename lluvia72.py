"""Boletines públicos del comparador. No intervienen en el pronóstico ni en los avisos.
ECMWF Open Data, NOAA y Open-Meteo · CC BY 4.0 · Raúl Edwin Zavala Sánchez.
"""
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen
import json
import math
import sys
import time

UTC = timezone.utc
H = timedelta(hours=1)
POINTS = {'Piura': (-5.206,-80.616), 'Talara': (-4.577,-81.254),
          'Tumbes': (-3.551,-80.385), 'Chiclayo': (-6.787,-79.828), 'Trujillo': (-8.087,-79.109)}
ENSEMBLE = {'ifs': ('ecmwf_ifs025',51), 'gefs': ('gfs025',31), 'aifs': ('ecmwf_aifs025',51)}
def stamp(t):
    return t.strftime('%Y-%m-%dT%H:%MZ')

def parse(s):
    return datetime.fromisoformat(s.replace('Z','+00:00'))

def check(test, message):
    if not test:
        raise ValueError(message)

def download(url, block=None):
    headers = {'User-Agent':'ElNinoPiura/1.0 (https://rezavalas.github.io/elninopiura/)', 'Accept-Encoding':'identity'}
    limit = 16000000
    if block:
        offset, size = block
        check(0<size<=limit and offset>=0, 'Rango fuera de límites')
        interval = f'{offset}-{offset+size-1}'
        headers['Range'] = 'bytes='+interval
    for retry in range(2):
        try:
            with urlopen(Request(url,headers=headers),timeout=24) as response:
                if block:
                    check(response.status==206 and response.headers.get('Content-Range','').startswith('bytes '+interval+'/'), 'Rango incorrecto')
                body = response.read(limit+1)
                check(len(body)<=limit and (not block or len(body)==size), 'Archivo incompleto')
                return body
        except OSError as exc:
            if retry or getattr(exc,'code',0) in (400,403,404,429):
                raise
            time.sleep(2)

def windows(now):
    first = now.replace(hour=now.hour//6*6,minute=0,second=0,microsecond=0)+6*H
    return [first+6*i*H for i in range(3)]

def valid(x):
    return type(x) in (float,int) and 0<=x<=3000 and math.isfinite(x)

def stats(series, count):
    values = sorted(x for x in series if valid(x))
    n = len(values)
    if n*10<count*9:
        return None
    def quant(p):
        i, frac = divmod((n-1)*p,1)
        i = int(i)
        return round(values[i]*(1-frac)+values[min(n-1,i+1)]*frac,2)
    return dict(mm=quant(.5),lo=quant(.1),hi=quant(.9),n=n,
                counts=[sum(x>=threshold for x in values) for threshold in (1,10,25)])

def ensembles(name, cuts):
    model,count = ENSEMBLE[name]
    coords = list(POINTS.values())
    params = dict(latitude=','.join(str(x[0]) for x in coords), longitude=','.join(str(x[1]) for x in coords),
                  hourly='precipitation',models=model,timezone='GMT',forecast_days=5,cell_selection='nearest',
                  elevation=','.join(['nan']*len(coords)))
    data = json.loads(download('https://ensemble-api.open-meteo.com/v1/ensemble?'+urlencode(params,safe=',')))
    check(isinstance(data,list) and len(data)==len(coords),'Faltan ubicaciones')
    keys = ['precipitation']+[f'precipitation_member{i:02d}' for i in range(1,count)]
    output = {}
    for city,entry in zip(POINTS,data):
        lat,lon = POINTS[city]
        if abs(lat-entry['latitude'])>.14 or abs(lon-entry['longitude'])>.14 or entry.get('utc_offset_seconds')!=0:
            print('Omitir ubicación',city,name)
            continue
        hours = entry['hourly']
        times = hours['time']
        check(len(times)==len(set(times)),'Horas repetidas')
        pos = {s:i for i,s in enumerate(times)}
        members = [hours[k] for k in keys if entry['hourly_units'].get(k)=='mm' and len(hours.get(k,[]))==len(times)]
        for cut in cuts:
            indices = [pos.get(stamp(cut+i*H)[:-1]) for i in range(1,73)]
            def interval(a,b):
                span = indices[a:b]
                if None in span:
                    return None
                # Acumular por miembro antes de ordenar y calcular percentiles.
                amounts = [round(math.fsum(m[i] for i in span),5) for m in members if all(valid(m[i]) for i in span)]
                return stats(amounts,count)
            output[city,cut] = {'sum':[interval(0,n) for n in (24,48,72)],
                                'day':[interval(n-24,n) for n in (24,48,72)]}
    return output

def field(run,step):
    path = run.strftime('%Y%m%d/%Hz/ifs/0p1/oper/%Y%m%d%H0000-')+f'{step}h-oper-fc-sfc.'
    hosts = ['https://ecmwf-forecasts.s3.eu-central-1.amazonaws.com/', 'https://data.ecmwf.int/forecasts/']
    for host in hosts:
        try:
            lines = download(host+path+'index').splitlines()
            matches = [r for r in map(json.loads,filter(None,lines)) if r.get('param')=='tp' and r.get('levtype')=='sfc'
                       and r.get('type')=='fc' and int(r['step'])==step and str(r['date'])==run.strftime('%Y%m%d')
                       and int(r['time'])==run.hour*100]
            check(len(matches)==1,'Índice tp')
            row = matches[0]
            return download(host+path+'grib2',(int(row['_offset']),int(row['_length'])))
        except Exception:
            if host==hosts[-1]:
                raise

def points(payload,run,step):
    import eccodes as ec
    handle = ec.codes_new_from_message(payload)
    try:
        def get(k):
            return ec.codes_get(handle,k)
        for key,expected in dict(shortName='tp',units='m',stepType='accum',startStep=0,endStep=step,stepUnits=1,
                                 dataDate=int(run.strftime('%Y%m%d')),dataTime=run.hour*100,gridType='regular_ll').items():
            check(get(key)==expected,'Campo incorrecto '+key)
        check(all(abs(get(axis+'DirectionIncrementInDegrees')-.1)<1e-6 for axis in 'ij'),'Malla IFS')
        result = {}
        for city,(lat,lon) in POINTS.items():
            p = ec.codes_grib_find_nearest(handle,lat,lon)[0]
            check(p.distance<9 and 0<=p.value<5 and p.value!=get('missingValue'),'Punto IFS incorrecto')
            result[city]=p.value*1000
        return result
    finally:
        ec.codes_release(handle)

def ifs(now,cuts):
    t = now-8*H
    run = t.replace(hour=t.hour//12*12,minute=0,second=0,microsecond=0)
    while now-run<=32*H:
        try:
            offsets = {c:(c-run)//H for c in cuts}
            steps = sorted({x+i for x in offsets.values() for i in (0,24,48,72)})
            check(0<steps[0] and steps[-1]<=144,'Plazo fuera de rango')
            fields = {steps[-1]:points(field(run,steps[-1]),run,steps[-1])}
            with ThreadPoolExecutor(4) as pool:
                jobs = {pool.submit(field,run,s):s for s in steps[:-1]}
                for job in as_completed(jobs):
                    s = jobs[job]
                    fields[s] = points(job.result(),run,s)
            out = {}
            for city in POINTS:
                for cut,start in offsets.items():
                    def amount(a,b):
                        delta = fields[start+b][city]-fields[start+a][city]
                        return dict(n=1,mm=round(max(0,delta),2)) if -.13<=delta<=3000 else None
                    out[city,cut] = {'run':stamp(run),'sum':[amount(0,n) for n in (24,48,72)],
                                     'day':[amount(n-24,n) for n in (24,48,72)]}
            return out
        except Exception as e:
            print('Ciclo IFS',stamp(run),str(e)[:130],flush=True)
            run-=12*H
    raise ValueError('Sin ciclo IFS reciente')

def full(model):
    return all(len(model.get(k,[]))==3 and all(model[k]) for k in ('sum','day'))

def produce(path):
    now = datetime.now(UTC)
    cuts = windows(now)
    old = json.loads(path.read_text())['rows'] if path.exists() else []
    results = {}
    with ThreadPoolExecutor(4) as pool:
        jobs = {pool.submit(ifs,now,cuts):'det'}
        jobs.update({pool.submit(ensembles,k,cuts):k for k in ENSEMBLE})
        for task in as_completed(jobs):
            k = jobs[task]
            try:
                results[k] = {p:v for p,v in task.result().items() if full(v)}
                print(k,len(results[k]),'series completas',flush=True)
            except Exception as e:
                print(k,type(e).__name__,str(e)[:140],flush=True)
    issued = datetime.now(UTC)
    rows = [r for r in old if parse(r['start'])>issued and parse(r['issued'])<=issued
            and issued-parse(r['issued'])<18*H and parse(r['issued'])<parse(r['start'])]
    fresh = []
    for cut in cuts:
        if cut<=issued:
            continue
        for city in POINTS:
            models = {k:d[city,cut] for k,d in results.items() if (city,cut) in d}
            if models:
                fresh.append(dict(city=city,issued=stamp(issued),start=stamp(cut),models=models))
    check(fresh,'Ninguna fuente vigente. Se conserva la publicación anterior.')
    # No mezclar ejecuciones ni cambiar la hora original de una previsión conservada.
    chosen = {}
    for row in rows+fresh:
        key = row['city'],row['start']
        if key not in chosen or len(row['models'])>=len(chosen[key]['models']):
            chosen[key]=row
    ordered = sorted(chosen.values(),key=lambda r:(r['start'],r['city']))
    for r in ordered[:5]:
        print('CORTE',r['city'],r['start'],{k:v['sum'][0]['mm'] for k,v in r['models'].items()})
    path.write_text(json.dumps(dict(version=1,rows=ordered),allow_nan=False,separators=(',',':'))+'\n')

if __name__=='__main__':
    produce(Path(sys.argv[1]))
