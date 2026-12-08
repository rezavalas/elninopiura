"""ERA5-Land (Copernicus) por punto, con NASA POWER de respaldo, para el Tablero El Niño Piura.

Puntos: las estaciones del SENAMHI y los aeropuertos de CORPAC del tablero (era5_estaciones.json) y la capital de
cada distrito de Tumbes, Piura, Lambayeque y La Libertad (distritos.json).

Fuentes, sin mezclarlas:
  * ERA5-Land, conjunto «reanalysis-era5-land-timeseries» del Copernicus Climate Data Store (CDS): series horarias
    en el punto de grilla más cercano (0,1°, unos 9 km). Llega con unos 5 a 7 días de atraso.
  * NASA POWER (API diaria, 0,5° x 0,625°): solo para los días que ERA5-Land todavía no tiene o que el CDS no
    entregó. Apenas ERA5-Land publica ese día, su fila reemplaza a la de NASA POWER.
Cada fila diaria lleva su fuente («ERA5-Land» o «NASA POWER») y todos sus valores salen de esa sola fuente.

Días en hora de Lima (UTC-5), con las mismas variables que la serie diaria del tablero:
  tx, tn, tm  temperatura máxima, mínima y media del aire a 2 m (°C)
  hx, hn, hm  humedad relativa máxima, mínima y media (%; de la temperatura y el punto de rocío, fórmula de Magnus)
  vx          viento máximo de la hora a 10 m (km/h)
  ll          lluvia del día (mm)
ERA5-Land necesita 20 horas o más del día; si no, el día queda vacío.

Uso (lo corre GitHub Actions, .github/workflows/era5_land.yml):
  python3 era5_land.py --previo prev --salida pub
Variables de entorno: CDSAPI_KEY (token personal del CDS), ERA5_DESDE (primer día, 2015-01-01 por defecto),
ERA5_MINUTOS (tiempo máximo de descarga del CDS en una corrida, 300 por defecto). Los pedidos al CDS van de a uno:
el CDS rechaza los que pasan su límite de pedidos en cola por usuario.
La primera vez descarga la historia completa de cada punto; si no le alcanza el tiempo, la siguiente corrida sigue
donde quedó. Después solo pide los últimos días.

Elaboración: Raúl Edwin Zavala Sánchez.
"""
import argparse
import csv
import datetime as dt
import io
import json
import math
import os
import re
import sys
import time
import unicodedata
import urllib.request
import zipfile

AQUI = os.path.dirname(os.path.abspath(__file__))
CDS_URL = 'https://cds.climate.copernicus.eu/api'
DATASET = 'reanalysis-era5-land-timeseries'
CATALOGO = 'https://cds.climate.copernicus.eu/api/catalogue/v1/collections/' + DATASET
VARIABLES = ['2m_temperature', '2m_dewpoint_temperature', 'total_precipitation',
             '10m_u_component_of_wind', '10m_v_component_of_wind']
POWER = ('https://power.larc.nasa.gov/api/temporal/daily/point?parameters=T2M_MAX,T2M_MIN,T2M,PRECTOTCORR,RH2M,WS10M_MAX'
         '&community=AG&longitude={lon}&latitude={lat}&start={a}&end={b}&format=JSON&time-standard=LST')
COLS = ['fecha', 'tx', 'tn', 'tm', 'hx', 'hn', 'hm', 'vx', 'll', 'fuente']
ERA5, NASA = 'ERA5-Land', 'NASA POWER'
LIMA = dt.timezone(dt.timedelta(hours=-5))
RECIENTE = 400        # días de las estaciones que van en estaciones.json (la app los lee de una vez)
REVISAR = 10          # días de ERA5-Land que se vuelven a pedir en cada corrida (el CDS a veces los corrige)


def log(*a):
    print(*a, flush=True)


def slug(t):
    t = unicodedata.normalize('NFKD', t).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', t).strip('-')


def puntos():
    with open(os.path.join(AQUI, 'era5_estaciones.json'), encoding='utf-8') as f:
        est = json.load(f)
    with open(os.path.join(AQUI, 'distritos.json'), encoding='utf-8') as f:
        dis = json.load(f)
    out = []
    for e in est:
        out.append(dict(e, id='est-' + slug(e['clave']), tipo='estacion'))
    for ub, nom, prov, dep, la, lo in dis:
        out.append({'id': str(ub), 'tipo': 'distrito', 'clave': nom, 'nombre': nom, 'ubigeo': str(ub), 'red': None,
                    'departamento': dep, 'provincia': prov, 'lat': la, 'lon': lo, 'alt': None, 'codigo': None})
    return out


