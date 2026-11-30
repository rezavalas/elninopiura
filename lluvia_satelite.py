"""Lluvia estimada por el satélite GOES-19 sobre el Perú, para la pestaña Radar/satélite de la app.

Fuente: NOAA/NESDIS, Enterprise Rainfall Rate (producto RRQPE del GOES-19, ABI): lluvia en mm/h cada 10 minutos,
a 2 km, estimada con los canales infrarrojos y calibrada con los satélites de microondas. Bucket público de AWS
noaa-enterprise-rainrate-pds (G19/ABI-L2-FLDK-RRQPE-AWIPS), unos 11 minutos después del barrido.

Lo ejecuta GitHub cada 10 minutos (.github/workflows/lluvia_satelite.yml) y lo publica en la rama «lluvia»:
  lluvia.json             qué imágenes hay y cómo ubicarlas
  lluvia_AAAAMMDDhhmm.png una por barrido, la última hora: rejilla latitud-longitud de 0,02°, índice de color
                          0 = sin lluvia (transparente) y 1 a 5 = clases de intensidad (ver CLASES)
Es una estimación: no reemplaza al radar ni a los pluviómetros, y la llovizna de nubes bajas casi no aparece.

Elaboración: Raúl Edwin Zavala Sánchez · ORCID 0009-0001-9352-7682
"""
import json, os, re, sys, time, urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone

import numpy as np
import h5py
from PIL import Image

BUCKET = 'https://noaa-enterprise-rainrate-pds.s3.amazonaws.com'
PREFIJO = 'G19/ABI-L2-FLDK-RRQPE-AWIPS/'
CUADROS = 6                                  # la última hora
# Caja del Perú en grados y paso de la rejilla (0,02° ≈ 2,2 km, la resolución del producto)
LAT_N, LAT_S, LON_O, LON_E, PASO = 1.0, -18.6, -82.0, -68.0, 0.02
# Clases en mm/h: débil (0,5 a 2,5), moderada (2,5 a 10), fuerte (10 a 25 y 25 a 50) y muy fuerte (50 o más), según la OMM
CLASES = [0.5, 2.5, 10.0, 25.0, 50.0]
COLORES = [(0, 0, 0), (120, 200, 255), (30, 110, 255), (0, 200, 60), (255, 220, 0), (255, 30, 30)]
# GOES-19 como GOES-Este (75,2 °O): rejilla fija del ABI, 56 µrad por píxel en el disco completo de 5424 × 5424
LON0, H, RE, RP = -75.2, 42164160.0, 6378137.0, 6356752.31414


def pedir(url, intentos=3):
    for k in range(intentos):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'ElNinoPiura-lluvia/1.0 (+https://rezavalas.github.io/elninopiura/)'})
            with urllib.request.urlopen(req, timeout=90) as r:
                return r.read()
        except Exception as e:
            if k == intentos - 1:
                raise
            time.sleep(5 * (k + 1))


def archivos_recientes(ahora):
    """Los archivos de las últimas tres horas, del más antiguo al más reciente: [(hora UTC, clave)]."""
    hallados = []
    for h in (2, 1, 0):
        t = ahora - timedelta(hours=h)
        pref = PREFIJO + t.strftime('%Y/%m/%d/%H/')
        xml = pedir(BUCKET + '/?list-type=2&prefix=' + pref)
        for k in ET.fromstring(xml).iter('{http://s3.amazonaws.com/doc/2006-03-01/}Key'):
            m = re.search(r'_s(\d{12})\d*_e', k.text)
            if m:
                hallados.append((datetime.strptime(m.group(1), '%Y%m%d%H%M').replace(tzinfo=timezone.utc), k.text))
    hallados.sort()
    return hallados


def indices():
    """Para cada celda de la rejilla latitud-longitud, su fila y columna en el disco completo del ABI."""
    lat = LAT_N - PASO * (np.arange(round((LAT_N - LAT_S) / PASO)) + 0.5)
    lon = LON_O + PASO * (np.arange(round((LON_E - LON_O) / PASO)) + 0.5)
    lon, lat = np.meshgrid(lon, lat)
    la, dl = np.radians(lat), np.radians(lon - LON0)
    e2 = (RE ** 2 - RP ** 2) / RE ** 2
    fc = np.arctan((RP ** 2 / RE ** 2) * np.tan(la))
    rc = RP / np.sqrt(1 - e2 * np.cos(fc) ** 2)
    sx = H - rc * np.cos(fc) * np.cos(dl)
    sy = -rc * np.cos(fc) * np.sin(dl)
    sz = rc * np.sin(fc)
    x = np.arcsin(-sy / np.sqrt(sx ** 2 + sy ** 2 + sz ** 2))
    y = np.arctan(sz / sx)
    return x, y


