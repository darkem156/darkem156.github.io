# Prueba de modelos de decisión sin generación

Un modelo de decisión al estilo Jev recibe una pregunta y opciones tipadas, y selecciona una acción sin generar texto. Para este portafolio, el catálogo ya define las acciones y el planificador decide cómo aplicarlas. El tamaño total y la memoria del navegador siguen importando aunque el modelo no decodifique texto.

Laya es un candidato para inferencia alojada. El checkpoint multilingüe clásico publica pesos de aproximadamente 644 MB. Su motor predeterminado reciente usa un lector de 0.8B. Esas variantes siguen en el rango de tamaño que motiva esta prueba. [Modelo multilingüe](https://huggingface.co/convaiinnovations/laya-multilingual/tree/main) · [Laya](https://github.com/NandhaKishorM/laya)

Probé Bekko 17M, un modelo abierto con un archivo ONNX de 29 MB más tokenizer y runtime. Está entrenado en inglés. Se evaluó zero-shot con las consultas en su idioma original, con 42 acciones o con hasta ocho candidatas recuperadas y una opción de abstención. El modelo tendió a elegir abstención incluso ante peticiones accionables. [Bekko](https://huggingface.co/hotchpotch/bekko-system-one-v0-17m)

| Método | Plan exacto en test | Abstenciones acertadas |
| --- | ---: | ---: |
| Embeddings de producción | 39/94 | 7/12 |
| Bekko 17M con todas las opciones | 12/94 | 12/12 |
| Bekko 17M con candidatas de embeddings | 13/94 | 12/12 |
| Clasificador entrenado sobre embeddings | 48/94 | 3/12 |
| Híbrido con el rechazo del motor actual | 42/94 | 7/12 |

El clasificador usa las 64 dimensiones congeladas del encoder del portafolio. Su cabeza lineal se ajustó con train y los ejemplos existentes del sitio, con regularización y mezcla de similitud elegidas en dev. El test existente se reutilizó como regresión. El híbrido preserva las abstenciones del motor actual, los seguimientos contextuales y las acciones que su cabeza no conoce. Se mantiene como prueba opcional porque los avances se concentran en algunas categorías y hay regresiones en otras. El informe registra las predicciones para inspeccionar esos cambios.

El clasificador quedó como experimento de evaluación en Node.js. El portafolio usa los embeddings para interpretar las consultas.

## Repetir

Desde la raíz del repositorio, entrena y prueba la cabeza con:

```sh
node scripts/train-decision-head.mjs --predictions-dir /tmp/portfolio-head
node scripts/benchmark-intents.mjs --decision-head \
  --decision-results /tmp/portfolio-head/test.json --out /tmp/portfolio-head-report.json
```

Para Bekko usa el runtime de `browser/` en el commit `02806a8f2c6d8e608538f2d84a178bb5c44d7ee2` del [repositorio de Bekko](https://github.com/hotchpotch/bekko-system-one), instala sus dependencias y descarga los cuatro archivos de `onnx_browser/` del [modelo](https://huggingface.co/hotchpotch/bekko-system-one-v0-17m/tree/b886a1f9b91f4e8368d7830080d52d955e2c8dfa/onnx_browser). Después ejecuta:

```sh
node scripts/benchmark-bekko.mjs --runtime-dir /ruta/bekko/browser \
  --model-dir /ruta/onnx_browser --out /tmp/bekko-decisions.json
node scripts/benchmark-intents.mjs --decision-head \
  --decision-results /tmp/bekko-decisions.json --out /tmp/bekko-report.json
```

[Resultados por consulta](system-one.json).
