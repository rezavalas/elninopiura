"""Indicadores de GOES-19 y METAR para las cuatro regiones del norte peruano.
Desarrollado por Raúl Edwin Zavala Sánchez. Sin identificadores de usuarios.
"""
import concurrent.futures as cf
import math
import io
import re
from datetime import datetime, timedelta, timezone
from dataclasses import dataclass
import numpy as np
import h5py
from urllib.request import Request, urlopen

UTC=timezone.utc
MIN=timedelta(minutes=1)
LIMA=timezone(-5*60*MIN)
from pathlib import Path
import json
ESTACIONES = ("SPME","SPUR","SPYL","SPHI","SPRU")
def distritos():
    rows = json.loads(Path(__file__).with_name("distritos.json").read_text(encoding="utf-8"))
    return {u:(lat,lon) for u,_,_,_,lat,lon in rows if u[:2] in ("24","20","14","13")}

UMBRAL=2.5

@dataclass
class Barrido:
    inicio: datetime
    fin: datetime
    disponible: datetime
    mmh: np.ndarray
    este: np.ndarray  # km desde la referencia
    norte: np.ndarray


def instante(s):
    if isinstance(s, bytes):
        s = s.decode()
    d = datetime.fromisoformat(s.replace("Z", "+00:00"))
    if not d.tzinfo:
        raise ValueError("Se requiere zona horaria")
    return d.astimezone(UTC)


def rejilla(f, lat, lon):
    """Proyección fija GOES, barrido x. Cada píxel nativo se cuenta una vez."""
    p = f["goes_imager_projection"].attrs
    if p["sweep_angle_axis"] != b"x":
        raise ValueError("Eje inesperado")
    def valor(k):
        return float(np.asarray(p[k]).item())
    a, b = valor("semi_major_axis"), valor("semi_minor_axis")
    H = valor("perspective_point_height") + a
    origen = valor("longitude_of_projection_origin")
    phi = math.atan((b/a)**2 * math.tan(math.radians(lat)))
    rc = b / math.sqrt(1 - (1 - (b/a)**2)*math.cos(phi)**2)
    dl = math.radians(lon-origen)
    sx = H-rc*math.cos(phi)*math.cos(dl)
    sy = -rc*math.cos(phi)*math.sin(dl)
    sz = rc*math.sin(phi)
    def recorte(k, angulo):
        v = f[k]
        eje = v[:].astype(float)*v.attrs["scale_factor"] + v.attrs["add_offset"]
        i = int(np.argmin(abs(eje-angulo)))
        if i < 25 or i+25 >= len(eje):
            raise ValueError("Referencia fuera de cobertura")
        sl = slice(i-25, i+26)
        return sl, eje[sl]
    col, x = recorte("x", math.asin(-sy/math.sqrt(sx*sx+sy*sy+sz*sz)))
    fila, y = recorte("y", math.atan2(sz, sx))
    # Inversa de la proyección para medir distancias desde los centros reales.
    cx, cy, xx, yy = np.cos(x), np.cos(y[:, None]), np.sin(x), np.sin(y[:, None])
    A = xx**2 + cx**2*(cy**2 + (a/b)**2*yy**2)
    B = -2*H*cx*cy
    r = (-B-np.sqrt(B**2-4*A*(H**2-a**2)))/(2*A)
    X, Y, Z = H-r*cx*cy, r*xx, r*cx*yy
    latitudes = np.arctan2((a/b)**2*Z, np.hypot(X, Y))
    longitudes = np.arctan2(Y, X)
    este = (longitudes-dl)*6371*math.cos(math.radians(lat))
    norte = (latitudes-math.radians(lat))*6371
    if not np.isfinite(este+norte).all() or np.hypot(este, norte).min() > 2:
        raise ValueError("Georreferencia inválida")
    return (fila, col), este, norte


def leer(f, publicado, punto):
    inicio = instante(f.attrs["time_coverage_start"])
    fin = instante(f.attrs["time_coverage_end"])
    if not (8*MIN <= fin-inicio <= 11*MIN and fin <= publicado):
        raise ValueError("Intervalo de observación inconsistente")
    sl, este, norte = rejilla(f, *punto)
    v = f["RRQPE"]
    if v.attrs["units"] != b"mm h-1":
        raise ValueError("Unidades desconocidas")
    bruto = v[sl].astype(float)
    lo, hi = v.attrs["valid_range"]
    valido = (f["DQF"][sl] == 0) & (bruto >= lo) & (bruto <= hi)
    tasas = bruto*v.attrs["scale_factor"] + v.attrs["add_offset"]
    return Barrido(inicio, fin, publicado, np.where(valido, tasas, np.nan), este, norte)


