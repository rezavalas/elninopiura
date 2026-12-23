# Inundaciones en la aplicación móvil

En Calles → Inundaciones, Tormenta y aniegos es la vista de apertura. Agua · Sentinel-1 conserva la comparación entre capturas. La aplicación conserva Cuencas y rutas, el pronóstico y las alertas por separado.

## Criterios para interpretar las capas

- Las mediciones horarias válidas provienen del Observatorio pluviométrico. La ventana móvil de seis horas incluye el cambio de día en Perú. El acumulado parcial solo incluye valores numéricos. El último dato debe tener menos de dos horas. Si faltan horas y no se cuantificó precipitación positiva se suprime el escenario.
- La lluvia del aeropuerto es un único dato puntual. La extrapolación a las 35 cuencas urbanas de Piura es experimental. Se descuentan 3 mm iniciales en la ventana y se mantiene la transformación existente del coeficiente 0,5 y las superficies aportantes y receptoras de Copernicus y la Municipalidad de Piura. Se aplica una reducción exponencial por tiempo transcurrido con semivida configurable de 1 h o 3 h o sin reducción. Los tiempos son supuestos de sensibilidad. No se conocen los caudales de bombeo o drenaje reales. Las bandas de acumulación equivalente de 10, 30 y 50 cm no constituyen mediciones ni validación de transitabilidad.
- Para Tumbes, Lambayeque y La Libertad se muestran los datos de sus aeropuertos de referencia, lluvia, destellos y SAR. El modelo de cuencas requiere cartografía local validada.
- RRQPE se consulta directamente a NOAA a través del lector ABI del radar, sobre una ventana de cuatro grados en proyección Mercator. Se ocultan las escenas de más de 30 min. GLM comparte los paquetes de Radar → Rayos. Cuenta en el rectángulo del sector y agrupa símbolos cercanos. Se ocultan paquetes atrasados más de 10 min y se marca la cobertura incompleta de los 45 intervalos de 20 s. Los rayos no equivalen a impactos en tierra.
- Al cerrar la vista se cancelan las consultas. Se comprueba la vigencia cada minuto y se consultan los satélites cada cinco. Actualizar intenta renovar también los reportes del aeropuerto con la misma fuente de la cabecera.

## Mantenimiento

La PWA carga la plantilla de Apps Script. Los puntos de integración se instalan en pintar de index.html para reutilizar el mapa Leaflet, las cuencas y el decodificador NOAA. Si se cambia la plantilla, verificar los anclajes antes de desplegar. Mantener los dos recursos de Inundaciones en la caché de sw.js.

Ejecutar node prueba_agua.cjs. En navegador comprobar el cambio de región y sector, ocultar y mostrar cada capa, alternar las modalidades de drenaje, abrir y cerrar las dos vistas y verificar que una hora sin datos no figure como cero.

Desarrollado por Raúl Edwin Zavala Sánchez.
