# Tablero El Niño Piura

App instalable del **Tablero meteorológico El Niño Costero · Piura**: pronóstico, lluvia, ríos y mar de Piura y La Libertad, con datos que se actualizan cada día.

**Abrir la app:** https://rezavalas.github.io/elninopiura/

## Cómo instalarla

- **Android (Chrome):** abre el enlace y toca **Instalar** en la barra de arriba, o el menú ⋮ → «Instalar app».
- **iPhone (Safari):** abre el enlace, toca **Compartir** y luego **«Agregar a inicio»**.
- **Computadora (Chrome o Edge):** el ícono de instalar aparece en la barra de direcciones.

La app se actualiza sola: cada vez que se abre descarga la página del día. Sin señal, muestra la última que guardó.

## Cómo funciona

Este repositorio guarda solo la app (página de arranque, íconos y el archivo que permite abrirla sin conexión). Los datos los arma cada mañana la actualización automática del tablero y los publica en Google Drive; la app los lee de ahí al abrirse.

## Alertas de lluvia de Gotita

Cada persona elige su distrito (o toca «Usar mi ubicación») en Tumbes, Piura, Lambayeque o La Libertad. Si el pronóstico da lluvia allí, o si la lluvia viene con el viento desde un distrito vecino, le llega un aviso al celular. Con la app abierta, o al abrir el aviso, suena una sirena; con la app cerrada suena el tono de notificaciones del celular, que se puede cambiar por `sirena.mp3`. El pronóstico de los distritos (`distritos.json`) lo descarga cada media hora `pronostico.py`.

La lluvia estimada por el satélite GOES-19 (NOAA, Enterprise Rainfall Rate, 2 km) la arma cada 10 minutos `lluvia_satelite.py` y la publica en la rama `lluvia`; la pestaña Radar/satélite la dibuja sobre el satélite. Es una estimación: no reemplaza al radar ni a los pluviómetros.

## ERA5-Land y NASA POWER

`era5_land.py` (GitHub Actions, `.github/workflows/era5_land.yml`, una vez al día) descarga el reanálisis **ERA5-Land** de Copernicus (conjunto `reanalysis-era5-land-timeseries` del CDS, grilla de 0,1°) en cada estación del SENAMHI y de CORPAC del tablero y en la capital de cada distrito de Tumbes, Piura, Lambayeque y La Libertad. Los días que ERA5-Land todavía no publica los cubre **NASA POWER**. Todo se publica en la rama `era5`, y cada día lleva su fuente: las fuentes no se mezclan. En la pestaña **Gráficas**, `era5.js` rellena los vacíos de las estaciones (marcados como ERA5-Land o NASA POWER) y muestra el contraste estación vs. ERA5-Land con sesgo, RMSE y correlación.

Para que funcione:
1. Acepta una vez la licencia del conjunto en https://cds.climate.copernicus.eu/datasets/reanalysis-era5-land-timeseries (pestaña «Download», «Terms of use»).
2. Guarda tu token personal del CDS (https://cds.climate.copernicus.eu/profile, «API Token») como secreto `CDSAPI_KEY` del repositorio (Settings → Secrets and variables → Actions).

## Lluvia GPM IMERG

`imerg.py` (GitHub Actions, `.github/workflows/imerg.yml`, cada 6 horas) baja por OPeNDAP la lluvia diaria **GPM IMERG** de la NASA (Final y, para los días recientes, Late) desde junio de 2000, en celdas de 0,1° sobre Tumbes, Piura, Lambayeque y La Libertad, y la publica en la rama `imerg`. La descarga se reanuda sola. En **Gráficas**, `imerg.js` muestra el mapa de la lluvia de cada mes y su anomalía frente a la normal 2001-2020, con todos los distritos.

Para que funcione: crea una cuenta en https://urs.earthdata.nasa.gov, autoriza la aplicación «NASA GESDISC DATA ARCHIVE» (Applications → Authorized Apps → Approve More Applications) y guarda tu usuario y tu clave como secretos `EARTHDATA_USER` y `EARTHDATA_PASSWORD` del repositorio.

Contiene información modificada del Copernicus Climate Change Service (CC-BY 4.0). Datos de NASA POWER: NASA Langley Research Center. Lluvia GPM IMERG: NASA GES DISC (Huffman et al.). Los cambios están en `CHANGELOG.md`.

Fuentes: avisos del SENAMHI, comunicados del ENFEN, serie ICEN del IGP, índices OISST de NOAA/CPC, boletines del IMARPE y la DHN, observaciones de CORPAC y del SENAMHI (vía la red de la OMM), caudales del Proyecto Especial Chira-Piura y pronósticos de Open-Meteo (ECMWF, GFS, ICON y GloFAS). Pronósticos y caudales de modelo son orientativos; las alertas oficiales las dan el SENAMHI, el INDECI y los COER.

---

**Elaboración:** Raúl Edwin Zavala Sánchez
Investigador registrado en el RENACYT (CONCYTEC) · ORCID [0009-0001-9352-7682](https://orcid.org/0009-0001-9352-7682)