# ---------------------------------------------------------------- archivos diarios

def leer_diario(ruta):
    filas = {}
    if not os.path.exists(ruta):
        return filas
    with open(ruta, encoding='utf-8') as f:
        for r in csv.DictReader(f):
            if r.get('fecha') and r.get('fuente') in (ERA5, NASA):
                filas[r['fecha']] = {k: (r.get(k) if k in ('fecha', 'fuente') else num(r.get(k))) for k in COLS}
    return filas


def escribir_diario(ruta, filas):
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    with open(ruta, 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f)
        w.writerow(COLS)
        for fe in sorted(filas):
            r = filas[fe]
            w.writerow([r['fecha']] + [fmt(r.get(k)) for k in COLS[1:-1]] + [r['fuente']])


def num(x):
    try:
        v = float(x)
        return v if math.isfinite(v) else None
    except (TypeError, ValueError):
        return None


def fmt(v):
    return '' if v is None else ('%.1f' % v)


# ---------------------------------------------------------------- ERA5-Land (CDS)

def ultimo_dia_cds():
    """Último día que ofrece el formulario del CDS (maxEnd); si no se puede leer, hoy menos 7 días."""
    try:
        with urllib.request.urlopen(CATALOGO, timeout=60) as r:
            col = json.load(r)
        form = next(l['href'] for l in col.get('links', []) if '/form' in l.get('href', ''))
        with urllib.request.urlopen(form, timeout=60) as r:
            for w in json.load(r):
                if w.get('name') == 'date':
                    return dt.date.fromisoformat(w['details']['maxEnd'])
    except Exception as e:
        log('No pude leer el último día del CDS:', e)
    return dt.datetime.now(LIMA).date() - dt.timedelta(days=7)


def cliente_cds():
    key = os.environ.get('CDSAPI_KEY', '').strip()
    if not key:
        log('Falta el secreto CDSAPI_KEY: esta corrida no descarga ERA5-Land (queda NASA POWER de respaldo).')
        return None
    try:
        import cdsapi
    except ImportError:
        log('Falta la librería cdsapi (pip install cdsapi).')
        return None
    # El CDS nuevo usa solo el token personal (formato 8-4-4-4-12). Si el secreto trae más texto (por ejemplo, el
    # contenido completo de .cdsapirc «url: ... key: ...» o el formato antiguo «UID:clave»), se toma solo el token.
    m = re.search(r'[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}', key)
    if m:
        key = m.group(0)
    else:
        key = re.split(r'key\s*:', key)[-1].strip().split(':')[-1].strip()
    try:
        return cdsapi.Client(url=CDS_URL, key=key, quiet=True, progress=False, retry_max=3, sleep_max=60)
    except Exception as e:
        log('El secreto CDSAPI_KEY no tiene el formato del token del CDS (%s). Cópialo de nuevo desde '
            'https://cds.climate.copernicus.eu/profile («API Token»): es un código como 1a2b3c4d-....' % type(e).__name__)
        sys.exit(1)


def pedir_era5(cliente, p, desde, hasta, carpeta):
    """Descarga las horas de un punto (de desde-1 a hasta+1 en UTC, para cubrir los días de Lima)."""
    a = (desde - dt.timedelta(days=1)).isoformat()
    b = hasta.isoformat()
    req = {'variable': VARIABLES, 'location': {'longitude': round(p['lon'], 4), 'latitude': round(p['lat'], 4)},
           'date': ['%s/%s' % (a, b)], 'data_format': 'csv'}
    destino = os.path.join(carpeta, p['id'] + '.descarga')
    cliente.retrieve(DATASET, req, destino)
    with open(destino, 'rb') as f:
        crudo = f.read()
    os.remove(destino)
    return leer_horas(crudo)


NOMBRES = {  # columna del CSV -> variable
    't2m': 't2m', '2m_temperature': 't2m', '2t': 't2m',
    'd2m': 'd2m', '2m_dewpoint_temperature': 'd2m', '2d': 'd2m',
    'tp': 'tp', 'total_precipitation': 'tp',
    'u10': 'u10', '10m_u_component_of_wind': 'u10', '10u': 'u10',
    'v10': 'v10', '10m_v_component_of_wind': 'v10', '10v': 'v10',
}


