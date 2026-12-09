"""Lluvia diaria GPM IMERG (NASA) para el Tablero El Niño Piura, desde junio de 2000.

Recorta por OPeNDAP (servidor Hyrax de GES DISC) la caja de Tumbes, Piura, Lambayeque y La Libertad
(lat -9,45 a -3,05; lon -81,55 a -76,45; celdas de 0,1°) de los archivos diarios:
  * IMERG Final (GPM_3IMERGDF, V08 cuando exista y si no V07): la versión de investigación, con pluviómetros;
    llega con unos 3,5 meses de atraso (la V07 llega hasta septiembre de 2025).
  * IMERG Late (GPM_3IMERGDL, V07): para los días que Final todavía no tiene; unas 14 horas de atraso.
Cada día guarda su producto, y cuando sale el Final de un día que estaba en Late, lo reemplaza. Los días de IMERG
son días UTC (de las 19:00 a las 19:00 de Lima).

Publica en la rama «imerg» (lo arma .github/workflows/imerg.yml):
  crudo/AAAA.npz     grillas diarias de cada año (décimas de mm, 65535 = sin dato) y el producto de cada día.
                     Es lo que permite reanudar: cada corrida sigue con los días que faltan.
  distritos/AAAA.csv lluvia diaria en la celda de la capital de cada distrito (una columna por ubigeo) y su fuente.
  estaciones.json    lluvia diaria en la celda de cada estación del SENAMHI y de CORPAC (era5_estaciones.json).
  mensual/AAAA.json  lluvia de cada mes en la grilla (mm) y los días con dato.
  normal.json        normal mensual 2001-2020 (solo IMERG Final) en la grilla y por distrito.
  meta.json          grilla, productos, avance y errores.

Uso: python3 imerg.py --previo prev --salida pub
Entorno: EARTHDATA_USER, EARTHDATA_PASSWORD (cuenta de NASA Earthdata con la aplicación «NASA GESDISC DATA ARCHIVE»
autorizada), IMERG_DESDE (2000-06-01), IMERG_MINUTOS (290), IMERG_HILOS (4).

Elaboración: Raúl Edwin Zavala Sánchez.
"""
import argparse
import concurrent.futures as cf
import datetime as dt
import json
import os
import re
import shutil
import sys
import threading
import time
from urllib.parse import urlparse

import numpy as np
import requests

AQUI = os.path.dirname(os.path.abspath(__file__))
HYRAX = 'https://gpm1.gesdisc.eosdis.nasa.gov/opendap/GPM_L3/'
URS = 'urs.earthdata.nasa.gov'
# producto, nombre corto; en orden de preferencia
PRODUCTOS = [('GPM_3IMERGDF.08', 'IMERG Final V08'), ('GPM_3IMERGDF.07', 'IMERG Final V07'), ('GPM_3IMERGDL.07', 'IMERG Late V07')]
FUENTES = [''] + [p[1] for p in PRODUCTOS]          # código del producto de cada día (0 = sin dato)
# celdas de 0,1°: centros de lat -9,45 a -3,05 y de lon -81,55 a -76,45
J0, J1 = 805, 869          # índice de lat: round((lat + 89,95) * 10)
I0, I1 = 984, 1035         # índice de lon: round((lon + 179,95) * 10)
NY, NX = J1 - J0 + 1, I1 - I0 + 1
LATS = [round(-89.95 + j / 10, 2) for j in range(J0, J1 + 1)]
LONS = [round(-179.95 + i / 10, 2) for i in range(I0, I1 + 1)]
SIN = 65535
NORMAL = (2001, 2020)
LIMA = dt.timezone(dt.timedelta(hours=-5))


def log(*a):
    print(*a, flush=True)


class Sesion(requests.Session):
    """Sesión de Earthdata: manda usuario y clave solo a urs.earthdata.nasa.gov, aunque GES DISC redirija."""
    def __init__(self, u, p):
        super().__init__()
        self.auth = (u, p)
        self.headers['User-Agent'] = 'tablero-el-nino-piura/1.0 (imerg.py)'

    def rebuild_auth(self, prepared, response):
        h = prepared.headers
        if 'Authorization' in h:
            a, b = urlparse(response.request.url).hostname, urlparse(prepared.url).hostname
            if a != b and URS not in (a, b):
                del h['Authorization']


