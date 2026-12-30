import datetime as dt, math
import json,urllib.request,urllib.parse
coords=list(dict.fromkeys((s['lat'],s['lon']) for s in [{'lat': -5.175, 'lon': -80.675}, {'lat': -5.125, 'lon': -80.175}, {'lat': -4.875, 'lon': -81.025}, {'lat': -4.275, 'lon': -80.175}, {'lat': -3.775, 'lon': -80.475}, {'lat': -3.775, 'lon': -80.475}, {'lat': -6.625, 'lon': -79.325}, {'lat': -6.425, 'lon': -79.625}, {'lat': -7.675, 'lon': -79.025}, {'lat': -7.275, 'lon': -79.175}, {'lat': -3.475, 'lon': -80.275}, {'lat': -6.825, 'lon': -79.325}, {'lat': -6.225, 'lon': -79.775}, {'lat': -8.025, 'lon': -78.875}, {'lat': -8.325, 'lon': -78.675}, {'lat': -8.675, 'lon': -78.275}]))
url='https://flood-api.open-meteo.com/v1/flood?'+urllib.parse.urlencode({'latitude':','.join(str(x[0]) for x in coords),'longitude':','.join(str(x[1]) for x in coords),'daily':'river_discharge_median,river_discharge_p25,river_discharge_p75','forecast_days':12,'past_days':2})
def validate(data,now):
 result={}
 for lat,lon in coords:
  cells=[x for x in data if abs(x['latitude']-lat)<.001 and abs(x['longitude']-lon)<.001 and x['utc_offset_seconds']==0]
  if len(cells)!=1:continue
  x=cells[0];d=x['daily'];keys=['river_discharge_'+k for k in ['median','p25','p75']]
  if any(x['daily_units'][k] not in ['m³/s','m3/s'] for k in keys):continue
  series=[]
  for i,t in enumerate(d['time']):
   if 1 <= (dt.date.fromisoformat(t)-now.date()).days <= 10:
    q=[d[k][i] for k in keys]
    if all(type(v) in (int,float) and math.isfinite(v) and v>=0 for v in q) and q[1]<=q[0]<=q[2]:series.append([t,*q])
  if len(set(v[0] for v in series))==len(series)==10:result[f'{lat},{lon}']={'pron':sorted(series),'consulta_modelo':(now-dt.timedelta(hours=5)).strftime('%Y-%m-%dT%H:%M')}
 if not result:raise ValueError('Sin series válidas')
 return result
if __name__=='__main__':
 with urllib.request.urlopen(url,timeout=45) as r:data=json.load(r)
 rows=validate(data,dt.datetime.now(dt.timezone.utc))
 print(len(rows),'celdas válidas')
 try:previous=json.load(open('pron_rios.json'))
 except FileNotFoundError:previous={}
 previous.update(rows)
 with open('pron_rios.json','w') as f:json.dump(previous,f,sort_keys=True)