def leer_horas(crudo):
    """CSV (o ZIP con uno o varios CSV) del CDS -> {datetime UTC: {var: valor}} y la coordenada de la grilla."""
    textos = []
    if crudo[:2] == b'PK':
        with zipfile.ZipFile(io.BytesIO(crudo)) as z:
            for n in z.namelist():
                if n.lower().endswith('.csv'):
                    textos.append(z.read(n).decode('utf-8', 'replace'))
    else:
        textos.append(crudo.decode('utf-8', 'replace'))
    horas, grilla = {}, None
    for t in textos:
        lineas = [l for l in t.splitlines() if l.strip() and not l.startswith('#')]
        if not lineas:
            continue
        for r in csv.DictReader(lineas):
            r = {(k or '').strip().lower(): v for k, v in r.items()}
            kt = next((k for k in ('valid_time', 'time', 'date', 'datetime') if r.get(k)), None)
            if not kt:
                continue
            try:
                t0 = dt.datetime.fromisoformat(r[kt].strip().replace('Z', '').replace(' ', 'T')[:19])
            except ValueError:
                continue
            h = horas.setdefault(t0, {})
            for k, v in r.items():
                if k in NOMBRES and num(v) is not None:
                    h[NOMBRES[k]] = num(v)
            if grilla is None and num(r.get('latitude')) is not None and num(r.get('longitude')) is not None:
                grilla = (num(r['latitude']), num(r['longitude']))
    return horas, grilla


def lluvia_horaria(horas):
    """ERA5-Land acumula la lluvia desde las 00 UTC (la de las 00 es el total del día anterior). Si la serie viene
    acumulada, la pasa a lluvia de cada hora; si ya viene por hora, la deja igual. Devuelve mm por hora."""
    ts = sorted(t for t in horas if horas[t].get('tp') is not None)
    if not ts:
        return {}
    v = {t: horas[t]['tp'] for t in ts}
    baja = sube = 0
    for t in ts:
        p = t - dt.timedelta(hours=1)
        if p in v and t.hour != 1:
            if v[t] < v[p] - 1e-7:
                baja += 1
            elif v[t] > v[p] + 1e-7:
                sube += 1
    acumulada = sube > 0 and baja <= 0.02 * (baja + sube)
    out = {}
    for t in ts:
        if not acumulada or t.hour == 1:
            x = v[t]
        else:
            p = t - dt.timedelta(hours=1)
            if p not in v:
                continue
            x = v[t] - v[p]
        out[t] = max(0.0, x) * 1000.0
    return out


def km(la1, lo1, la2, lo2):
    r = math.pi / 180
    a = math.sin((la2 - la1) * r / 2) ** 2 + math.cos(la1 * r) * math.cos(la2 * r) * math.sin((lo2 - lo1) * r / 2) ** 2
    return 12742 * math.asin(math.sqrt(a))


def humedad(t, td):
    a, b = 17.625, 243.04
    return max(0.0, min(100.0, 100.0 * math.exp(a * td / (b + td) - a * t / (b + t))))


def diario_era5(horas):
    """Horas UTC -> días de Lima con 20 horas o más."""
    ll = lluvia_horaria(horas)
    dias = {}
    for t, h in horas.items():
        lim = t - dt.timedelta(hours=5)
        d = dias.setdefault(lim.date().isoformat(), {'t': [], 'hr': [], 'v': [], 'll': []})
        if h.get('t2m') is not None:
            T = h['t2m'] - 273.15
            d['t'].append(T)
            if h.get('d2m') is not None:
                d['hr'].append(humedad(T, h['d2m'] - 273.15))
        if h.get('u10') is not None and h.get('v10') is not None:
            d['v'].append(math.hypot(h['u10'], h['v10']) * 3.6)
        if t in ll:
            d['ll'].append(ll[t])
    out = {}
    for f, d in dias.items():
        if len(d['t']) < 20:
            continue
        r = {'fecha': f, 'fuente': ERA5, 'tx': max(d['t']), 'tn': min(d['t']), 'tm': sum(d['t']) / len(d['t'])}
        ok_h = len(d['hr']) >= 20
        r.update(hx=max(d['hr']) if ok_h else None, hn=min(d['hr']) if ok_h else None,
                 hm=sum(d['hr']) / len(d['hr']) if ok_h else None)
        r['vx'] = max(d['v']) if len(d['v']) >= 20 else None
        r['ll'] = sum(d['ll']) if len(d['ll']) >= 20 else None
        out[f] = r
    return out


