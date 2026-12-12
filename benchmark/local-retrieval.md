# Recuperación local y comparación con Qwen4

La consola usa el encoder existente de 64 dimensiones. Qwen4 se usó fuera del sitio para producir paráfrasis bilingües a partir de la partición de entrenamiento, y como referencia en el benchmark. El navegador recupera acciones comparando vectores y ejecuta planes tipados en el portafolio. La proyección de 64 × 64 se comparte entre las consultas y los ejemplos del índice ampliado. Sus salidas son embeddings para comparar por similitud, sin una salida por etiqueta ni generación de texto.

El catálogo original conserva prioridad cuando verifica una composición, encuentra los dos casos de una comparación o decide que la consulta queda fuera de alcance. Si el primer índice queda por debajo de su umbral de confianza, el motor consulta los ejemplos adicionales usando el mismo encoder. La propuesta debe superar tanto un mínimo absoluto como la puntuación de la primera opción. Para consultas poco claras, la consola puede ofrecer hasta dos acciones cercanas que requieren un clic. El benchmark automático conserva esas consultas como parciales o fallidas según su criterio y no cuenta el clic hipotético.

| Prueba | Primera versión comparada | Índice anterior | Embeddings actuales | Qwen4 |
| --- | ---: | ---: | ---: | ---: |
| 94 consultas originales | 43 | 66 | 94 | 88 |
| 26 contratos de composición | 13 | 26 | 26 | 22 |
| 32 contratos con filtros combinados | — | — | 32 | 22 |
| 37 contratos con seguimientos | — | — | 37 | 20 |
| 42 contratos con filtros por área y tecnología | — | — | 42 | 20 |
| 58 consultas de verificación | — | 44 | 58 | 55 |
| 76 consultas de contraste | — | 46 | 76 | 76 |
| 50 consultas de reclutamiento | — | — | 50 | 48 |
| 68 consultas de la primera medición reservada | — | 57 | 68 | 68 |
| 32 consultas por pares sobre el alcance | — | 27 | 32 | 29 |
| 56 consultas de aceptación | — | 46 | 56 | 55 |
| 60 consultas de visitantes | — | 43 | 60 | 59 |
| 80 consultas sintéticas bilingües | — | 69 | 80 | 80 |
| 48 consultas con acciones contrapuestas | — | 30 | 48 | 48 |
| 52 consultas de alcance general | — | 43 | 52 | 52 |
| 64 situaciones de visita | — | 49 | 64 | 62 |
| 64 preguntas reservadas de generalización | — | — | 47 | 62 |

Se cuentan respuestas completas. La consola conserva la vista en las 101 peticiones fuera de alcance de los doce conjuntos de regresión. Las 26 composiciones sirvieron para desarrollar las operaciones. Se evaluó Qwen4 con el mismo contrato de acciones y una descripción explícita de las secciones. Las [58 consultas de verificación](verification.jsonl) se escribieron después del benchmark original y quedaron fuera de los ejemplos de entrenamiento. Los [resultados por consulta](retrieval-results.json) conservan las mediciones de las versiones congeladas y las comparaciones posteriores a los ajustes.

El archivo de embeddings conserva 4.33 MB. El [índice ampliado](../src/engine/retrievalIndex.json) ocupa aproximadamente 334 kB JSON antes de compresión. Incluye 2,529 frases adicionales agrupadas por acción. No se descargan pesos de otro modelo. La mediana de ranking y planificación de cada corrida se registra en el informe. Excluye la descarga y la inicialización del worker. Los ensayos de 128, 256 y 512 dimensiones con el mismo modelo no mejoraron la prueba de desarrollo y se descartaron. Una segunda colección de paráfrasis indirectas elevó el corpus candidato a 2,963 ejemplos del modelo remoto. Ajustada con la misma receta, empató con producción en desarrollo (83/94 completos y 11/12 abstenciones). Se conservó el índice más pequeño.

## Ejecutar

```sh
node scripts/benchmark-intents.mjs --split test --out /tmp/portfolio-intents.json
node scripts/benchmark-intents.mjs --split verification --out /tmp/portfolio-verification.json
node scripts/benchmark-intents.mjs --split contrast --out /tmp/portfolio-contrast.json
node scripts/benchmark-intents.mjs --split recruiter --out /tmp/portfolio-recruiter.json
node scripts/benchmark-intents.mjs --split holdout --out /tmp/portfolio-holdout.json
node scripts/benchmark-intents.mjs --split scope --out /tmp/portfolio-scope.json
node scripts/benchmark-intents.mjs --split visitor --out /tmp/portfolio-visitor.json
node scripts/benchmark-intents.mjs --split natural --out /tmp/portfolio-natural.json
node scripts/benchmark-intents.mjs --split ordered --out /tmp/portfolio-ordered.json
node scripts/benchmark-intents.mjs --split mixed --without-clause-scope --out /tmp/portfolio-mixed.json
node scripts/benchmark-intents.mjs --split situations --out /tmp/portfolio-situations.json
node scripts/benchmark-composition.mjs --out /tmp/portfolio-composition.json
node scripts/benchmark-composition.mjs --suite followups --out /tmp/portfolio-followups.json
```

Los dos evaluadores admiten `--chat-url "$QWEN_CHAT_URL"` si el servicio SSE está disponible. El benchmark de intenciones registra por separado la versión de catálogo original, el índice de producción y la referencia remota cuando se solicita.

## Preparar un índice candidato

Genera paráfrasis a partir de [train](train.jsonl) y de las descripciones públicas de acciones. No se envían preguntas de evaluación en este paso. Valida duplicados al empaquetar el índice. El artefacto publicado contiene el corpus empaquetado y la proyección usada por el navegador.

```sh
node scripts/generate-intent-examples.mjs \
  --endpoint "$QWEN_CHAT_URL" --out /tmp/portfolio-examples
node scripts/export-intent-vectors.mjs /tmp/portfolio-vectors.json
python scripts/train-intent-projection.py /tmp/portfolio-vectors.json /tmp/portfolio-projection.json
node scripts/benchmark-intents.mjs --split dev \
  --examples-dir /tmp/portfolio-examples --projection /tmp/portfolio-projection.json
node scripts/pack-intent-retrieval.mjs --examples-dir /tmp/portfolio-examples \
  --projection /tmp/portfolio-projection.json --out /tmp/portfolio-candidate.json
```

El exportador usa por defecto el índice actual. Para ajustar la proyección a un corpus nuevo, empaqueta primero los ejemplos con la proyección actual y pásale ese índice al exportador. La síntesis remota puede producir variantes distintas entre ejecuciones. No reemplaces el índice publicado hasta revisar los resultados por categoría y repetir las pruebas de navegador.

## Encoder contextual como referencia