def celda(lat, lon):
    j = int(round((lat + 89.95) * 10)) - J0
    i = int(round((lon + 179.95) * 10)) - I0
    return (j, i) if 0 <= j < NY and 0 <= i < NX else None


# ---------------------------------------------------------------- listados (públicos, sin clave)

def listado(s, prod, y, m, cache):
    k = '%s/%04d/%02d' % (prod, y, m)
    hoy = dt.datetime.now(LIMA).date()
    viejo = (hoy - dt.date(y, m, 1)).days > 150           # los meses viejos no cambian: se guardan
    if k in cache and ((viejo and cache[k]['f']) or cache[k].get('t', 0) > time.time() - (7 * 86400 if viejo else 6 * 3600)):
        return cache[k]['f']
    try:
        time.sleep(0.4)     # sin apuro: GES DISC corta a quien pide muy seguido
        r = s.get(HYRAX + '%s/%04d/%02d/contents.html' % (prod, y, m), timeout=(20, 60))
        f = {}
        if r.status_code == 200:
            for n in set(re.findall(r'(3B-DAY[^"&<> ]*?\.(\d{8})-S000000-E235959\.(V\d+[A-Z]?)\.nc4)', r.text)):
                f[n[1]] = n[0]
        elif r.status_code != 404:
            raise RuntimeError('listado %s: HTTP %s' % (k, r.status_code))
        cache[k] = {'f': f, 't': time.time()}
        return f
    except requests.RequestException as e:
        raise RuntimeError('listado %s: %s' % (k, e))


# ---------------------------------------------------------------- un día

def url_dia(prod, y, m, nombre):
    return HYRAX + '%s/%04d/%02d/%s.ascii?precipitation.precipitation[0:1:0][%d:1:%d][%d:1:%d]' % (prod, y, m, nombre, I0, I1, J0, J1)


def causa(e):
    """Mensaje con la causa de fondo (requests la esconde dentro de «Max retries exceeded»)."""
    t, x, vistos = [], e, 0
    while x is not None and vistos < 6:
        t.append('%s: %s' % (type(x).__name__, str(x)[:300]))
        x = getattr(x, 'reason', None) or x.__cause__ or x.__context__
        vistos += 1
    return ' <- '.join(t)


def probar(s, prod, y, m, nombre):
    """Un pedido de prueba, salto por salto, para ver dónde se corta (GES DISC -> Earthdata -> GES DISC)."""
    url, hops = url_dia(prod, y, m, nombre), 0
    while hops < 12:
        t = time.time()
        try:
            r = s.get(url, timeout=(20, 180), allow_redirects=False)
        except Exception as e:
            log('  prueba: falló al pedir %s (%.0f s): %s' % (urlparse(url).hostname + urlparse(url).path[:60], time.time() - t, causa(e)))
            raise
        log('  prueba: %s %s -> HTTP %s (%.1f s)' % (urlparse(url).hostname, urlparse(url).path[:70], r.status_code, time.time() - t))
        if r.status_code in (301, 302, 303, 307, 308) and r.headers.get('Location'):
            nueva = requests.compat.urljoin(url, r.headers['Location'])
            url = nueva
            hops += 1
            continue
        if r.status_code == 401:
            raise PermissionError('Earthdata rechazó el usuario o la clave (401), o falta autorizar la aplicación '
                                  '«NASA GESDISC DATA ARCHIVE» en tu perfil de Earthdata.')
        r.raise_for_status()
        g = leer_ascii(r.text)
        log('  prueba: bien, %d celdas con dato' % int((g != SIN).sum()))
        return g
    raise RuntimeError('demasiadas redirecciones')


def bajar_dia(s, prod, y, m, nombre):
    url = url_dia(prod, y, m, nombre)
    for intento in range(4):
        try:
            r = s.get(url, timeout=(20, 180))
            if r.status_code == 401:
                raise PermissionError('Earthdata rechazó el usuario o la clave (401), o falta autorizar la aplicación '
                                      '«NASA GESDISC DATA ARCHIVE» en tu perfil de Earthdata.')
            if r.status_code in (429, 500, 502, 503, 504):
                raise requests.RequestException('HTTP %s' % r.status_code)
            r.raise_for_status()
            if 'urs.earthdata' in r.url or r.text.lstrip().startswith('<'):
                raise PermissionError('GES DISC devolvió la página de ingreso de Earthdata: revisa EARTHDATA_USER y '
                                      'EARTHDATA_PASSWORD y que la aplicación «NASA GESDISC DATA ARCHIVE» esté autorizada.')
            return leer_ascii(r.text)
        except PermissionError:
            raise
        except Exception as e:
            if intento == 3:
                raise RuntimeError('%s: %s' % (nombre, causa(e)))
            time.sleep((15, 45, 90)[intento])