# ---------------------------------------------------------------- NASA POWER

def pedir_power(p, desde, hasta):
    url = POWER.format(lon=round(p['lon'], 4), lat=round(p['lat'], 4), a=desde.strftime('%Y%m%d'), b=hasta.strftime('%Y%m%d'))
    for intento in range(3):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'tablero-el-nino-piura/1.0'})
            with urllib.request.urlopen(req, timeout=90) as r:
                d = json.load(r)
            break
        except Exception as e:
            if intento == 2:
                log('  NASA POWER no respondió para', p['id'], e)
                return {}
            time.sleep(5 * (intento + 1))
    par = d.get('properties', {}).get('parameter', {})
    malo = d.get('header', {}).get('fill_value', -999.0)
    val = lambda k, f: (lambda x: None if x is None or x == malo or x <= -990 else x)(par.get(k, {}).get(f))
    out = {}
    for f in par.get('T2M_MAX', {}):
        fecha = '%s-%s-%s' % (f[:4], f[4:6], f[6:])
        r = {'fecha': fecha, 'fuente': NASA, 'tx': val('T2M_MAX', f), 'tn': val('T2M_MIN', f), 'tm': val('T2M', f),
             'hx': None, 'hn': None, 'hm': val('RH2M', f),
             'vx': (lambda x: None if x is None else x * 3.6)(val('WS10M_MAX', f)), 'll': val('PRECTOTCORR', f)}
        if r['tx'] is not None or r['ll'] is not None:
            out[fecha] = r
    return out


