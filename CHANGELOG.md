# Cambios · Tablero El Niño Piura (app)

## 2026-12-08 · ERA5-Land como fuente complementaria y NASA POWER de respaldo

**Nuevo**
- `era5_land.py` descarga el conjunto **reanalysis-era5-land-timeseries** del Copernicus Climate Data Store (CDS), punto por punto, en:
  - las 33 estaciones del tablero (`era5_estaciones.json`): 28 del SENAMHI y 5 aeropuertos de CORPAC;
  - la capital de los 199 distritos de Tumbes, Piura, Lambayeque y La Libertad (`distritos.json`).
- **NASA POWER** (API diaria) cubre solo los días que ERA5-Land todavía no publica (llega con unos 6 días de atraso) o que el CDS no entregó. Cuando ERA5-Land publica ese día, su fila reemplaza a la de NASA POWER.
- **Sin mezclar fuentes.** Cada fila diaria lleva su fuente (`ERA5-Land` o `NASA POWER`) y todos sus valores salen de esa fuente. En la app, cada valor dice si es de la estación (SENAMHI o CORPAC), de ERA5-Land o de NASA POWER. Un vacío es «sin dato», nunca cero.
- **Días en hora de Lima (UTC-5):**
  - temperatura máxima, mínima y media a 2 m;
  - humedad relativa máxima, mínima y media, calculada de la temperatura y el punto de rocío (Magnus);
  - viento máximo de la hora a 10 m (km/h);
  - lluvia del día (mm).
  - ERA5-Land exige 20 horas o más para dar un día.
  - La lluvia acumulada desde las 00 UTC se pasa a lluvia por hora antes de sumar.
- **Flujo `.github/workflows/era5_land.yml`.** Corre todos los días a las 6:41 h de Lima, y también a mano con «Run workflow», donde se puede elegir el primer día de la historia (por defecto 2015-01-01). Usa el secreto **`CDSAPI_KEY`** y publica en la rama **`era5`**:
  - `puntos.json`;
  - `diario/<id>.csv`;
  - `estaciones.json` (últimos 400 días de las estaciones);
  - `LEEME.md`.
- **Descarga incremental.** La primera corrida baja la historia completa: un pedido por punto, de a uno (el CDS rechaza los pedidos que pasan su límite de cola por usuario y, si eso pasa, el programa espera y reintenta), y por partes de 4 años si el CDS dice que el pedido es muy grande. Las estaciones van primero. Mientras un punto no tenga su historia de ERA5-Land, NASA POWER cubre solo sus últimos 60 días. Si se le acaba el tiempo (290 min), la siguiente sigue donde quedó. Después pide solo los últimos 10 días de cada punto.
- **`era5.js` y `era5.css`:** nueva tarjeta «ERA5-Land: contraste con las estaciones y relleno de vacíos», al final de la pestaña **Gráficas**:
  - serie del último año de cada estación, con sus vacíos rellenados por ERA5-Land (círculos naranjas) o NASA POWER (rombos morados), separados de lo medido (línea azul);
  - contraste estación vs. ERA5-Land: dispersión con la recta 1:1, **sesgo (ERA5-Land − estación), RMSE y correlación de Pearson**, y la tabla de todas las estaciones, para temperatura máxima y mínima, lluvia, humedad máxima y mínima y viento máximo;
  - capitales de distrito: últimos 90 días de temperatura máxima, mínima y lluvia, con la fuente de cada día.
- `window.TB_ERA5.serie(estación, variable)` y `window.TB_ERA5.contraste(estación, variable)` permiten usar la serie rellenada y las métricas desde otro código.

- Puntos de la orilla: ERA5-Land solo tiene tierra, y en 18 puntos (Trujillo, Pacasmayo, Puerto Pizarro, El Salto, La Cruz, Zorritos, Máncora, Lobitos, Eten, Huanchaco y otros) el punto de grilla más cercano cae en el mar y no trae datos. Ahora se usa el punto de tierra más cercano (hasta 0,3° alrededor) y `puntos.json` lo anota (`era5_movido`, `era5_km`).

**Cambiado**
- `index.html` carga `era5.css` y `era5.js` junto con `shell.js`.
- `sw.js` (versión `elninopiura-19`) guarda `era5.js` y `era5.css` para abrir sin señal.
- `README.md`: sección ERA5-Land.

**Sin cambios**
- Todas las funciones actuales: pronóstico, radar y satélite, caudales, gráficas por estación, mar y El Niño, alertas de Gotita, calles que se inundan, instaladores.
- La tarjeta nueva solo lee los datos del tablero, no los modifica: las gráficas y los números existentes siguen saliendo solo de las estaciones y los modelos de siempre.

**Límites conocidos**
- El contraste usa la serie de estaciones que trae el tablero (el último año, METAR y SYNOP). Las estaciones del SENAMHI que no transmiten en línea tienen su serie de ERA5-Land, pero todavía no tienen contraste.
- El relleno usa el valor de ERA5-Land tal cual, sin corregir el sesgo; la tabla muestra cuánto se aparta en cada estación.
- Si un día no lo tiene ninguna fuente, queda vacío.
- La página pública directa de Apps Script (`exec?app=1`) no carga la tarjeta: aparece en la app (https://rezavalas.github.io/elninopiura/).

## 2026-12-07
- `sw.js` (`elninopiura-18`): solo borra sus propias versiones del caché. Antes borraba los datos guardados de la app DENGUE PREDICT IA, que comparte el sitio rezavalas.github.io, y esa app hacía lo mismo con esta.
- `instalador/instalar-el-nino-piura.cmd`: instalador para Windows, que crea el ícono de Gotita en el escritorio y en el menú Inicio.
- Rama `satelite`: recortes propios del GOES-19 en resolución completa (canal 13 a 2 km y GeoColor a 1 km), para la pestaña Radar.