def analizar(b):
    d = np.hypot(b.este, b.norte)
    ok = np.isfinite(b.mmh) & (b.mmh >= 0) & (b.mmh <= 100)
    punto = np.unravel_index(d.argmin(), d.shape)
    cobertura = ok[d <= 25].mean()
    if cobertura < .95 or not ok[punto] or ok[d <= 5].mean() < .9:
        return None
    # Componentes conexos en la rejilla nativa. El borde más próximo se
    # calcula por componente para no sumar núcleos dispersos.
    regiones = []
    resto = set(zip(*np.where(ok & (b.mmh >= UMBRAL) & (d <= 35))))
    while resto:
        celdas = [resto.pop()]
        for i, j in celdas:
            for k in range(i-1, i+2):
                for l in range(j-1, j+2):
                    if (k, l) in resto:
                        resto.remove((k, l))
                        celdas.append((k, l))
        if len(celdas) < 3:
            continue
        borde = min(celdas, key=lambda p: (d[p], p))
        regiones.append((float(d[borde]), float(b.este[borde]), float(b.norte[borde]),
                         sum(int(d[p] <= 15) for p in celdas)))
    return dict(punto=float(b.mmh[punto]), cobertura=float(cobertura),
                zonas=sorted(regiones), local=int(np.sum(ok & (d <= 5) & (b.mmh >= .5))))


def movimiento(historia):
    """Tres bordes compatibles. Admite crecimiento, no afirma traslación."""
    if len(historia) < 3:
        return False
    def compatible(a, b):
        return (math.hypot(a[1]-b[1], a[2]-b[2]) <= 10 and
                a[1]*b[1]+a[2]*b[2] > 0 and b[0] <= a[0]+.5)
    for c in historia[-1]["zonas"]:
        if c[3] < 3:
            continue
        for b in historia[-2]["zonas"]:
            if compatible(b, c) and any(compatible(a, b) and a[0]-c[0] >= 2
                                        for a in historia[-3]["zonas"]):
                return True
    return False


def evaluar(serie, corte):
    """Simulación causal ordenada por disponibilidad, con memoria de un barrido."""
    if corte.tzinfo is None:
        raise ValueError("Hora de corte sin zona")
    hist, filas = [], []
    previo = ultimo = None
    for b in sorted(serie, key=lambda x: (x.disponible, x.inicio)):
        if b.disponible > corte or b.fin > b.disponible or (ultimo and b.inicio <= ultimo):
            continue
        if ultimo and abs(b.inicio-ultimo-10*MIN) > MIN:
            hist, previo = [], None
        ultimo = b.inicio
        a = analizar(b) if b.disponible-b.fin <= 15*MIN else None
        fila = dict(inicio=b.inicio.astimezone(LIMA).isoformat(), fin=b.fin.astimezone(LIMA).isoformat(),
                    disponible=b.disponible.astimezone(LIMA).isoformat(), estado="sin_datos",
                    mm_h_punto=None, km_borde=None, aproximacion=None, cobertura=None)
        if a is None:
            hist, previo = [], None
        else:
            hist = (hist+[a])[-3:]
            cerca = any(z[3] >= 3 for z in a["zonas"])
            avance = movimiento(hist)
            local = a["local"] >= 3 and a["punto"] >= .5
            if local:
                estado = "senal_local"
            elif avance:
                estado = "prealerta"
            elif previo in ("senal_local", "prealerta"):
                estado = "seguimiento"
            elif cerca or a["local"] >= 1:
                estado = "vigilancia"
            elif len(hist) < 3:
                estado = "serie_incompleta"
            else:
                estado = "sin_indicio_cercano"
            previo = estado
            fila.update(estado=estado, mm_h_punto=round(a["punto"], 1),
                        km_borde=round(a["zonas"][0][0], 1) if a["zonas"] else None,
                        aproximacion=avance if len(hist) >= 3 else None,
                        cobertura=round(a["cobertura"], 3))
        filas.append(fila)
    actual = filas[-1].copy() if filas else {"estado": "sin_datos"}
    if filas and actual["estado"] != "sin_datos" and corte-instante(actual["fin"]) > 15*MIN:
        actual.update(estado="caducado", mm_h_punto=None, km_borde=None, aproximacion=None)
    return filas, actual


@dataclass(frozen=True)
class Dato:
    inicio: datetime
    fin: datetime
    disponible: datetime
    valor: object


def distancia(lat, lon, punto):
    return np.hypot((lat-punto[0])*111.2, (lon-punto[1])*111.2*math.cos(math.radians(punto[0])))


def infrarrojo(f, punto):
    sl, x, y = rejilla(f, *punto)
    v = f["CMI"]
    if v.attrs["units"] != b"K" or int(np.asarray(f["band_id"][()]).item()) != 13:
        raise ValueError("Se esperaba C13 en K")
    bruto = v[sl].astype(float)
    lo, hi = v.attrs["valid_range"]
    dentro = np.hypot(x, y) <= 15
    buenos = dentro & (f["DQF"][sl] == 0) & (bruto >= lo) & (bruto <= hi)
    if buenos.sum() < .9*dentro.sum():
        raise ValueError("Cobertura IR insuficiente")
    t = bruto[buenos]*v.attrs["scale_factor"] + v.attrs["add_offset"] - 273.15
    if not np.isfinite(t).all():
        raise ValueError("Temperatura inválida")
    return float(np.percentile(t, 10))


