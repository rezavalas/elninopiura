import datetime as dt, urllib.request, urllib.parse, re, json, math, pathlib
now=dt.datetime.now(dt.timezone(dt.timedelta(hours=-5)))
file=pathlib.Path('rios_piura.json')
out=json.loads(file.read_text()) if file.exists() else {}
url='https://www.senamhi.gob.pe/mapas/mapa-monitoreohidro/include/mnt-grafica-new.php'
for code,river in [('210503','Piura'),('47E0415A','Piura'),('47E0B1DE','Chira'),('47E9177A','Chira')]:
 try:
  body=urllib.parse.urlencode(dict(id=code,fecha_hora=now.strftime('%Y-%m-%d %H:00:00'),btnTipo='H',rbtVariable='CAUDAL',variable_opcion='CAUDAL')).encode()
  req=urllib.request.Request(url,data=body,headers={'User-Agent':'Tablero-El-Nino-Piura/1.0'})
  with urllib.request.urlopen(req,timeout=20) as res: html=res.read(3000000).decode(errors='replace')
  data=json.JSONDecoder().raw_decode(re.split(r'\bvar data\s*=\s*',html,1)[1])[0]
  if str(data['codEstacion'])!=code or data['nomRio'].strip().lower().removeprefix('río ')!=river.lower() or data['variable']!='CAUDAL' or data['unidad'].replace('³','3').lower().strip()!='m3/s': raise ValueError((data['nomRio'],data['unidad']))
  rows=dict(out.get(code,[]))
  for t,q in data['dato']:
   if not isinstance(q,(float,int)) or not math.isfinite(q) or q<0:continue
   local=dt.datetime.fromtimestamp(t/1000,dt.timezone.utc).replace(tzinfo=now.tzinfo)
   if now-dt.timedelta(days=4)<=local<=now:rows[local.strftime('%Y-%m-%dT%H:%M')]=round(q,2)
  if rows:out[code]=sorted(rows.items())[-100:];print(code,out[code][-1])
 except Exception as e: print(code,str(e)[:100])
if not out:raise SystemExit(1)
file.write_text(json.dumps(out,separators=(',',':')))
