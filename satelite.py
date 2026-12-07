"""Recortes del satélite GOES-19 (GOES-Este) sobre el norte del Perú, en la resolución completa que publica la NOAA,
para la pestaña Radar/satélite de la app (pedido de Raúl, 7 dic. 2026).

Fuente: NOAA/NESDIS/STAR, sector «nsa» (norte de Sudamérica) del ABI del GOES-19, una imagen cada 10 minutos:
  canal 13, infrarrojo térmico de 10,3 µm, en 3600 × 2160 px (56 µrad por píxel, unos 2 km: la resolución del canal);
  GeoColor (color real de día, infrarrojo con luces de ciudades de noche) en 7200 × 4320 px (28 µrad, unos 1 km).
Cada imagen entera pesa de 3 a 15 MB; aquí se recorta la caja del norte del Perú (Piura ± 4,5°), que pesa de 100 a 400 KB.

Lo ejecuta GitHub cada 10 minutos (.github/workflows/satelite.yml) y lo publica en la rama «satelite»:
  ir/AAAADDDhhmm.jpg   canal 13 (AAAA año, DDD día del año, hhmm hora UTC del inicio del barrido)
  gc/AAAADDDhhmm.jpg   GeoColor
  satelite.json        horas disponibles y la ubicación de cada recorte en la rejilla fija del ABI
Guarda las 2 horas más recientes de cada producto.

Elaboración: Raúl Edwin Zavala Sánchez · ORCID 0009-0001-9352-7682
"""
import io, json, math, os, re, sys, time, urllib.request
from datetime import datetime, timezone

from PIL import Image

BASE = 'https://cdn.star.nesdis.noaa.gov/GOES19/ABI/SECTOR/nsa/'
# Rejilla fija del ABI en la imagen nsa de 1800 × 1080 (ajustada el 25 nov. 2026 con la costa de Natural Earth)
S1, X0, Y0, LON0 = 1.12185e-4, -0.0399433, 0.0605055, -75.2
PRODUCTOS = {'ir': ('13', '3600x2160', 2), 'gc': ('GEOCOLOR', '7200x4320', 4)}   # carpeta NOAA, tamaño, factor sobre 1800
CENTRO, SEMI = (-5.19, -80.63), 4.5          # Piura y semilado de la caja en grados
CUADROS = 13                                  # 2 horas


def angulos(lat, lon):
    re_, rp, H = 6378137.0, 6356752.31414, 42164160.0
    e2 = (re_ * re_ - rp * rp) / (re_ * re_)
    fc = math.atan(rp * rp / (re_ * re_) * math.tan(math.radians(lat))); dl = math.radians(lon - LON0)
    rc = rp / math.sqrt(1 - e2 * math.cos(fc) ** 2)
    sx = H - rc * math.cos(fc) * math.cos(dl); sy = -rc * math.cos(fc) * math.sin(dl); sz = rc * math.sin(fc)
    return math.asin(-sy / math.sqrt(sx * sx + sy * sy + sz * sz)), math.atan(sz / sx)


def caja(f):
    """Columnas y filas (en la imagen de factor f) que cubren la caja del norte del Perú."""
    s = S1 / f; xs, ys = [], []
    n, su, o, e = CENTRO[0] + SEMI, CENTRO[0] - SEMI, CENTRO[1] - SEMI, CENTRO[1] + SEMI
    for k in range(9):
        la, lo = n + (su - n) * k / 8, o + (e - o) * k / 8
        for q in ((la, o), (la, e), (n, lo), (su, lo)):
            a = angulos(*q); xs.append((a[0] - X0) / s); ys.append((Y0 - a[1]) / s)
    return int(math.floor(min(xs))), int(math.floor(min(ys))), int(math.ceil(max(xs))), int(math.ceil(max(ys)))


def geometria(f):
    """Lo que la página necesita para ubicar latitud y longitud en el recorte: x = (ángulo − x0) / s + 0,5."""
    c0, r0, c1, r1 = caja(f); s = S1 / f
    return {'w': c1 - c0, 'h': r1 - r0, 's': s, 'x0': X0 + c0 * s, 'y0': Y0 - r0 * s, 'lon0': LON0, 'c0': c0, 'r0': r0}


def pedir(url, intentos=3):
    for k in range(intentos):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'ElNinoPiura-satelite/1.0 (+https://rezavalas.github.io/elninopiura/)'})
            with urllib.request.urlopen(req, timeout=120) as r:
                return r.read()
        except Exception:
            if k == intentos - 1:
                raise
            time.sleep(5 * (k + 1))


def horas(carpeta, tam):
    html = pedir(BASE + carpeta + '/').decode('utf-8', 'replace')
    return sorted(set(re.findall(r'(\d{11})_GOES19-ABI-nsa-' + re.escape(carpeta) + '-' + tam + r'\.jpg', html)))[-CUADROS:]


def main(sal):
    meta = {'actualizado': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%MZ'), 'productos': {}}
    for clave, (carpeta, tam, f) in PRODUCTOS.items():
        os.makedirs(os.path.join(sal, clave), exist_ok=True)
        g = geometria(f); c0, r0 = g['c0'], g['r0']
        quiero = horas(carpeta, tam)
        hay = {n[:-4] for n in os.listdir(os.path.join(sal, clave)) if n.endswith('.jpg')}
        for n in hay - set(quiero):            # lo que pasó de las 2 horas
            os.remove(os.path.join(sal, clave, n + '.jpg'))
        for t in quiero:
            if t in hay:
                continue
            try:
                im = Image.open(io.BytesIO(pedir(BASE + carpeta + '/' + t + '_GOES19-ABI-nsa-' + carpeta + '-' + tam + '.jpg'))).convert('RGB')
                im.crop((c0, r0, c0 + g['w'], r0 + g['h'])).save(os.path.join(sal, clave, t + '.jpg'), quality=84, optimize=True, progressive=True)
                print(clave, t, 'listo')
            except Exception as e:
                print(clave, t, 'falló:', e)
        meta['productos'][clave] = {'horas': sorted(n[:-4] for n in os.listdir(os.path.join(sal, clave)) if n.endswith('.jpg')),
                                    'geometria': {k: g[k] for k in ('w', 'h', 's', 'x0', 'y0', 'lon0')}}
    with open(os.path.join(sal, 'satelite.json'), 'w') as fh:
        json.dump(meta, fh, separators=(',', ':'))


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'pub')
