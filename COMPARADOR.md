# Comparador de lluvia por aeropuerto

En Pronóstico, Lluvia a 24, 48 y 72 h consulta una segunda fuente de datos independiente del respaldo general. Se conservan los controles, las unidades y la validación de la plantilla. El pronóstico habitual, el Observatorio y los avisos no reciben valores del comparador.

El flujo lluvia72.yml tiene seis ejecuciones nominales al día. Cada una solicita datos para los tres próximos cortes de seis horas a partir de 00, 06, 12 y 18 UTC. Genera escenarios.json en la rama lluvia-72h. Si las fuentes fallan, conserva la última publicación con su emisión original.

Los cálculos incluyen Piura, Talara, Tumbes, Chiclayo y Trujillo. IFS 0,1° usa diferencias de acumulados del mismo ciclo y punto. IFS ENS, GEFS y AIFS ENS usan los miembros disponibles a través de Open-Meteo. Se suman las horas de cada miembro antes de calcular percentiles y frecuencias. Se requieren al menos 90 % de los miembros en cada periodo. Los tramos de 24 horas se calculan de forma independiente.

La aplicación selecciona el siguiente inicio, como máximo a seis horas de distancia, con consulta de hace 18 horas o menos y anterior al inicio. En igualdad de cobertura se prefiere la emisión más reciente. Una copia local usa los mismos límites de tiempo. El inicio del periodo y la hora de consulta se muestran en hora peruana.

Datos y atribución bajo CC BY 4.0

- [ECMWF Open Data](https://www.ecmwf.int/en/forecasts/datasets/open-data)
- [Open-Meteo Ensemble API](https://open-meteo.com/en/docs/ensemble-api) con datos del ECMWF y de NOAA/NCEP.

Desarrollado por Raúl Edwin Zavala Sánchez.