def leer_ascii(t):
    """Respuesta DAP2 .ascii -> matriz [lat, lon] en décimas de mm (uint16, SIN = sin dato)."""
    g = np.full((NY, NX), SIN, dtype=np.uint16)
    filas = 0
    for linea in t.splitlines():
        m = re.match(r'^\s*[\w.]*precipitation\[(\d+)\]\[(\d+)\]\s*,\s*(.*)$', linea)
        if not m:
            continue
        i = int(m.group(2))
        if i >= NX:          # el índice viene relativo al recorte (0..NX-1)
            i -= I0
        if not 0 <= i < NX:
            continue
        vals = [x.strip() for x in m.group(3).split(',')]
        if len(vals) != NY:
            raise ValueError('fila con %d valores (esperaba %d)' % (len(vals), NY))
        for j, v in enumerate(vals):
            try:
                x = float(v)
            except ValueError:
                continue
            if x >= 0 and x < 6000:
                g[j, i] = int(round(x * 10))
        filas += 1
    if filas != NX:
        raise ValueError('respuesta con %d filas de longitud (esperaba %d)' % (filas, NX))
    return g


# ---------------------------------------------------------------- crudo por año

class Anio:
    def __init__(self, y, carpeta=None):
        self.y = y
        n = (dt.date(y, 12, 31) - dt.date(y, 1, 1)).days + 1
        self.v = np.full((n, NY, NX), SIN, dtype=np.uint16)
        self.f = np.zeros(n, dtype=np.uint8)
        if carpeta:
            p = os.path.join(carpeta, 'crudo', '%d.npz' % y)
            if os.path.exists(p):
                with np.load(p) as z:
                    if z['v'].shape == self.v.shape:
                        self.v, self.f = z['v'].copy(), z['f'].copy()

    def guardar(self, carpeta):
        os.makedirs(os.path.join(carpeta, 'crudo'), exist_ok=True)
        np.savez_compressed(os.path.join(carpeta, 'crudo', '%d.npz' % self.y), v=self.v, f=self.f)


def guardar_meta(sal, cache, errores, inicio):
    """Meta mínima (solo listados y errores) para no repetir los listados en la próxima corrida."""
    with open(os.path.join(sal, 'meta.json'), 'w', encoding='utf-8') as f:
        json.dump({'actualizado': dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%MZ'), 'desde': inicio.isoformat(),
                   'hasta': None, 'dias_con_dato': 0, 'errores': errores[-40:], 'listados': cache, 'parcial': True},
                  f, ensure_ascii=False, separators=(',', ':'))


def dias(a, b):
    while a <= b:
        yield a
        a += dt.timedelta(days=1)


# ---------------------------------------------------------------- productos derivados

