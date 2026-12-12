# GPM IMERG diario · Tablero El Niño Piura

Actualizado: 2026-12-12T05:58Z. Del 2000-06-01 al 2026-12-10: 9689 de 9690 días. Lo arma `imerg.py`.

- `crudo/AAAA.npz`: grillas diarias (0,1°) de la caja de Tumbes, Piura, Lambayeque y La Libertad, en décimas de mm.
- `distritos/AAAA.csv`: lluvia diaria (mm) en la celda de la capital de cada distrito; `fuente` = producto del día.
- `estaciones.json`: lluvia diaria en la celda de cada estación del SENAMHI y de CORPAC.
- `mensual/AAAA.json`: lluvia de cada mes en la grilla (mm; vacío si el mes tiene menos del 90 % de los días).
- `normal.json`: normal mensual 2001-2020 con IMERG Final.

Los días de IMERG son días UTC (de las 19:00 a las 19:00 de Lima). IMERG Final usa pluviómetros (GPCC) y es la
versión de investigación; IMERG Late es la casi en tiempo real. Fuente: NASA GES DISC, GPM IMERG Final y Late
Precipitation L3 1 day 0.1 degree x 0.1 degree (Huffman et al.). Es una estimación por satélite: no reemplaza a los
pluviómetros.