def numero(r, k, lo, hi):
    x = r.get(k)
    return float(x) if type(x) in (float, int) and lo <= x <= hi else None


def observacion(r):
    if r.get("icaoId") not in ESTACIONES or r.get("qcField") not in (0, None):
        return None
    t = datetime.fromtimestamp(r["obsTime"], UTC)
    recepcion = instante(r["receiptTime"])
    if not t <= recepcion <= t+75*MIN:
        return None
    temp, roc = numero(r, "temp", -40, 55), numero(r, "dewp", -70, 50)
    def magnus(c):
        return 17.67*c/(243.5+c)
    hr = (100*math.exp(magnus(roc)-magnus(temp))
          if None not in (temp, roc) and roc <= temp else None)
    vel = numero(r, "wspd", 0, 180)
    # RA en el campo de tiempo presente. VCRA se refiere a las inmediaciones.
    wx = (r.get("wxString") or "").split()
    lluvia = any(re.fullmatch(r"[+-]?(?:SH|TS|FZ)?RA", w) for w in wx)
    datos = dict(hr=hr, lluvia=lluvia, hpa=numero(r, "altim", 900, 1100),
                 kmh=None if vel is None else vel*1.852,
                 dir=numero(r, "wdir", 0, 360))
    return Dato(t, t, recepcion, datos)


def objetos(tipo, ahora, get, puntos):
    rr = tipo == "rr"
    base = ("https://noaa-enterprise-rainrate-pds.s3.amazonaws.com/" if rr
            else "https://noaa-goes19.s3.amazonaws.com/")
    items = []
    for hora in (ahora, ahora-60*MIN):
        pref = (hora.strftime("G19/ABI-L2-FLDK-RRQPE-AWIPS/%Y/%m/%d/%H/") if rr
                else hora.strftime("ABI-L2-CMIPF/%Y/%j/%H/OR_ABI-L2-CMIPF-M6C13"))
        xml = get(base+"?list-type=2&prefix="+pref).decode()
        for k, mod in re.findall(r"<Key>([^<]+)</Key><LastModified>([^<]+)</LastModified>", xml):
            if k.startswith(pref) and k.endswith(".nc") and instante(mod)<=ahora:
                items.append((base+k, instante(mod)))
    # Descargar cada barrido una vez y reutilizarlo para todos los distritos.
    def procesar(item):
        url, sello = item
        try:
            with h5py.File(io.BytesIO(get(url)), "r") as f:
                fin = instante(f.attrs["time_coverage_end"])
                if fin > sello:
                    return {}
                partes = {}
                for codigo, punto in puntos.items():
                    try:
                        partes[codigo] = leer(f,sello,punto) if rr else [
                            int(fin.timestamp()),round(infrarrojo(f,punto),3)]
                    except ValueError:
                        continue
                return partes
        except (OSError, ValueError, KeyError, RuntimeError) as exc:
            print("Barrido omitido",tipo,type(exc).__name__)
            return {}
    with cf.ThreadPoolExecutor(5) as pool:
        resultados=list(pool.map(procesar,sorted(items)[-(5 if rr else 2):]))
    salida={}
    for codigo in puntos:
        serie=[d[codigo] for d in resultados if codigo in d]
        if not rr:
            salida[codigo]=sorted(serie)
        elif serie:
            _,actual=evaluar(serie,ahora)
            salida[codigo]=[int(instante(actual["fin"]).timestamp()),actual["estado"],
                            actual["km_borde"],actual["mm_h_punto"]]
    return salida


def acceso(url):
    req=Request(url,headers={"User-Agent":"ElNinoPiura/0.2 (+https://rezavalas.github.io/elninopiura/)"})
    for intento in range(2):
        try:
            with urlopen(req,timeout=20) as r:
                return r.read(80000000)
        except OSError:
            if intento:
                raise


def indicadores(ahora=None,get=acceso):
    ahora=ahora or datetime.now(UTC)
    puntos=distritos()
    out={"v":3,"t":int(ahora.timestamp()),"zonas":{u:{} for u in puntos},"metar":{}}
    def metar():
        url="https://aviationweather.gov/api/data/metar?ids="+",".join(ESTACIONES)+"&format=json&hours=4"
        res={k:[] for k in ESTACIONES}
        for row in json.loads(get(url)):
            obs=observacion(row)
            if obs and obs.disponible<=ahora:
                res[row["icaoId"]].append([int(obs.fin.timestamp()),obs.valor])
        return res
    with cf.ThreadPoolExecutor(3) as pool:
        trabajos={t:pool.submit(objetos,t,ahora,get,puntos) for t in ("rr","ir")}
        trabajos["metar"]=pool.submit(metar)
        for k,t in trabajos.items():
            try:
                if k=="metar":
                    out[k]=t.result()
                else:
                    for codigo,valor in t.result().items():
                        out["zonas"][codigo][k]=valor
            except Exception as exc:
                print("Norte, sin",k,type(exc).__name__)
    return out