def derivar(A, sal, puntos_d, puntos_e, errores, inicio, fin_ok):
    os.makedirs(os.path.join(sal, 'distritos'), exist_ok=True)
    os.makedirs(os.path.join(sal, 'mensual'), exist_ok=True)
    cel_d = [(p, celda(p[4], p[5])) for p in puntos_d]
    cel_e = {e['id']: (e, celda(e['lat'], e['lon'])) for e in puntos_e}
    est = {i: [] for i in cel_e}
    est_f = []
    norm_suma = np.zeros((12, NY, NX)), np.zeros((12, NY, NX))
    cuenta_f = {}
    for y in sorted(A):
        a = A[y]
        d0 = dt.date(y, 1, 1)
        # distritos: un archivo por año
        with open(os.path.join(sal, 'distritos', '%d.csv' % y), 'w', encoding='utf-8') as fp:
            fp.write('fecha,fuente,' + ','.join(str(p[0]) for p, _ in cel_d) + '\n')
            for k in range(len(a.f)):
                if not a.f[k]:
                    continue
                vals = [a.v[k, c[0], c[1]] if c else SIN for _, c in cel_d]
                fp.write('%s,%s,%s\n' % ((d0 + dt.timedelta(days=k)).isoformat(), FUENTES[a.f[k]],
                                          ','.join('' if x == SIN else '%.1f' % (x / 10) for x in vals)))
        # estaciones: serie continua desde el inicio
        for k in range(len(a.f)):
            d = d0 + dt.timedelta(days=k)
            if d < inicio or d > fin_ok:
                continue
            est_f.append(int(a.f[k]))
            for i, (_, c) in cel_e.items():
                x = a.v[k, c[0], c[1]] if (c and a.f[k]) else SIN
                est[i].append(None if x == SIN else int(x))
        # meses
        mes = {}
        for m in range(1, 13):
            k0 = (dt.date(y, m, 1) - d0).days
            k1 = ((dt.date(y + (m == 12), m % 12 + 1, 1)) - d0).days
            sel = a.f[k0:k1] > 0
            n_tot, n = k1 - k0, int(sel.sum())
            if not n:
                continue
            v = a.v[k0:k1][sel].astype(np.float64)
            ok = (v != SIN)
            suma = np.where(ok, v, 0).sum(axis=0) / 10
            nval = ok.sum(axis=0)
            g = np.where(nval >= 0.9 * n_tot, suma, np.nan)       # mes con 90 % de los días o más
            fu = sorted({FUENTES[x] for x in a.f[k0:k1] if x})
            mes['%04d-%02d' % (y, m)] = {'dias': n, 'dias_mes': n_tot, 'fuentes': fu,
                                          'mm': [[None if np.isnan(x) else int(round(x)) for x in fila] for fila in g]}
            if NORMAL[0] <= y <= NORMAL[1] and n == n_tot and all(x.startswith('IMERG Final') for x in fu):
                ns, nc = norm_suma
                ns[m - 1] += np.nan_to_num(g)
                nc[m - 1] += ~np.isnan(g)
                cuenta_f[m] = cuenta_f.get(m, 0) + 1
        with open(os.path.join(sal, 'mensual', '%d.json' % y), 'w', encoding='utf-8') as fp:
            json.dump(mes, fp, separators=(',', ':'))
    # normal 2001-2020
    ns, nc = norm_suma
    if all(cuenta_f.get(m, 0) >= 18 for m in range(1, 13)):
        nor = np.where(nc >= 18, ns / np.maximum(nc, 1), np.nan)
        dist = {str(p[0]): [None if np.isnan(nor[m, c[0], c[1]]) else round(float(nor[m, c[0], c[1]]), 1) for m in range(12)]
                for p, c in cel_d if c}
        with open(os.path.join(sal, 'normal.json'), 'w', encoding='utf-8') as fp:
            json.dump({'periodo': '%d-%d' % NORMAL, 'producto': 'IMERG Final', 'anios_por_mes': [cuenta_f.get(m, 0) for m in range(1, 13)],
                       'mm': [[[None if np.isnan(x) else round(float(x), 1) for x in fila] for fila in nor[m]] for m in range(12)],
                       'distritos': dist}, fp, separators=(',', ':'))
    else:
        log('Normal 2001-2020 todavía incompleta (años por mes: %s).' % [cuenta_f.get(m, 0) for m in range(1, 13)])
    with open(os.path.join(sal, 'estaciones.json'), 'w', encoding='utf-8') as fp:
        json.dump({'desde': inicio.isoformat(), 'unidad': 'décimas de mm', 'fuentes': FUENTES, 'fuente_dia': est_f,
                   'celdas': {i: ([LATS[c[0]], LONS[c[1]]] if c else None) for i, (_, c) in cel_e.items()},
                   'series': est}, fp, separators=(',', ':'))