def procesar(datos, x, y):
    """mm/h en la rejilla del Perú y la imagen de clases."""
    f = h5py.File(datos, 'r')
    v = f['RRQPE']
    sx, ox = float(f['x'].attrs['scale_factor'][0]), float(f['x'].attrs['add_offset'][0])
    sy, oy = float(f['y'].attrs['scale_factor'][0]), float(f['y'].attrs['add_offset'][0])
    col = np.rint((x - ox) / sx).astype(int)
    fil = np.rint((y - oy) / sy).astype(int)
    c0, c1, f0, f1 = col.min(), col.max() + 1, fil.min(), fil.max() + 1
    bloque = v[f0:f1, c0:c1].astype(np.float32)                 # solo la parte del disco que cubre el Perú
    esc = float(v.attrs.get('scale_factor', [0.1])[0]); fill = int(v.attrs.get('_FillValue', [-999])[0])
    malo = bloque == fill
    bloque = bloque * esc
    bloque[malo] = np.nan
    if 'DQF' in f:
        dqf = f['DQF'][f0:f1, c0:c1]
        bloque[(dqf & 3) != 0] = np.nan                         # mala estimación o fuera del ángulo útil
    mmh = bloque[fil - f0, col - c0]
    clase = np.zeros(mmh.shape, np.uint8)
    for k, umbral in enumerate(CLASES):
        clase[np.nan_to_num(mmh, nan=0) >= umbral] = k + 1
    return mmh, clase


def guardar_png(clase, ruta):
    im = Image.fromarray(clase)                 # 'L'; putpalette la vuelve 'P'
    pal = []
    for c in COLORES:
        pal += list(c)
    im.putpalette(pal + [0] * (768 - len(pal)))
    im.save(ruta, optimize=True, transparency=0)


def main(salida):
    os.makedirs(salida, exist_ok=True)
    ahora = datetime.now(timezone.utc)
    lista = archivos_recientes(ahora)[-CUADROS:]
    if not lista:
        print('La NOAA no tiene archivos de las últimas tres horas: no se publica nada.')
        return 1
    x, y = indices()
    cuadros = []
    for t, clave in lista:
        try:
            datos = pedir(BUCKET + '/' + clave)
            ruta = os.path.join(salida, 'tmp.nc')
            open(ruta, 'wb').write(datos)
            mmh, clase = procesar(ruta, x, y)
        except Exception as e:
            print('falló', clave, str(e)[:160]); continue
        nombre = 'lluvia_' + t.strftime('%Y%m%d%H%M') + '.png'
        guardar_png(clase, os.path.join(salida, nombre))
        # Lluvia en la región Piura (aprox. 3,5° a 6,4° S y 81,4° a 79,2° O), para el texto de la app
        i0, i1 = int((LAT_N + 3.5) / PASO), int((LAT_N + 6.4) / PASO)
        j0, j1 = int((-81.4 - LON_O) / PASO), int((-79.2 - LON_O) / PASO)
        piura = mmh[i0:i1, j0:j1]
        cuadros.append({'t': t.strftime('%Y-%m-%dT%H:%MZ'), 'archivo': nombre,
                        'max_mmh': round(float(np.nanmax(mmh)), 1) if np.isfinite(mmh).any() else None,
                        'piura_max_mmh': round(float(np.nanmax(piura)), 1) if np.isfinite(piura).any() else None,
                        'piura_km2': int(np.nansum(piura >= CLASES[0]) * 4.8)})
        print(nombre, cuadros[-1])
    if os.path.exists(os.path.join(salida, 'tmp.nc')):
        os.remove(os.path.join(salida, 'tmp.nc'))
    if not cuadros:
        return 1
    json.dump({'fuente': 'NOAA/NESDIS, Enterprise Rainfall Rate (RRQPE), GOES-19 ABI; elaboración: R. Zavala',
               'generado': ahora.strftime('%Y-%m-%dT%H:%MZ'),
               'caja': {'lat_n': LAT_N, 'lat_s': LAT_S, 'lon_o': LON_O, 'lon_e': LON_E, 'paso': PASO},
               'clases_mmh': CLASES, 'colores': ['#%02X%02X%02X' % c for c in COLORES[1:]],
               'cuadros': cuadros},
              open(os.path.join(salida, 'lluvia.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else 'pub'))