Se probó multilingual-e5-small en CPU fuera del sitio. En desarrollo obtuvo 79/94 completos y 7/12 abstenciones correctas con el mismo índice de ejemplos. Su archivo ONNX cuantizado ocupa 118 MB y no forma parte de la aplicación. [Archivo ONNX de multilingual-e5-small](https://huggingface.co/Xenova/multilingual-e5-small/blob/main/onnx/model_quantized.onnx)

El [experimento de destilación](../scripts/distill-static-embeddings.py) proyectó esos vectores a 64 dimensiones y ajustó las filas de tokens manteniendo el tamaño exacto del binario. La variante elegida en desarrollo obtuvo 85/94 allí, 64/94 y 11/12 abstenciones en el conjunto original, y 39/58 y 6/6 abstenciones en verificación. También perdió respuestas parciales y bajó a 25/26 en composición. Como la mejora fue mixta, se conservó la tabla actualmente publicada.

```sh
node scripts/benchmark-contextual-embeddings.mjs --model-dir /ruta/al/modelo/e5 \
  --split dev --vectors /tmp/portfolio-contextual-vectors.json
python scripts/distill-static-embeddings.py /tmp/portfolio-contextual-vectors.json \
  src/engine/staticEmbeddings.bin /tmp/portfolio-distilled
node scripts/benchmark-intents.mjs --split dev \
  --weights /tmp/portfolio-distilled/distilled-0.4-0.5.bin
```

## Diagnóstico de selección de acciones

El diagnóstico calcula si alguna de las primeras propuestas del índice ampliado habría resuelto la consulta. Evalúa la acción aislada con la misma rúbrica y exige un rechazo explícito para los casos fuera de alcance. No mide lo que ve el usuario cuando el motor elige por su cuenta.

| Prueba | Acción correcta entre las primeras 5 | Acción correcta entre las primeras 12 | Acción elegida por producción |
| --- | ---: | ---: | ---: |
| 94 consultas originales | 82 | 90 | 94 |
| 58 consultas de verificación | 52 | 55 | 58 |
| 76 consultas de contraste | 72 | 74 | 76 |
| 50 consultas de reclutamiento | 45 | 49 | 50 |
| 68 consultas de la medición reservada | 65 | 67 | 68 |

```sh
node scripts/benchmark-intents.mjs --split test --candidate-recall
node scripts/benchmark-intents.mjs --split verification --candidate-recall
```

El motor publicado exige una lista visible para resolver peticiones como «abre el segundo». Verifica la tecnología antes de filtrar y combina la petición de abrir una demo con su tema para elegir entre recuperación, pagos y balanceo. Las peticiones de contacto pueden combinar una vacante con una forma de enviar el mensaje. Estas comprobaciones usan el vocabulario y el archivo de embeddings que ya descarga la consola.

Se entrenó un encoder compacto de atención sobre el mismo vocabulario y se comparó en combinación con el índice actual. Una variante llegó a 68/94 y 47/58, con 9/12 abstenciones correctas en el conjunto original. Se conservó la versión con 11/12. Otra prueba ponderó términos por su frecuencia en los ejemplos: llegó a 46/58 y mantuvo 66/94 con un umbral de uso limitado a consultas de baja confianza. Queda como candidato de evaluación. La diferencia entre la recuperación y la decisión final señala dónde hace falta mejorar para acercarse a Qwen4. La confirmación de paridad requerirá otra muestra amplia sin inspección previa.

## Contrastes entre acciones cercanas

Las [76 consultas de contraste](contrast.jsonl) enfrentan operaciones parecidas, como abrir un caso o su demo, filtrar o comparar, y revisar trabajo público o pedir cifras privadas. El índice anterior resolvió 46 consultas. La ampliación condicionada del índice la llevó a 59. Al ampliar los argumentos de las acciones y la interpretación de los paneles llegó a 76. Qwen4 resolvió las 76 con el protocolo SSE y el mismo evaluador. El conjunto se usó para diagnosticar y ajustar el motor local y se conserva como regresión.

Las [50 consultas de reclutamiento](recruiter.jsonl) se escribieron antes de medirlas con la versión que consiguió 73/76 en contraste. Esa primera medición resolvió 30 casos. Tras revisar los errores y ampliar la descripción de las vistas, la versión actual resuelve los 50. Qwen4 resolvió 48 al recuperarse el servicio.

Las vistas públicas ahora reconocen por separado el asunto y lo que se pide hacer con él. El motor conserva el orden explícito de paneles y resuelve referencias como «el que sigue al primero» contra la lista abierta. Una petición de comparar casos puede seguir adelante si el visitante excluye expresamente cifras privadas. Las peticiones para publicar o añadir trabajo externo quedan fuera del catálogo de acciones.

Las peticiones «abre el siguiente caso» y «muéstrame el caso anterior» usan el orden que estaba a la vista al elegir un caso desde el selector o con el comando de ordinal. La consola recuerda el orden al abrir el siguiente caso. Si falta una selección válida o se llega al extremo de la lista, ofrece volver al catálogo. Las respuestas de perfil se abren junto a la consola, mientras que entrar al catálogo deja libre su selector. El botón de respuesta sigue disponible.

La búsqueda de evidencia de Urbi abre su caso con la etapa de recuperación seleccionada. En el cálculo de similitud, se mantienen las tres puntuaciones útiles de cada acción durante el recorrido del índice. La fórmula conserva sus tres ponderaciones.

## Primera medición sobre 68 consultas reservadas

Las [68 consultas reservadas](holdout.jsonl) se escribieron después de los ajustes de reclutamiento y se evaluaron con el motor congelado. Incluyen 34 peticiones en español, 34 en inglés y tres seguimientos con una vista previa. La consola resolvió 57 completas y 5 parciales. Resolvió 24/34 en español, 33/34 en inglés y los tres seguimientos. Entre las seis peticiones fuera de alcance, conservó la vista en dos. Las cuatro que abrieron un destino por error pedían cifras privadas, una edición externa, un dato bancario ajeno al portafolio o un filtro por una tecnología ausente.

El ranking recuperó una acción válida entre sus primeras doce para 67 de 68 consultas al probar cada candidata por separado. En la primera medición, subir un único umbral para bloquear las cuatro navegaciones equivocadas también habría descartado 26 respuestas correctas. Tras revisar los errores, la validación de operaciones disponibles, datos públicos y tecnología solicitada llevó el conjunto a 68/68 con 6/6 abstenciones. Se conserva como regresión. El informe guarda por separado la primera medición, los hashes de los archivos evaluados y los resultados por consulta. Qwen4 también completó las 68 al recuperarse el servicio.

## Solicitudes válidas con vocabulario parecido al de una solicitud fuera de alcance

Las [32 consultas de alcance](scope.jsonl) agrupan 16 pares donde una petición se puede atender y la otra requiere conservar la vista. Por ejemplo, probar dos entregas del mismo webhook abre una demo y consultar el saldo de una tarjeta muestra una alternativa pública. La primera medición obtuvo 27/32 y 13/16 abstenciones correctas. Después de revisar los errores, la versión actual resuelve 32/32. Qwen4 resolvió 29/32. Los dos motores conservaron la vista en las 16 peticiones fuera de alcance.

Cuando el motor reconoce una petición fuera de alcance, ofrece una acción vinculada al contexto. Si la tecnología solicitada no figura en un caso, muestra un acceso al índice de tecnologías. Si alguien pide datos privados de un caso identificado, puede abrir ese caso público desde la sugerencia. El benchmark automático exige que la interfaz permanezca en la vista actual y no da crédito por pulsaciones hipotéticas.

## Comparación reservada con Qwen4

La [muestra reservada de 56 consultas](acceptance.jsonl) se preparó después de congelar el motor. Las preguntas cubren selección de evidencias, filtros, comparaciones, demos, reorganización, contexto y peticiones que deben conservar la vista. El [manifiesto](acceptance-manifest.json) registra los hashes de las entradas de ambos evaluadores. Al recuperarse el servicio, Qwen4 obtuvo 55/56 y la versión congelada 46/56 en la primera comparación emparejada. Qwen4 conservó la vista en 8 de 8 peticiones fuera de alcance y la consola lo hizo en 5 de 8. Los fallos revisados pasan a ser regresión.

El [conjunto de 60 consultas de visitantes](visitor.jsonl) se preparó para comprobar una segunda versión congelada. El [manifiesto](visitor-manifest.json) identifica esa versión. La consola resolvió 43/60 completas y 7 parciales en la primera medición. Qwen4 resolvió 59/60. Las medianas observadas fueron de 3.1 ms para ranking y planificación local en Node.js y 398 ms para la solicitud SSE remota. La versión actual obtiene 60/60 después del diagnóstico. Sigue abierta la diferencia observada al evaluar consultas nuevas.

## Puntuación de candidatas con evidencia del tema y de la acción

En las primeras comparaciones de las dos muestras anteriores hubo 27 resultados locales fuera de la categoría completa. El índice recuperó retrospectivamente una acción válida entre las tres primeras para 23 de esos resultados y entre las doce primeras para 26. Los puntajes de la consulta completa podían favorecer una comparación ante una petición de filtrado o la explicación de un caso cuando el usuario quería probar una demo.

Para probar una segunda puntuación tomamos [80 preguntas bilingües sintéticas](natural.jsonl) generadas por Qwen4 a partir de las acciones documentadas. Se descartaron cinco pares con formulaciones ambiguas o que pedían otro efecto antes de medir. El primer resultado fue 69/80 para la consola y 80/80 para Qwen4. La variante que puntúa el tema y la operación en fragmentos separados también obtuvo 69/80 y mantuvo 7/12 abstenciones, así que queda como experimento del evaluador. Se puede probar con `--public-view-reranking`.

El cambio que se publica exige distinguir filtrado de comparación cuando se conoce la tecnología, y da prioridad a una comparación explícita con dos casos identificados. Amplía el reconocimiento de escrituras externas y de solicitudes de datos privados en un caso. Tras revisar los fallos, la consola obtiene 80/80 y conserva la vista en las 12 consultas fuera de alcance del conjunto. El resultado de regresión acumulado es 574/574. La primera medición sigue siendo la evidencia sobre consultas nuevas de esa iteración.

## Alcance de una petición con más de una cláusula

El conjunto [ordered](ordered.jsonl) reúne 24 pares que comparten vocabulario, como filtrar un catálogo frente a compararlo o abrir el laboratorio frente a ejecutar una demo. La primera versión completó 30/48 y Qwen4 completó 48/48. La recuperación con representaciones separadas para el comienzo y el final de la frase también completó 30/48 y perdió cuatro aciertos en las regresiones anteriores. Se puede repetir como experimento con `--ordered-segments`.

El ajuste publicado conserva la parte afirmativa cuando otra cláusula descarta o pospone una acción explícitamente. El texto resultante pasa al mismo motor de embeddings. La interfaz conserva la consulta original. Con las correcciones de alcance y de catálogo, la consola llega a 48/48 en esta prueba. Los diez conjuntos de regresión suman 622/622 y los 26 casos de composición pasan.

La muestra [mixed](mixed.jsonl) se reservó para medir el alcance de cláusulas con 52 preguntas distintas. En la primera corrida, la versión sin ese ajuste obtuvo 42/52, la consola que lo llevaba obtuvo 43/52 y Qwen4 obtuvo 52/52. La consola conservó la vista en 7 de las 8 peticiones fuera de alcance. Una iteración posterior revisó los fallos y por eso el conjunto se conserva como regresión, con las primeras predicciones archivadas.

## Qué hacer con un proyecto, un tema o una tecnología

La consola comprueba si la acción recuperada encaja con el elemento que nombró el visitante. Una petición para leer un caso identificado abre su ficha. Una petición para ver trabajo que utiliza una tecnología filtra el índice. Una pregunta sobre un área como backend abre las contribuciones y los casos asociados al área. Las menciones a temas se resuelven con el catálogo actual y conservan el orden, las exclusiones y las restricciones de disponibilidad de la consulta.

La muestra [situations](situations.jsonl) contiene 64 preguntas redactadas después de aplicar la primera versión de la selección por entidades. En la comparación inicial, esa versión resolvió 49/64 y Qwen4 resolvió 62/64. El encoder multilingüe E5 cuantizado resolvió 52/64 por sí solo, con 1/6 abstenciones, y una combinación que conservaba las decisiones locales respaldadas obtuvo 51/64 con 4/6 abstenciones. El modelo contextual de esa prueba ocupa 118 MB. Queda como experimento fuera del navegador.

La versión actual, ajustada después de ver las respuestas de la primera corrida, completa 64/64 en este conjunto y 738/738 consultas de regresión. Esa medición ayuda a preservar el comportamiento al seguir iterando; la diferencia de la primera corrida en preguntas nuevas sigue abierta.

```sh
node scripts/benchmark-contextual-embeddings.mjs --model-dir /ruta/al/modelo/e5 \
  --split situations --out /tmp/portfolio-contextual-situations.json
```

## Filtros de varias tecnologías

El catálogo usa las tecnologías de cada proyecto para calcular la intersección o la unión solicitada. «React y Python» muestra el caso que reúne ambas. «React o Python» muestra los tres casos que incluyen al menos una. «RAG y Laravel» muestra un resultado vacío con el acceso al catálogo completo.

La consola pasó los seis casos nuevos del contrato de acciones y Qwen4 pasó tres con el mismo esquema. Se verificaron por separado los 153 pares posibles de tecnologías publicadas, con dos modos de filtrado en dos idiomas. Las 612 combinaciones produjeron el conjunto de proyectos esperado. Estas comprobaciones usan cuatro plantillas y miden la composición de filtros.

También se evaluó un [Model2Vec destilado de multilingual-e5-small](https://huggingface.co/cnmoro/multilingual-e5-small-distilled-16m/tree/813d48d449f24bb69be047693d48eb8a680239c6). Su puntuación aislada fue 40/64 en `situations` y la versión combinada obtuvo 63/64 frente a 64/64 del motor local en el mismo conjunto de regresión. La combinación perdió una abstención correcta en `scope`. Se conserva como experimento del evaluador. El navegador sigue descargando el mismo archivo de 4.33 MB.

```sh
node scripts/benchmark-intents.mjs --split situations --model2vec-dir /ruta/al/modelo2vec \
  --out /tmp/portfolio-model2vec-situations.json
```

## Refinar o comparar los casos visibles

La consulta «de esos, deja solo los que usan React» filtra la lista que muestra la página. La vista cuenta cuántos casos quedan de esa selección. «Compara estos casos» conserva los participantes y su orden. Con cero o un caso la consola conserva la vista y ofrece abrir el catálogo. El botón «Ver todos» amplía lo que puede referenciar el siguiente comando. Una consulta sin referencia a la lista actual puede iniciar un filtro sobre todo el catálogo.

Las [ocho conversaciones nuevas](followups.jsonl) evalúan 27 turnos. Ambos motores reciben el resultado de su propia acción anterior. En la primera corrida, la consola local completó 4 conversaciones y 19 turnos. Qwen4 completó 2 conversaciones y 12 turnos bajo el mismo contrato de acciones. Después del diagnóstico, la consola pasa las 8 conversaciones y los 27 turnos como regresión. Esto mide seguimiento de selecciones y comparaciones; la evaluación general de preguntas nuevas sigue abierta.

## Combinar un área con un filtro de tecnología

Una consulta como «proyectos de IA con TypeScript» exige coincidencia con el área y con el stack. El contrato también admite varias tecnologías con conjunción o disyunción dentro de un área. La cabecera de Proyectos muestra ambas condiciones. Si la combinación queda vacía, el visitante puede volver al catálogo desde la misma vista. Se verificaron 144 combinaciones generadas a partir de cuatro áreas y 18 tecnologías, en ambos idiomas. Pasaron los 42 contratos de composición, las ocho conversaciones y las 738 consultas de regresión.

## Recuperación experimental por familias de acciones

Se entrenó una proyección de 64 dimensiones que acerca ejemplos de familias como abrir una sección, filtrar o leer un caso. El experimento combina las similitudes de familia y de acción completa. Usa el mismo archivo de pesos y queda en el evaluador. En las [64 preguntas reservadas](generalization.jsonl), el motor de producción obtuvo 47/64, la variante 49/64 y Qwen4 62/64. La variante mantuvo 3/6 rechazos correctos en ese conjunto y perdió una abstención en la regresión `mixed`. El resultado reservado se conserva como tal.

```sh
node scripts/export-intent-vectors.mjs --family /tmp/portfolio-families.json
python scripts/train-intent-projection.py /tmp/portfolio-families.json /tmp/portfolio-family-projection.json --steps 800 --mix .55
node scripts/benchmark-intents.mjs --split generalization --family-projection /tmp/portfolio-family-projection.json
```

El empaquetador comprueba ahora los ejemplos contra todos los archivos de evaluación, incluidos los turnos de las conversaciones, y conserva los ejemplos adicionales anteriores al ampliar un índice.

Un segundo ordenamiento experimental combinó similitud de embeddings por acción y coincidencias léxicas. En contraste, su variante más activa obtuvo 60/76 y clasificó correctamente 9/10 solicitudes fuera de alcance. La versión publicada conserva 10/10. El candidato reforzado con ejemplos de otros dominios llegó a 54/76, conservó los aciertos de los conjuntos anteriores y rechazó 284/286 consultas en una muestra externa. Sigue como experimento fuera del navegador. [Datos de validación de CLINC150](https://github.com/clinc/oos-eval/blob/828f8093932c8fe6ca7936c3d2e52903b1c523de/data/data_full.json)

El generador de pares produce ejemplos con vocabulario deliberadamente parecido, pero una acción distinta. Por ejemplo, una consulta pide el caso de una empresa y la otra, el experimento del mismo tema. Se generaron 544 pares ES/EN. La prueba del ajuste aumentó el peso de esos pares negativos, pero la mejor variante en desarrollo conservó la proyección actual y amplió solo el corpus. Reemplazar el índice entero dio 62/76 en contraste y redujo los aciertos de los conjuntos anteriores. La versión publicada conserva las decisiones respaldadas y emplea el corpus ampliado como segunda pasada. Para probar un índice candidato sin reemplazar el archivo usado por el sitio:

```sh
node scripts/generate-intent-contrasts.mjs \
  --endpoint "$QWEN_CHAT_URL" --out /tmp/portfolio-teacher-contrasts
node scripts/train-intent-projection.py /tmp/portfolio-vectors.json /tmp/portfolio-projection.json \
  --contrasts-dir /tmp/portfolio-teacher-contrasts
node scripts/benchmark-intents.mjs --split dev --retrieval-index /tmp/portfolio-candidate.json
```

Empaqueta primero los ejemplos de contraste junto a las otras paráfrasis, exporta los vectores desde ese índice provisional y vuelve a empaquetarlo con la proyección obtenida. Para probar la segunda pasada con una proyección compartida, `pack-intent-retrieval.mjs --base-index` conserva los ejemplos y la proyección del índice base y adjunta las frases nuevas. Ninguna partición de evaluación se envía al generador de entrenamiento.

## Límites de las herramientas y filtros de exclusión

El motor recupera operaciones y sus argumentos sobre el catálogo público. El filtro de proyectos puede exigir todas las tecnologías, aceptar cualquiera y excluir las que indique el visitante. El planificador aplica esas condiciones a los datos del sitio. También puede acotar la selección ya visible y muestra el filtro activo aun cuando no encuentre proyectos. Por ejemplo, «Muéstrame los proyectos con React sin Python» abre el portafolio como único resultado.

La [muestra de límites](boundary.jsonl) contiene 18 pares con vocabulario parecido. En la primera comparación, la versión local resolvió 31/36 y conservó la vista en 16/18 peticiones fuera de alcance. Qwen4 obtuvo 36/36 y 18/18. Después de revisar esos errores, la consola rechaza las solicitudes de agenda o despliegue de la prueba y ofrece acceso a la sección pertinente cuando existe. La regresión local pasa a 33/36 y 18/18. Las tres diferencias pendientes son una pregunta de dominio técnico y dos formulaciones para abrir contacto o el caso del propio portafolio.

Dos pasadas de Qwen4 revisaron 189 ejemplos de entrenamiento etiquetados como rechazo. Coincidieron en nueve posibles errores y la revisión manual confirmó siete peticiones válidas, entre ellas una comparación entre KENDUIT y Urbania. El índice desplegado elimina esos siete ejemplos negativos. La limpieza conservó los resultados agregados de la muestra nueva y de las regresiones. Las 738 consultas de regresión, las 46 pruebas de composición y las ocho conversaciones pasan con el índice actualizado. La auditoría se ejecuta fuera del navegador. El índice y los embeddings siguen resolviendo las consultas en el dispositivo.

```sh
node scripts/audit-reject-examples.mjs --endpoint "$QWEN_CHAT_URL" \
  --audit /tmp/portfolio-reject-votes.json --out /tmp/portfolio-candidate.json
node scripts/benchmark-intents.mjs --split boundary --out /tmp/portfolio-boundary.json
node scripts/benchmark-composition.mjs --out /tmp/portfolio-composition.json
```

En la comparación de composición, el motor local resolvió las 46 pruebas y Qwen4 resolvió 25 con el mismo contrato de acciones. Los dos resolvieron las cuatro pruebas nuevas de exclusión. La suite incluye casos revisados durante el desarrollo de la consola. La comparación de generalización reservada sigue en 47/64 local frente a 62/64 de Qwen4.

## Navegación a una contribución concreta

Las fichas de KENDUIT tienen un identificador, una descripción pública y su propio destino. El motor puede resolver el proyecto y la contribución por separado. Una pregunta sobre reservas, despliegues o la galería abre el caso y resalta la ficha correspondiente. Las peticiones de comparar casos o abrir una demo conservan su acción propia. Para «¿Qué fallos del carrito resolviste en KENDUIT?», la respuesta breve acompaña a la ficha de checkout. La prueba comprueba también que pedir el contrato del cliente conserva la vista y ofrece abrir el caso público.

Tras revisar los errores de límites, las solicitudes para acceder al calendario o la sesión de otro navegador y consultar acuerdos privados se resuelven sin ejecutar una navegación. El conjunto `boundary` queda en 34/36 resultados completos, dos parciales y 18/18 abstenciones. La reejecución de `generalization` queda en 50/64 resultados completos y 6/6 abstenciones. La primera medición del conjunto reservado sigue en 47/64 para la consola local y 62/64 para Qwen4. Las tres abstenciones recuperadas de ese conjunto corresponden al diagnóstico posterior.

También se volvió a evaluar el reordenamiento que separa tema y acción, usando el catálogo de vistas públicas. Sus resultados quedaron iguales en `boundary`, `generalization` y `situations` con la versión previa. La navegación a contribuciones añade destinos sobre los datos publicados del portafolio.

El motor local completó las 51 pruebas de composición y los 64 turnos. Qwen4 completó 32 pruebas y 38 turnos usando el mismo planificador y el catálogo de destinos. En las cinco pruebas incorporadas para contribuciones, el motor local obtuvo 5/5 y Qwen4 obtuvo 4/5. La emulación de iPhone 13 en Chromium comprobó los cuatro destinos, el recorrido de vuelta desde Experiencia y la abstención para el contrato. Se ejecutó en la vista previa por Cloudflare sin WebGPU y con una sola descarga de embeddings.

## Consultas que describen lo que quieren ver

La [muestra indirecta](indirect.jsonl) se preparó antes de generar nuevos ejemplos. Incluye 18 pares ES/EN sobre evidencias de trabajo, navegación, filtros y operaciones que el sitio no puede ejecutar. La versión congelada completó 23/36 y Qwen4 30/36. El modelo local conservó la vista en 2/6 peticiones fuera de alcance y Qwen4 en 6/6.

El índice tiene una colección de 535 formulaciones adicionales en 15 acciones, generadas fuera del navegador a partir de las descripciones del catálogo. Se revisaron muestras de los grupos y se descartaron tres formulaciones dudosas y el lote de rechazos. El motor calcula ese índice cuando la búsqueda ordinaria devuelve una coincidencia por debajo del umbral de ejecución. Para navegar, el nuevo resultado tiene que superar la similitud anterior y confirmar la acción o coincidir con su familia con margen suficiente. Los dos índices comparten los mismos pesos y la misma proyección.

La colección por sí sola elevó de 50 a 54 los resultados completos de `generalization` tras el diagnóstico anterior. No modificó el resultado de la muestra indirecta en su primera evaluación. Tras revisar los fallos, las peticiones que describen RAG como recuperación de pasajes pueden activar el filtro de proyectos, mientras que pedir una demo abre el simulador. Las solicitudes de enviar invitaciones, buscar en un buzón privado o cargar lo guardado en otro equipo conservan la vista. El resultado de regresión es 30/36 en `indirect`, con 6/6 abstenciones, y 55/64 en `generalization`. La primera comparación de cada muestra sigue disponible para medir la generalización sin ajustes.

```sh
node scripts/benchmark-intents.mjs --split indirect \
  --chat-url "$QWEN_CHAT_URL" --out /tmp/portfolio-indirect.json
node scripts/pack-intent-retrieval.mjs --recovery --base-index src/engine/retrievalIndex.json \
  --examples-dir /tmp/portfolio-reviewed --projection /tmp/portfolio-projection.json \
  --out /tmp/portfolio-recovery-candidate.json
```

La versión publicada pasó las 738 consultas de regresión, 51 pruebas de composición y ocho conversaciones. En Chromium con emulación de iPhone 13, se verificaron el salto al caso recomendado, el filtro de RAG, la demo y la petición de agenda por el túnel de Cloudflare. Una consulta que activó la búsqueda adicional tardó 179 ms desde el inicio de la interacción automatizada hasta la navegación, con los embeddings cargados. El tamaño de los pesos sigue en 4.33 MB. Esta medición es de la emulación, con la latencia de la interacción de Playwright incluida.

## Elección entre una recomendación y el catálogo

El catálogo de acciones distingue abrir todos los casos, recomendar uno y leer la ficha de este mismo sitio. En una petición con dos cláusulas, la consola deja para después el contenido que el visitante afirma que leerá más tarde. También reconoce solicitudes de buscar en un buzón o enviar un mensaje en nombre del visitante. Conserva la vista y ofrece abrir Contacto para copiar el correo.

La primera comparación de [requested-view](requested-view.jsonl) fue de 23/36 efectos completos en local y 34/36 en Qwen4. Después de revisar los fallos, la consola obtiene 36/36 en esa misma muestra, 35/36 en `indirect` y 63/64 en `generalization`. Se mantienen las 738 consultas de regresión, las 51 pruebas de composición y las ocho conversaciones.

La nueva [muestra reservada](visitor-goals.jsonl) se midió contra una versión congelada de estos cambios. La consola obtuvo 20/32 resultados completos, cuatro parciales y ocho incorrectos. Qwen4 obtuvo 31/32. En los seis casos con operaciones fuera de alcance, el motor local abrió una vista en los seis y Qwen4 conservó la actual en los seis. Los resultados por consulta dejan identificadas las familias pendientes para la siguiente iteración.

## Recuperación de límites de agenda, correo y sesión

El motor usa los mismos embeddings para comparar una petición con ejemplos de operaciones externas y con acciones públicas del mismo tema. Cada grupo contiene pares como pedir que la consola envíe una cita y pedir el correo para gestionarla. Si una navegación candidata es débil, dos ejemplos cercanos de la operación externa y una ventaja frente a la acción pública permiten conservar la vista y ofrecer una alternativa. Una decisión compuesta o una coincidencia fuerte conserva su curso. Los ejemplos se codifican en el navegador y no requieren descargar otros pesos.

Después de revisar `visitor-goals`, la consola pasa de 20/32 a 26/32 y de 0/6 a 6/6 abstenciones. En ese conjunto, la recuperación por pares aporta cinco de los seis cambios. El restante corresponde a aclarar la condición de invitaciones enviadas en nombre del visitante. Las 738 consultas de regresión, 51 pruebas de composición y ocho conversaciones siguen pasando.

En [36 consultas nuevas de alcance](capability.jsonl), la configuración con recuperación por pares obtuvo 27/36 y conservó la vista en 14/18 solicitudes fuera de alcance. En la misma ejecución, desactivar la recuperación por pares dio 25/36 y 12/18. Qwen4 dio 36/36 y 18/18. Por Cloudflare, una emulación de iPhone sin WebGPU comprobó que las peticiones de recuperar una selección de otro equipo, leer un correo ajeno o gestionar una invitación conservan la página, y que pulsar la alternativa abre Contacto. El navegador solo descargó los pesos existentes de 4.33 MB.

```sh
node scripts/benchmark-intents.mjs --split capability --without-capability-scope \
  --chat-url "$QWEN_CHAT_URL" --out /tmp/portfolio-capability.json
```

## Acciones desde la respuesta y solicitudes de reenvío

En una selección de proyectos, el panel de respuesta permite abrir la comparación de los resultados que están a la vista. Desde el caso recomendado se puede comparar con KENDUIT. Al abrir una contribución específica, la respuesta enseña esa ficha y enlaza la demo cuando corresponde. Checkout abre la demo de API idempotente y despliegues la de balanceo. Los botones ejecutan el mismo plan que una consulta escrita cuyo significado ya se conoce.

La recuperación de solicitudes externas examina ahora los dos pares de ejemplos más cercanos cuando el ranking tentativo apunta a Contacto. Esa comprobación distingue la búsqueda de un medio de contacto de la solicitud de reenviar el portafolio. Después de revisar otros errores de la misma muestra, también se resuelven la consulta por el proceso de compra de KENDUIT, la reapertura del catálogo y la solicitud de recomendación. `capability` queda en 36/36 tras el diagnóstico. Su primera comparación, distinta de esta regresión, se conserva en el registro.

En la primera comparación de [job-visit](job-visit.jsonl), con 36 consultas bilingües nuevas, la consola obtuvo 21/36 y Qwen4 36/36. La consola conservó la vista en 5/8 peticiones fuera de alcance. Los resultados identifican preguntas técnicas formuladas mediante el contexto de trabajo y operaciones externas expresadas con verbos indirectos como ejemplos pendientes.

## Evidencias técnicas y composición de paneles

El motor ahora comprueba las dos direcciones al vincular el tema y la acción. Puede localizar primero la petición y buscar un tema separado, o localizar el tema primero y buscar un verbo o intención fuera del mismo fragmento. También vincula secciones a sus indicaciones de panel, conserva el caso cuando se solicitan recibos privados de un cliente y distingue la ficha del propio portafolio de su laboratorio.

Después de revisar `job-visit`, la consola cumple las 36 acciones de esa muestra. La primera comparación queda en 21/36 local y 36/36 para Qwen4. En [24 preguntas nuevas](recruiter-paths.jsonl), la consola completó 18 y Qwen4 completó 23. Ambos motores conservaron la vista en las ocho peticiones fuera de alcance. Los errores restantes del motor local se concentran en recomendaciones, experiencia de frontend, contacto indirecto y en elegir la ficha o la demo correcta.

Tras revisar esos fallos, la consola completó 24/24 en `recruiter-paths`. Los cambios fueron: spans anidados en `matchesView` (un span contenido en otro ya no se excluye), sujetos de frontend faltantes ("interfaces", "the parts the user actually sees"), sujetos y peticiones de la vista del portafolio ("la página que estoy viendo ahora", "donde cuentas cómo hiciste"), el cue "ejercicio" en labCues y "an opening" en hiringCues. Las 738 consultas de regresión, 51 pruebas de composición y ocho conversaciones siguen pasando. La primera medición de 18/24 se conserva como evidencia sobre consultas nuevas de esa iteración.

```sh
node scripts/benchmark-intents.mjs --split recruiter-paths \
  --chat-url "$QWEN_CHAT_URL" --out /tmp/portfolio-recruiter-paths.json
```

## Verificación de la ficha interactiva

Los botones del caso de estudio ejecutan el motor de embeddings mediante el mismo hook que usa la consola. En emulación de iPhone sin WebGPU se comprobó, en ambos idiomas, que pulsar por primera vez descarga solo el archivo de embeddings de 4.33 MB, que el ejemplo de agenda conserva la vista, que el filtro «React sin Python» deja un caso y que la pregunta sobre checkout abre la contribución. La metodología se puede abrir dentro de la ficha.

La primera comparación de [portfolio-navigation](portfolio-navigation.jsonl) dio 23/36 completos en local y 35/36 para Qwen4. La abstención fue 6/8 y 8/8 respectivamente. Tras revisar la muestra, los cambios distinguen abrir el catálogo de pruebas, ejecutar una demo de pagos y comparar dos proyectos nombrados cuando la relación aparece entre ellos. La misma muestra pasa 36/36 como regresión.

En [interview-flow](interview-flow.jsonl), una muestra nueva que incluye contexto, orden de secciones y paneles, la consola obtuvo 16/24 resultados completos y uno parcial. Qwen4 obtuvo 23/24. La abstención local fue 3/4 frente a 4/4. Los resultados por consulta indican los fallos restantes de dominio técnico, frontend, recomendación, demo de pagos, recorrido y delegación de correo.

## Recorridos ordenados y delegación

El planificador de herramientas vincula cada sección a su posición cuando la consulta identifica tres paradas y contiene conectores de transición y cierre. «Quisiera empezar con las fichas, luego recorrer el historial laboral y al final ver dónde escribirte» abre Proyectos, Experiencia y Contacto en ese orden. La misma ruta sigue disponible tras abstenerse ante una solicitud de enviar un mensaje por cuenta del visitante.

Después de revisar `interview-flow`, la consola local obtiene 24/24 resultados completos y 4/4 abstenciones en esa misma muestra. En las [30 consultas nuevas de interaction-routes](interaction-routes.jsonl) obtuvo 20/30 resultados completos, dos parciales y ocho erróneos. Qwen4 obtuvo 30/30. La abstención local fue de 5/6 y la de Qwen4 de 6/6.

En la recuperación diagnóstica, la acción esperada aparece entre las cinco primeras en 26/30 consultas. Entre los diez fallos o parciales de producción, aparece entre las cinco primeras en seis. Los dos recorridos parciales recuperan primero la acción correcta y omiten una parada. Este análisis separa los fallos de selección de los de extracción de argumentos.

## Preguntas de una sola intención

El motor vincula preguntas breves con acciones del sitio. Una pregunta por LinkedIn, GitHub o el correo abre Contacto y resalta ese dato. Mencionar GitHub Actions no activa el enlace al perfil de GitHub. Pedir el enlace para compartirlo y pedir que el sitio se encargue de enviarlo tienen efectos diferentes. En el segundo caso, la consola conserva la vista y ofrece Contacto.

En las [56 preguntas simples](simple-queries.jsonl), la primera comparación dio 41/56 resultados completos en local y 54/56 para Qwen4. Tras revisar los fallos, el motor local obtiene 56/56. Las [32 preguntas breves](quick-queries.jsonl), preparadas después de ese ajuste, dieron 24/32 completas y tres parciales para el motor local. Qwen4 dio 31/32 completas y una parcial. Después de revisar ese segundo conjunto, la consola obtiene 32/32. Las primeras mediciones quedan archivadas y las dos muestras se conservan como regresión.

Las consultas que piden varias acciones siguen cubiertas por las pruebas de composición y seguimiento. Las nuevas comparaciones priorizarán preguntas simples sobre el trabajo, las tecnologías, el contacto y las demos.

En [career-facts](career-facts.jsonl), la comparación inicial dio 6/28 resultados completos en local y 27/28 para Qwen4. El sitio ahora puede abrir una ficha concreta de Experiencia, desplegar sus responsabilidades o llevar directamente a Formación. Después del diagnóstico, la misma muestra pasa 28/28 y 4/4 abstenciones. En las [24 consultas reservadas de public-profile](public-profile.jsonl), la consola obtuvo 15 resultados completos y seis parciales, frente a 23 completos de Qwen4. La abstención fue 3/4 frente a 4/4. Las diferencias se concentran en formulaciones sobre estudios, puestos y datos de terceros.

Una consulta simple también puede iniciar un recorrido. «¿Qué tecnologías usas más?» abre proyectos ordenados por relevancia, y **Siguiente** conserva la consulta y abre el índice de tecnologías con TypeScript y Python al frente. Las preguntas de IA o trabajo para clientes ofrecen acceso directo a una muestra interactiva, una contribución concreta o una medición. El evaluador de intenciones mide la selección de acciones y sus argumentos. La comprobación del recorrido, los botones y las muestras se hace en el navegador.

Tras ajustar el reconocimiento de cargos, fechas, estudios y peticiones de datos de terceros, `public-profile` pasa 24/24. La siguiente muestra, [recruiter-first-look](recruiter-first-look.jsonl), dio 22/36 completas y 6/8 abstenciones en local, frente a 32/36 y 7/8 para Qwen4. Después de revisar la confusión entre puestos y proyectos, la selección del correo público y las solicitudes de modificar calendarios, el conjunto pasa 36/36 y 8/8 como regresión. Las primeras mediciones se conservan en [el registro por consulta](retrieval-results.json).

La consola presenta los enlaces de evidencia de los proyectos seleccionados por el plan. Las fichas declaran sus propios destinos. El recorrido de Urbi abre una recreación con datos de ejemplo, controles de reproducción y pseudocódigo por etapa. La animación funciona por su cuenta y la consola usa el modelo local al interpretar una consulta.

La primera medición de [recruiter-free-text](recruiter-free-text.jsonl) dio 22/32 efectos completos en local, seis parciales y cuatro erróneos. Qwen4 obtuvo 32/32 con el mismo planificador. La abstención fue 7/8 y 8/8, respectivamente. En cinco de los diez fallos locales, el diagnóstico recuperó una acción válida entre las seis primeras. En los otros cinco, el índice ampliado carecía de ejemplos para el destino preciso.

El nuevo catálogo contiene 133 formulaciones revisadas para siete acciones de detalle. Se generaron a partir de las descripciones de puestos, formación y canales públicos de contacto, y se excluyeron coincidencias textuales con los conjuntos de evaluación. Añadirlas al índice general dio 23/32 y perdió resultados de regresión en `verification` y `scope`. Abrir el catálogo separado solo cuando la consola ya resolvió Contacto o Experiencia dio 25/32 con tres parciales y cuatro fallos. Dos peticiones abren ahora el correo público en lugar de Contacto genérico y una enfoca el puesto en KENDUIT en lugar de Experiencia genérica. La abstención en esta iteración fue de 7/8. El catálogo añadió 9.6 kB antes de compresión y el archivo de pesos conservó su tamaño.

La consola usa el nombre publicado de la carrera como evidencia, distingue una lista completa de proyectos de un historial laboral y exige evidencia del canal al sugerir un perfil de LinkedIn o GitHub. Tras revisar los fallos, la muestra `recruiter-free-text` pasa 32/32, con 8/8 solicitudes fuera de alcance que conservan la vista. Las 738 regresiones siguen pasando.

En una nueva muestra reservada, [interview-practice](interview-practice.jsonl), el motor local obtuvo 24/36 efectos completos y dos parciales. Qwen4 obtuvo 34/36. La abstención local fue 7/8 frente a 8/8. Se conservaron las predicciones por consulta para separar fallos de selección, falta de evidencia para identificar un destino y solicitudes fuera de alcance. Qwen4 se abstuvo incorrectamente en dos peticiones para abrir el caso de estudio del propio portafolio.

## Acuerdo entre dos representaciones

Se comparó el ranking del vector original con el de su proyección usando el mismo encoder local. La combinación amplia obtuvo 27/36 en `interview-practice`, pero también cambió navegaciones que ya eran correctas. La variante publicada solo interviene en dos situaciones. Puede afinar una sección de contacto o experiencia que ya superó el umbral de ejecución, o recuperar una acción directa cuando la mejor hipótesis era una comparación contextual débil. Exige que ambos rankings respalden el mismo destino y conserva las restricciones de canal público.

La variante publicada usa hasta doce ejemplos por acción y prepara los rankings auxiliares la primera vez que son necesarios. Obtuvo 26/36 en la muestra revisada y conserva las 738 regresiones. Los dos aciertos añadidos abren el puesto en Urbania y el perfil de LinkedIn. En [28 consultas nuevas](evidence-retrieval.jsonl), activar y desactivar la variante dio 24/28 efectos completos. Qwen4 obtuvo 28/28 y conservó la vista en 8/8 peticiones fuera de alcance, frente a 7/8 en local.

Tres corridas alternadas en Node.js sobre las 28 preguntas nuevas midieron medianas de 4.6 ms sin el acuerdo y 4.4 ms con él. El percentil 95 pasó de 12.6 a 33.0 ms. Esta medición incluye recuperación y planificación, y excluye la descarga de los pesos y el renderizado. La prueba de navegador en emulación de iPhone verificó el puesto de Urbania, el foco en LinkedIn y la conservación de la vista al pedir calificaciones privadas.

```sh
node scripts/benchmark-intents.mjs --split interview-practice --embedding-agreement --agreement-examples 12
node scripts/benchmark-intents.mjs --split evidence-retrieval --without-embedding-agreement
```

## Evidencia visible y datos privados

La consola puede abrir el chat de ejemplo de Urbi directamente en el fragmento que respalda su respuesta. También compara peticiones de importes privados con peticiones de contribuciones o resultados públicos, incluso si la primera acción sugerida tiene una similitud alta. Tras revisar la muestra `evidence-retrieval`, la regresión local pasa 28/28 con 8/8 abstenciones. La prueba en emulación de iPhone verificó la fuente desplegada, la reproducción del recorrido y que la vista se conserva al pedir cuánto pagó un cliente concreto.

En la primera comparación de [public-evidence-boundaries](public-evidence-boundaries.jsonl), el motor local obtuvo 17/24 completos y un parcial, frente a 22/24 de Qwen4. La vista se conservó en 6/12 solicitudes fuera de alcance en local y 12/12 con Qwen4. Después de revisar los fallos, el motor verifica el tipo de dato pedido y distingue quién enviaría un mensaje. El conjunto pasa 24/24, con 12/12 abstenciones. La regresión `capability` vuelve a 36/36 tras reconocer solicitudes de recuperar el orden de un catálogo de otro dispositivo.

La [primera muestra de visitantes](visitor-bilingual-check.jsonl) obtuvo 15/24 completos y tres parciales en local, frente a 24/24 de Qwen4. La vista se conservó en 4/6 y 6/6 solicitudes fuera de alcance, respectivamente. Entre las nueve consultas con un resultado local parcial o incorrecto, la acción adecuada aparece entre las dos primeras propuestas del diagnóstico en seis consultas. El ranking diagnóstico se mide antes del planificador y del filtrado de capacidades.

El catálogo enlaza cada puesto con su proyecto público. Cuando la pregunta menciona el empleador y el ranking duda entre ambas fichas, un índice de responsabilidades y fechas puede llevar a Experiencia si la evidencia para el puesto supera a la del proyecto. El recorrido desde Experiencia usa el mismo vínculo para abrir el caso. Esto recuperó dos consultas sobre KENDUIT y elevó la muestra revisada a 17/24. Las 738 regresiones pasan.

En la primera [muestra de puestos y proyectos](employer-case-contrast.jsonl), la consola obtuvo 15/20 efectos completos y uno parcial frente a 20/20 de Qwen4. La vista se conservó en 3/4 y 4/4 solicitudes fuera de alcance. La emulación de iPhone verificó la apertura de responsabilidades en KENDUIT, el enlace al caso y la navegación directa al aporte de checkout.

Cuando los embeddings identifican a un solo empleador, un segundo ranking puede comparar la consulta y los ejemplos después de retirar ese nombre. El ranking completo debe respaldar el puesto, y el texto restante debe acercarse más a una pregunta sobre empleo que a una petición para abrir proyectos. La variante publicada conserva las aperturas concretas de casos y los rechazos del ranking principal. En la muestra revisada obtiene 17/20, con dos aciertos adicionales sobre Urbania y Fiverr.

En [18 consultas adicionales](role-and-evidence.jsonl), la primera variante obtuvo 11/18 frente a 18/18 de Qwen4. La diferencia frente a la consola anterior fue una consulta de nómina que cambió de una abstención a un puesto. Al preservar los rechazos, la versión publicada recupera el resultado de la consola anterior de 12/18 y 2/4 abstenciones. Este conjunto no muestra una mejora general de precisión. El mismo encoder se usa en ambos rankings.

```sh
node scripts/benchmark-intents.mjs --split employer-case-contrast --employer-residual
node scripts/benchmark-intents.mjs --split role-and-evidence --without-employer-residual
```

## Diagnóstico del encoder y selección de puestos

El ranking de puestos ahora puede recuperar una consulta que apuntaba a un proyecto, un resumen de tecnologías o un recorrido automático. Requiere un solo empleador identificado, un margen fuerte a favor del puesto y una segunda comprobación sobre el texto una vez retirado el nombre de la empresa. Conserva los rechazos. En la regresión `role-and-evidence` pasa de 12/18 a 16/18. Los dos casos pendientes piden recibos de sueldo o responder a un hilo de correo ajeno. Qwen4 obtuvo 18/18 en la primera comparación. Las 738 regresiones y las pruebas de composición conservan su resultado.

Se midió E5 cuantizado en CPU fuera del sitio. El modelo ONNX local pesa 118.3 MB. Se usaron los mismos textos de referencia y se contó en qué posición aparecía una acción con el efecto pedido. El cálculo se hizo sobre las listas de candidatos sin las reglas de navegación.

| Conjunto | Entre los tres primeros, local / E5 | Entre los doce primeros, local / E5 | Efecto completo, consola / E5 solo |
| --- | --- | --- | --- |
| `role-and-evidence` | 15/18 y 16/18 | 17/18 y 16/18 | 16/18 y 13/18 |
| `visitor-bilingual-check` | 17/24 y 21/24 | 21/24 y 22/24 | 17/24 y 16/24 |
| `public-evidence-boundaries` | 18/24 y 17/24 | 22/24 y 23/24 | 24/24 y 11/24 |

En los cuatro puestos recuperados en `role-and-evidence`, la consulta aislada ya colocaba la acción correcta en el primer lugar con ambos encoders. El cambio publicado afecta cómo se elige el plan. La combinación con E5 observada fuera del sitio pasa también 16/18. E5 solo conservó la vista en 0/4 y 0/12 solicitudes privadas en los conjuntos correspondientes. Los dos experimentos de encoder quedan fuera de producción.

También se alineó la proyección local con las representaciones de E5 usando 2,233 textos del índice, sin coincidencias exactas con evaluación. Se redujeron los vectores del modelo de referencia a 64 dimensiones, se alinearon ortogonalmente con la proyección actual y se ajustó una matriz mediante regresión ridge. Las nueve combinaciones de regularización y mezcla dieron entre 85/94 y 92/94 en desarrollo frente al 94/94 publicado, y entre 25/36 y 27/36 en `interview-practice` frente a 27/36. El binario y la proyección del sitio se conservaron.

```sh
node scripts/benchmark-contextual-embeddings.mjs --model-dir "$E5_MODEL_DIR" \
  --split role-and-evidence --candidate-recall --out /tmp/portfolio-e5-recall.json
```

## Comparación con preguntas nuevas de reclutamiento

Se evaluaron 12 intenciones de una sola petición con una formulación en cada idioma en [recruiter-unseen](recruiter-unseen.jsonl). El [registro](retrieval-results.json) conserva el hash de la muestra, los hashes de los insumos locales, la referencia SSE y ambos resultados por pregunta. La primera ejecución obtuvo **15/24 efectos completos** en la consola y **22/24** con Qwen4. Hubo tres resultados parciales en local y ninguno en Qwen4. La consola mantuvo la vista en 5/6 peticiones fuera de alcance y Qwen4 en 6/6.

En aquella ejecución, la selección local ya inicializada tardó 6.4 ms de mediana en Node. La selección remota tardó 376 ms de mediana con la red incluida. La primera consulta fue de 17 ms y 1.25 s respectivamente. El cronómetro local se inicia con los pesos cargados y deja fuera la descarga y el render del navegador.

La consola compara ahora el objeto solicitado en fragmentos cortos con pares de embeddings, como un comprobante laboral frente a un comprobante de compra. Contrasta también la delegación de correo y despliegues con acciones públicas. Cuando una consulta sobre un único puesto supera claramente a un rechazo genérico tanto antes como después de retirar el nombre de la empresa, puede abrir la ficha. Si hay evidencia de información privada, prevalece el rechazo.

| Conjunto | Local antes de esta revisión | Local revisado | Primera referencia Qwen4 |
| --- | ---: | ---: | ---: |
| `role-and-evidence` | 16/18 | 18/18 | 18/18 |
| `visitor-bilingual-check` | 17/24 | 20/24 | 24/24 |
| `employer-case-contrast` | 17/20 | 18/20 | 20/20 |
| `interview-practice` | 27/36 | 29/36 | 34/36 |
| `recruiter-unseen` | 15/24 | 17/24 | 22/24 |

El último conjunto alcanza 6/6 abstenciones tras revisarlo. Quedan preguntas de recomendación, frecuencia de uso, trabajo comercial y correo de contacto. El resultado revisado mide el efecto de los cambios en una muestra conocida. Para volver a medir generalización hace falta otra muestra inédita.

```sh
node scripts/benchmark-intents.mjs --split recruiter-unseen --candidate-recall \
  --chat-url "$QWEN_CHAT_URL" --out /tmp/portfolio-recruiter-unseen.json
```

## Recuperación de vistas y segunda prueba reservada

La selección de una vista pública puede recuperar consultas débiles comprobando dos fragmentos independientes de la misma pregunta. Un fragmento aporta el tema y el otro, lo que la persona pide ver. Se comparan ambos mediante embeddings y se exige una ventaja clara sobre las otras vistas. Las peticiones fuera de alcance, los argumentos de las herramientas y los recorridos ya identificados conservan prioridad. Las vistas con un destino concreto distinguen el cargo de su ficha de proyecto, una fuente original de la explicación del RAG y la dirección de correo del índice de Contacto.

En los conjuntos ya revisados, el motor pasa de 17/24 a 24/24 en `recruiter-unseen`, de 20/24 a 23/24 en `visitor-bilingual-check`, de 18/20 a 20/20 en `employer-case-contrast` y de 29/36 a 32/36 en `interview-practice`. Conserva los 738 aciertos de regresión y las pruebas de composición y seguimiento.

Se congeló esa versión antes de preparar [30 consultas nuevas](recruiter-live-check.jsonl), 15 por idioma. La primera pasada local completó **21/30** y quedó parcial en seis. Qwen4 completó **29/30** y quedó parcial en una. Ambos conservaron la vista en las seis peticiones fuera de alcance. La selección local obtuvo una mediana de 6.5 ms en Node con los pesos cargados. El endpoint SSE obtuvo 364 ms de mediana, incluida la red. [Resultados por pregunta](retrieval-results.json)

En cinco de los nueve fallos locales, el diagnóstico ya coloca una acción con el efecto correcto entre los tres primeros candidatos. En dos de ellos la respuesta seleccionada confunde uso habitual con preferencia o abre el catálogo general ante una petición sobre IA. En contraste, la consulta en inglés que infiere los lenguajes habituales a partir de los commits encuentra esa acción en el puesto 25. La recuperación y la elección del destino requieren comprobaciones distintas.

Desactivar la comprobación de los dos fragmentos deja `recruiter-live-check` en 21/30. En los conjuntos revisados cuesta un acierto en cada uno de `recruiter-unseen`, `visitor-bilingual-check` e `interview-practice`. Esa comprobación explica tres recuperaciones concretas y su beneficio todavía no se refleja en la primera prueba reservada.

```sh
node scripts/benchmark-intents.mjs --split recruiter-live-check --candidate-recall \
  --chat-url "$QWEN_CHAT_URL" --out /tmp/portfolio-recruiter-live-check.json
```

## Acuerdo del índice principal y tercera prueba reservada

Para recuperar respuestas públicas débiles, las representaciones original y proyectada deben coincidir en su primer tema o perfil. Ambas exigen distancia respecto de su segunda opción. La aplicación exige márgenes mayores cuando el ranking original sugería abstenerse y vuelve a comprobar el alcance antes de navegar. El ranking proyectado reutiliza el índice que ya había cargado la consola. Con este cambio y sus contrastes revisados, `recruiter-live-check` pasa de 21/30 a 30/30 y `visitor-bilingual-check` de 23/24 a 24/24.

La tercera medición reservada usa [32 consultas](portfolio-visitor-reserved.jsonl), 16 por idioma. La versión congelada obtuvo **21/32** frente a **32/32** de Qwen4. La versión anterior, verificada en la misma muestra con sus insumos originales, obtuvo los mismos efectos completos, parciales e incorrectos por consulta. Antes de revisar la muestra, ambas versiones locales conservaron la vista en 5/6 peticiones fuera de alcance y Qwen4 en 6/6.

Después de revisar los casos de evidencia, la versión local alcanza **25/32** y **6/6 abstenciones**. Las preguntas por la referencia de Urbi abren el fragmento en el chat, la restauración de contexto tras un reinicio abre el panel de caché y la petición del importe de un contrato privado conserva la vista. Las 738 regresiones, la composición y los seguimientos pasan.

En el diagnóstico aislado con el mismo índice principal, los embeddings estáticos colocaron una acción con el efecto correcto entre las tres primeras en 20/32 consultas y E5 en 26/32. E5 solo produjo 18/32 efectos completos y conservó la vista en 1/6. Una combinación experimental con la consola anterior a la revisión de evidencias alcanzó 23/32 y 5/6 abstenciones. La prueba usa E5 cuantizado en CPU fuera del navegador. La ruta pública sigue usando los pesos de 4.33 MB. [Resultados por consulta y hashes](retrieval-results.json)

```sh
node scripts/benchmark-intents.mjs --split portfolio-visitor-reserved --candidate-recall \
  --chat-url "$QWEN_CHAT_URL" --out /tmp/portfolio-visitor-reserved.json
```

## Verificación del panel de evidencia

La rúbrica `case-evidence-v2` exige el panel o la muestra indicada por la acción esperada. Abrir la ficha general queda parcial cuando la persona pidió una fuente, el aporte al checkout o el benchmark de caché. El texto del tooltip queda fuera de esta comprobación. La nueva rúbrica detectó tres preguntas de regresión que abrían Urbania sin desplegar la fuente. La comparación semántica entre el asistente y lo que respalda su respuesta recuperó esas rutas, y las 738 regresiones volvieron a pasar bajo el criterio más estricto.

La primera comparación con [20 consultas reservadas](evidence-destinations.jsonl) obtuvo **14/20** en local y **17/20** con Qwen4. De las diez peticiones de evidencia específica, el motor local cumplió seis y Qwen4 cumplió ocho. La consola mantuvo la vista en 2/4 peticiones fuera de alcance y Qwen4 en 4/4. Tras la revisión, la consola obtuvo **20/20** y **4/4 abstenciones**. También obtuvo 32/32 al repetir la evaluación ya conocida de visitantes. [Primeros resultados y revisión por consulta](retrieval-results.json)

```sh
node scripts/benchmark-intents.mjs --split evidence-destinations --candidate-recall \
  --chat-url "$QWEN_CHAT_URL" --out /tmp/portfolio-evidence-destinations.json
```

## Preguntas breves dentro de un caso

La consola recupera dos acciones de seguimiento mediante embeddings. Una abre mi contribución y la otra abre el panel técnico publicado para el caso activo. El planificador resuelve el proyecto con el estado visible del navegador. Por eso una misma entrada puede reutilizar el ranking semántico y llevar a la fuente de Urbi o al benchmark de caché, según la ficha abierta. Las acciones explícitas y las peticiones fuera de alcance tienen prioridad. Si el visitante se refiere a un caso sin haberlo abierto, la consola conserva la vista y ofrece el catálogo.

En [seis conversaciones bilingües](case-followups.jsonl), la consola encadenó correctamente **19/19 turnos** con la resolución de contexto activa y **10/19** con esa misma resolución desactivada. Qwen4 produjo **16/19** acciones correctas por SSE en el mismo conjunto. Estos datos cubren seguimientos dentro de casos y no miden la paridad en preguntas nuevas de propósito general. [Resultados por turno](retrieval-results.json)

```sh
node scripts/benchmark-composition.mjs --suite case-followups \
  --chat-url "$QWEN_CHAT_URL" --out /tmp/portfolio-case-followups.json
```