# ---------------------------------------------------------------- corrida

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--previo', default='prev')
    ap.add_argument('--salida', default='pub')
    a = ap.parse_args()
    inicio = dt.date.fromisoformat(os.environ.get('IMERG_DESDE') or '2000-06-01')
    minutos = float(os.environ.get('IMERG_MINUTOS') or 290)
    hilos = min(2, int(os.environ.get('IMERG_HILOS') or 2))     # GES DISC corta a quien pide mucho a la vez
    u, p = os.environ.get('EARTHDATA_USER', '').strip(), os.environ.get('EARTHDATA_PASSWORD', '').strip()
    if not u or not p:
        log('Faltan los secretos EARTHDATA_USER y EARTHDATA_PASSWORD.')
        sys.exit(1)
    s = Sesion(u, p)
    with open(os.path.join(AQUI, 'distritos.json'), encoding='utf-8') as f:
        puntos_d = json.load(f)
    with open(os.path.join(AQUI, 'era5_estaciones.json'), encoding='utf-8') as f:
        puntos_e = [dict(e, id='est-' + re.sub(r'[^a-z0-9]+', '-', e['clave'].lower().translate(str.maketrans('áéíóúñ', 'aeioun'))).strip('-'))
                    for e in json.load(f)]

    meta = {}
    try:
        with open(os.path.join(a.previo, 'meta.json'), encoding='utf-8') as f:
            meta = json.load(f)
    except Exception:
        pass
    cache = meta.get('listados', {})
    hoy = dt.datetime.now(LIMA).date()
    fin = hoy - dt.timedelta(days=1)
    A = {y: Anio(y, a.previo) for y in range(inicio.year, fin.year + 1)}
    t0 = time.time()
    errores = []

    # 1) qué producto hay para cada día (listados de GES DISC, públicos)
    mejor = {}
    for y in range(inicio.year, fin.year + 1):
        for m in range(1, 13):
            if dt.date(y, m, 1) > fin or dt.date(y, m, 28) < inicio.replace(day=1):
                continue
            for k, (prod, _) in enumerate(PRODUCTOS, 1):
                try:
                    L = listado(s, prod, y, m, cache)
                except Exception as e:
                    errores.append(str(e))
                    continue
                for ymd, nombre in L.items():
                    d = dt.date(int(ymd[:4]), int(ymd[4:6]), int(ymd[6:]))
                    if inicio <= d <= fin and (d not in mejor or k < mejor[d][0]):
                        mejor[d] = (k, prod, nombre)
    log('Listados: %d días con algún producto, de %d.' % (len(mejor), (fin - inicio).days + 1))
    os.makedirs(a.salida, exist_ok=True)
    with open(os.path.join(a.salida, 'listados.json'), 'w', encoding='utf-8') as f:
        json.dump(cache, f, separators=(',', ':'))
    # un día de prueba antes de la descarga grande: si falla, se ve dónde y por qué
    d_prueba = max(mejor) if mejor else None
    if d_prueba:
        k, prod, nombre = mejor[d_prueba]
        try:
            probar(s, prod, d_prueba.year, d_prueba.month, nombre)
        except Exception as e:
            log('ERROR en el día de prueba %s: %s' % (d_prueba, causa(e)))
            errores.append('prueba %s: %s' % (d_prueba, causa(e)))
            # se conserva lo publicado antes (si había) y se agregan los listados, para no perder nada
            if os.path.isdir(a.previo):
                shutil.copytree(a.previo, a.salida, dirs_exist_ok=True)
            if not os.path.exists(os.path.join(a.salida, 'crudo')):
                guardar_meta(a.salida, cache, errores, inicio)
            else:
                try:
                    with open(os.path.join(a.salida, 'meta.json'), encoding='utf-8') as f:
                        mm = json.load(f)
                    mm['listados'], mm['errores'] = cache, (mm.get('errores') or [])[-30:] + errores[-10:]
                    with open(os.path.join(a.salida, 'meta.json'), 'w', encoding='utf-8') as f:
                        json.dump(mm, f, ensure_ascii=False, separators=(',', ':'))
                except Exception:
                    pass
            sys.exit(1)

    # 2) días que faltan o que tienen un producto mejor disponible (Final en vez de Late); primero los recientes
    pend = []
    for d, (k, prod, nombre) in mejor.items():
        an = A[d.year]
        x = int(an.f[(d - dt.date(d.year, 1, 1)).days])
        if x == 0 or x > k:
            pend.append(d)
    pend.sort(key=lambda d: (d < fin - dt.timedelta(days=45), -d.toordinal() if d >= fin - dt.timedelta(days=45) else d.toordinal()))
    log('Días por bajar: %d' % len(pend))

    candado = threading.Lock()
    hechos, sucios = [0], set()

    def uno(d):
        k, prod, nombre = mejor[d]
        g = bajar_dia(s, prod, d.year, d.month, nombre)
        with candado:
            an = A[d.year]
            i = (d - dt.date(d.year, 1, 1)).days
            an.v[i] = g
            an.f[i] = k
            sucios.add(d.year)
            hechos[0] += 1
            if hechos[0] % 250 == 0:
                log('  %d días bajados (%d min)' % (hechos[0], (time.time() - t0) // 60))
                for yy in list(sucios):      # se guarda cada tanto: si la corrida se corta, no se pierde
                    A[yy].guardar(a.salida)
                sucios.clear()

    seguidos = 0
    with cf.ThreadPoolExecutor(max_workers=hilos) as ex:
        it = iter(pend)
        enc = {}
        while True:
            while len(enc) < hilos and time.time() - t0 < minutos * 60:
                d = next(it, None)
                if d is None:
                    break
                enc[ex.submit(uno, d)] = d
            if not enc:
                break
            listos, _ = cf.wait(enc, return_when=cf.FIRST_COMPLETED)
            for fu in listos:
                d = enc.pop(fu)
                try:
                    fu.result()
                    seguidos = 0
                except PermissionError as e:
                    log('ERROR:', e)
                    errores.append(str(e))
                    for f2 in enc:
                        f2.cancel()
                    enc.clear()
                    it = iter([])
                    break
                except Exception as e:
                    seguidos += 1
                    errores.append('%s: %s' % (d, str(e)[:400]))
                    log('  falló %s: %s' % (d, str(e)[:600]))
                    if seguidos >= 8:
                        log('8 fallas seguidas: se deja para la próxima corrida.')
                        it = iter([])
    faltan = len(pend) - hechos[0]
    log('Bajados %d días en %d min; faltan %d.' % (hechos[0], (time.time() - t0) // 60, faltan))

    # 3) guardar y derivar
    for an in A.values():
        an.guardar(a.salida)
    con_dato = [d for d in dias(inicio, fin) if A[d.year].f[(d - dt.date(d.year, 1, 1)).days]]
    fin_ok = max(con_dato) if con_dato else inicio
    derivar(A, a.salida, puntos_d, puntos_e, errores, inicio, fin_ok)
    cuenta = {}
    for d in con_dato:
        n = FUENTES[A[d.year].f[(d - dt.date(d.year, 1, 1)).days]]
        cuenta[n] = cuenta.get(n, 0) + 1
    meta = {'actualizado': dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%MZ'), 'desde': inicio.isoformat(),
            'hasta': fin_ok.isoformat(), 'dias_con_dato': len(con_dato), 'dias_totales': (fin - inicio).days + 1,
            'faltan': faltan, 'por_producto': cuenta, 'fuentes': FUENTES, 'normal': '%d-%d' % NORMAL,
            'grilla': {'lat': LATS, 'lon': LONS, 'paso': 0.1, 'nota': 'centros de celda; dias UTC'},
            'errores': errores[-40:], 'listados': cache}
    with open(os.path.join(a.salida, 'meta.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, separators=(',', ':'))
    with open(os.path.join(a.salida, 'LEEME.md'), 'w', encoding='utf-8') as f:
        f.write(LEEME.format(**meta))
    log('Listo: %d de %d días con dato (%s). Faltan %d.' % (len(con_dato), meta['dias_totales'], cuenta, faltan))
    if any('Earthdata' in e for e in errores) and not hechos[0]:
        sys.exit(1)


LEEME = """# GPM IMERG diario · Tablero El Niño Piura

Actualizado: {actualizado}. Del {desde} al {hasta}: {dias_con_dato} de {dias_totales} días. Lo arma `imerg.py`.

- `crudo/AAAA.npz`: grillas diarias (0,1°) de la caja de Tumbes, Piura, Lambayeque y La Libertad, en décimas de mm.
- `distritos/AAAA.csv`: lluvia diaria (mm) en la celda de la capital de cada distrito; `fuente` = producto del día.
- `estaciones.json`: lluvia diaria en la celda de cada estación del SENAMHI y de CORPAC.
- `mensual/AAAA.json`: lluvia de cada mes en la grilla (mm; vacío si el mes tiene menos del 90 % de los días).
- `normal.json`: normal mensual 2001-2020 con IMERG Final.

Los días de IMERG son días UTC (de las 19:00 a las 19:00 de Lima). IMERG Final usa pluviómetros (GPCC) y es la
versión de investigación; IMERG Late es la casi en tiempo real. Fuente: NASA GES DISC, GPM IMERG Final y Late
Precipitation L3 1 day 0.1 degree x 0.1 degree (Huffman et al.). Es una estimación por satélite: no reemplaza a los
pluviómetros.
"""

if __name__ == '__main__':
    main()