# ---------------------------------------------------------------- corrida

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--previo', default='prev', help='carpeta con lo publicado antes (rama era5)')
    ap.add_argument('--salida', default='pub')
    ap.add_argument('--solo', default='', help='ids separados por coma (pruebas)')
    a = ap.parse_args()

    desde = dt.date.fromisoformat(os.environ.get('ERA5_DESDE') or '2015-01-01')
    minutos = float(os.environ.get('ERA5_MINUTOS') or 300)
    ayer = dt.datetime.now(LIMA).date() - dt.timedelta(days=1)
    P = puntos()
    if a.solo:
        P = [p for p in P if p['id'] in a.solo.split(',')]
    prev_meta = {}
    try:
        with open(os.path.join(a.previo, 'puntos.json'), encoding='utf-8') as f:
            prev_meta = {p['id']: p for p in json.load(f).get('puntos', [])}
    except Exception:
        pass

    datos = {p['id']: leer_diario(os.path.join(a.previo, 'diario', p['id'] + '.csv')) for p in P}
    grilla = {i: (m.get('era5_lat'), m.get('era5_lon')) for i, m in prev_meta.items() if m.get('era5_lat') is not None}
    movido = {i: bool(m.get('era5_movido')) for i, m in prev_meta.items()}
    cliente = cliente_cds()
    fin_cds = ultimo_dia_cds() if cliente else None
    errores = []

    if cliente:
        fin = min(fin_cds, ayer)
        log('ERA5-Land disponible hasta', fin_cds, '· desde', desde)
        tareas = []
        for p in P:
            e5 = sorted(f for f, r in datos[p['id']].items() if r['fuente'] == ERA5)
            if not e5 or e5[0] > desde.isoformat():
                ini = desde          # historia completa (primera vez o se cambió ERA5_DESDE)
            else:
                ini = max(desde, dt.date.fromisoformat(e5[-1]) - dt.timedelta(days=REVISAR))
            if ini <= fin:
                tareas.append((0 if ini == desde else 1, p, ini))
        # primero los que no tienen historia; dentro de cada grupo, las estaciones antes que los distritos
        tareas.sort(key=lambda x: (x[0], x[1]['tipo'] != 'estacion'))
        t0 = time.time()
        log('Pedidos al CDS:', len(tareas))
        tmp = os.path.join(a.salida, '.tmp')
        os.makedirs(tmp, exist_ok=True)

        def pedir(p, x, y):
            # El CDS limita los pedidos en cola de cada usuario: van de a uno y, si los rechaza por la cola,
            # se espera y se vuelve a intentar.
            for intento in range(12):
                try:
                    return pedir_era5(cliente, p, x, y, tmp)
                except Exception as e:
                    m = str(e)
                    if re.search(r'queued requests|rejected|too many|429|temporarily|timed? ?out|503|502', m, re.I) and intento < 11:
                        time.sleep(min(300, 30 * (intento + 1)))
                        continue
                    raise

        def uno(p, ini):
            # ERA5-Land solo tiene tierra: si el punto de grilla más cercano cae en el mar (estaciones y capitales de
            # la orilla), no trae datos. Entonces se usa el punto de tierra más cercano (hasta 0,3° alrededor) y se
            # anota en puntos.json (era5_movido, era5_km).
            q = dict(p, lat=grilla[p['id']][0], lon=grilla[p['id']][1]) if movido.get(p['id']) and p['id'] in grilla else p
            dias, g = uno_en(q, ini)
            if dias or movido.get(p['id']):
                return dias, g, bool(movido.get(p['id']))
            la0, lo0 = round(p['lat'] * 10) / 10, round(p['lon'] * 10) / 10
            cand = [(round(la0 + i / 10, 1), round(lo0 + j / 10, 1)) for i in range(-3, 4) for j in range(-3, 4) if i or j]
            cand.sort(key=lambda c: km(p['lat'], p['lon'], c[0], c[1]))
            for la, lo in cand[:24]:
                q = dict(p, lat=la, lon=lo)
                horas, _ = pedir(q, fin - dt.timedelta(days=3), fin)
                if diario_era5(horas):
                    dias, g = uno_en(q, ini)
                    if dias:
                        log('    %s: el punto de grilla cae en el mar; se usa el de tierra más cercano (%.1f, %.1f)' % (p['id'], la, lo))
                        return dias, (g or (la, lo)), True
            return {}, g, False

        def uno_en(p, ini):
            # toda la historia en un pedido; si el CDS dice que es muy grande, por partes de 4 años
            try:
                horas, g = pedir(p, ini, fin)
                return {f: r for f, r in diario_era5(horas).items() if ini.isoformat() <= f <= fin.isoformat()}, g
            except Exception as e:
                if not re.search(r'cost|too large|limit|size|exceed', str(e), re.I) or (fin - ini).days < 1500:
                    raise
            dias, gr, x = {}, None, ini
            while x <= fin:
                y = min(fin, dt.date(x.year + 3, 12, 31))
                horas, g = pedir(p, x, y)
                dias.update({f: r for f, r in diario_era5(horas).items() if x.isoformat() <= f <= y.isoformat()})
                gr = gr or g
                x = y + dt.timedelta(days=1)
            return dias, gr

        seguidos = 0
        for k, (_, p, ini) in enumerate(tareas, 1):
            if time.time() - t0 >= minutos * 60:
                break
            try:
                dias, g, mv = uno(p, ini)
                datos[p['id']].update(dias)      # ERA5-Land reemplaza a NASA POWER en esos días
                if g:
                    grilla[p['id']] = g
                movido[p['id']] = mv
                seguidos = 0
                log('  [%d/%d] ERA5-Land %s %s: %d días (%d min)' % (k, len(tareas), p['id'], p['nombre'], len(dias), (time.time() - t0) // 60))
            except Exception as e:
                errores.append('%s: %s' % (p['id'], str(e)[:200]))
                seguidos += 1
                log('  [%d/%d] ERA5-Land falló %s: %s' % (k, len(tareas), p['id'], str(e)[:300]))
                if seguidos >= 8:
                    log('El CDS rechazó 8 pedidos seguidos: se deja para la próxima corrida.')
                    break
        if time.time() - t0 >= minutos * 60:
            log('Se acabó el tiempo de esta corrida; la siguiente sigue con los puntos que faltan.')

    # NASA POWER: los días posteriores al último de ERA5-Land (hasta ayer), y toda la historia de un punto que
    # todavía no tiene ERA5-Land (sin el secreto o si el CDS falló).
    log('NASA POWER de respaldo')
    for p in P:
        d = datos[p['id']]
        e5 = sorted(f for f, r in d.items() if r['fuente'] == ERA5)
        ini = dt.date.fromisoformat(e5[-1]) + dt.timedelta(days=1) if e5 else desde
        if not e5 and cliente:
            # su historia de ERA5-Land llega en una próxima corrida: mientras, NASA POWER solo cubre los últimos 60 días
            ini = max(desde, ayer - dt.timedelta(days=60))
        nasa = sorted(f for f, r in d.items() if r['fuente'] == NASA and f >= ini.isoformat())
        if nasa and not e5:
            ini = max(ini, dt.date.fromisoformat(nasa[-1]) - dt.timedelta(days=REVISAR))
        if ini > ayer:
            continue
        x = ini
        while x <= ayer:              # POWER acepta pedidos largos; se parte por años para no pasar su límite
            y = min(ayer, dt.date(x.year, 12, 31))
            for f, r in pedir_power(p, x, y).items():
                if d.get(f, {}).get('fuente') != ERA5:
                    d[f] = r
            x = y + dt.timedelta(days=1)
        time.sleep(0.3)

    # publicar
    os.makedirs(os.path.join(a.salida, 'diario'), exist_ok=True)
    meta, recientes = [], {}
    corte = (ayer - dt.timedelta(days=RECIENTE)).isoformat()
    for p in P:
        d = datos[p['id']]
        escribir_diario(os.path.join(a.salida, 'diario', p['id'] + '.csv'), d)
        e5 = sorted(f for f, r in d.items() if r['fuente'] == ERA5)
        na = sorted(f for f, r in d.items() if r['fuente'] == NASA)
        g = grilla.get(p['id'], (None, None))
        g = (round(g[0], 2), round(g[1], 2)) if g[0] is not None else g
        meta.append(dict(p, era5_lat=g[0], era5_lon=g[1], era5_movido=bool(movido.get(p['id'])),
                         era5_km=round(km(p['lat'], p['lon'], g[0], g[1]), 1) if g[0] is not None else None, era5_desde=e5[0] if e5 else None, era5_hasta=e5[-1] if e5 else None,
                         era5_dias=len(e5), nasa_dias=len(na), nasa_hasta=na[-1] if na else None))
        if p['tipo'] == 'estacion':
            recientes[p['id']] = [[d[f][k] for k in COLS] for f in sorted(d) if f >= corte]
    ahora = dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%MZ')
    with open(os.path.join(a.salida, 'puntos.json'), 'w', encoding='utf-8') as f:
        json.dump({'actualizado': ahora, 'era5_disponible_hasta': fin_cds.isoformat() if fin_cds else None,
                   'desde': desde.isoformat(), 'columnas': COLS, 'puntos': meta, 'errores': errores[:50]},
                  f, ensure_ascii=False, separators=(',', ':'))
    with open(os.path.join(a.salida, 'estaciones.json'), 'w', encoding='utf-8') as f:
        json.dump({'actualizado': ahora, 'columnas': COLS, 'series': recientes}, f, ensure_ascii=False, separators=(',', ':'))
    with open(os.path.join(a.salida, 'LEEME.md'), 'w', encoding='utf-8') as f:
        f.write(LEEME.format(ahora=ahora))
    tmp = os.path.join(a.salida, '.tmp')
    if os.path.isdir(tmp):
        for n in os.listdir(tmp):
            os.remove(os.path.join(tmp, n))
        os.rmdir(tmp)
    n5 = sum(1 for m in meta if m['era5_dias'])
    log('Listo: %d puntos, %d con ERA5-Land, %d errores del CDS.' % (len(meta), n5, len(errores)))
    if cliente and n5 == 0 and errores:
        sys.exit(1)       # el CDS no entregó nada: que la corrida salga en rojo para verlo en GitHub


LEEME = """# ERA5-Land y NASA POWER por punto · Tablero El Niño Piura

Actualizado: {ahora}. Lo arma `era5_land.py` (rama main) con GitHub Actions.

- `puntos.json`: estaciones del SENAMHI y de CORPAC y capitales de distrito de Tumbes, Piura, Lambayeque y La Libertad,
  con el punto de grilla de ERA5-Land usado y el periodo de cada fuente.
- `diario/<id>.csv`: un día por fila, en hora de Lima. `fuente` dice de dónde sale TODA la fila: `ERA5-Land` o
  `NASA POWER` (solo para los días que ERA5-Land todavía no publica). tx, tn, tm en °C; hx, hn, hm en %;
  vx en km/h (viento a 10 m); ll en mm. Vacío = sin dato (no es cero).
- `estaciones.json`: los últimos 400 días de las estaciones, para la app.

Fuentes: Copernicus Climate Change Service (C3S), «ERA5-Land hourly time-series data from 1950 to present»
(https://cds.climate.copernicus.eu/datasets/reanalysis-era5-land-timeseries). Contiene información modificada del
Copernicus Climate Change Service. NASA POWER
(NASA Langley Research Center, Prediction Of Worldwide Energy Resources), https://power.larc.nasa.gov.
"""

if __name__ == '__main__':
    main()
