# ERA5-Land y NASA POWER por punto · Tablero El Niño Piura

Actualizado: 2026-12-12T06:47Z. Lo arma `era5_land.py` (rama main) con GitHub Actions.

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
