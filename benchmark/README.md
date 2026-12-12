# Benchmark de la consola bilingüe

La colección inicial reúne 376 consultas, mitad en español y mitad en inglés. Las particiones posteriores amplían la evaluación. Son consultas sintéticas de entrevista y navegación, redactadas a partir del catálogo público y de los comportamientos de la consola. No representan tráfico real. Cubren preguntas de perfil, casos técnicos, filtros, demos, comparaciones, reorganización, seguimientos con una vista previa y peticiones que la consola debe rechazar. Las preguntas sobre cifras privadas o datos ausentes tienen como etiqueta la abstención. La consola puede mostrar una sugerencia útil en esos casos. La evaluación comprueba que no navegue por su cuenta hacia una acción ajena a la pregunta.

| Partición | Consultas | Uso |
| --- | ---: | --- |
| [train.jsonl](train.jsonl) | 188 | Ejemplos permitidos para indexar, dar contexto o entrenar en una iteración posterior |
| [dev.jsonl](dev.jsonl) | 94 | Ajustes de ejemplos, umbrales o instrucciones antes de volver a evaluar |
| [test.jsonl](test.jsonl) | 94 | Comparación con las instrucciones y modelos congelados |
| [verification.jsonl](verification.jsonl) | 58 | Regresión tras revisar las consultas de verificación |
| [contrast.jsonl](contrast.jsonl) | 76 | Regresión de acciones y temas cercanos |
| [recruiter.jsonl](recruiter.jsonl) | 50 | Regresión con preguntas típicas de reclutamiento |
| [holdout.jsonl](holdout.jsonl) | 68 | Primera medición con una versión congelada y regresión posterior |
| [scope.jsonl](scope.jsonl) | 32 | Pares de solicitudes válidas y fuera del alcance de la consola |
| [acceptance.jsonl](acceptance.jsonl) | 56 | Primera comparación entre una versión congelada y Qwen4. Regresión después del diagnóstico |
| [visitor.jsonl](visitor.jsonl) | 60 | Segunda comparación entre una versión congelada y Qwen4. Regresión después del diagnóstico |
| [natural.jsonl](natural.jsonl) | 80 | Preguntas sintéticas bilingües para comparar la selección de acciones. Regresión después del diagnóstico |
| [ordered.jsonl](ordered.jsonl) | 48 | Pares que contrastan operaciones y cláusulas de exclusión |
| [mixed.jsonl](mixed.jsonl) | 52 | Primera verificación de la versión con alcance de cláusulas. Regresión después del diagnóstico |
| [situations.jsonl](situations.jsonl) | 64 | Comparación de la selección por entidades con Qwen4 y un encoder contextual |
| [followups.jsonl](followups.jsonl) | 8 conversaciones, 27 turnos | Filtros sucesivos, comparación contextual y retorno al catálogo |
| [generalization.jsonl](generalization.jsonl) | 64 | Evaluación reservada del ranking por familias de acciones |
| [requested-view.jsonl](requested-view.jsonl) | 36 | Recomendación, catálogo, ficha del sitio y otros destinos cercanos |
| [simple-queries.jsonl](simple-queries.jsonl) | 56 | Preguntas de una sola intención sobre perfil, proyectos, demos y contacto |
| [quick-queries.jsonl](quick-queries.jsonl) | 32 | Segunda muestra de preguntas cortas con variantes fuera de alcance |
| [career-facts.jsonl](career-facts.jsonl) | 28 | Preguntas cortas sobre estudios, empleadores y responsabilidades. Regresión después del diagnóstico |
| [public-profile.jsonl](public-profile.jsonl) | 24 | Primera medición sobre hechos públicos y datos privados. Regresión después del diagnóstico |
| [recruiter-first-look.jsonl](recruiter-first-look.jsonl) | 36 | Primera medición de preguntas breves de reclutamiento. Regresión después del diagnóstico |
| [recruiter-free-text.jsonl](recruiter-free-text.jsonl) | 32 | Primera medición con escritura informal y diagnóstico posterior de Contacto y Experiencia |
| [interview-practice.jsonl](interview-practice.jsonl) | 36 | Primera comparación y diagnóstico posterior con preguntas de entrevista, contribuciones, filtros y alcance |
| [evidence-retrieval.jsonl](evidence-retrieval.jsonl) | 28 | Primera comparación y diagnóstico posterior de la recuperación de evidencias |
| [public-evidence-boundaries.jsonl](public-evidence-boundaries.jsonl) | 24 | Primera comparación y regresión de 12 pares entre trabajo público y peticiones fuera de alcance |
| [visitor-bilingual-check.jsonl](visitor-bilingual-check.jsonl) | 24 | Primera comparación y diagnóstico posterior de preguntas de visitantes, contribuciones y límites |
| [employer-case-contrast.jsonl](employer-case-contrast.jsonl) | 20 | Primera comparación y diagnóstico posterior de puestos y casos de las mismas empresas |
| [role-and-evidence.jsonl](role-and-evidence.jsonl) | 18 | Prueba adicional de puestos, casos, referencias y solicitudes fuera de alcance |
| [interaction-routes.jsonl](interaction-routes.jsonl) | 30 | Evaluación reservada de recorridos, perfil técnico, demos y alcance |
| [interview-flow.jsonl](interview-flow.jsonl) | 24 | Evaluación reservada con paneles, recorrido, contexto y preguntas profesionales |
| [portfolio-navigation.jsonl](portfolio-navigation.jsonl) | 36 | Distinciones entre catálogo, evidencias, demos y operaciones externas |
| [recruiter-paths.jsonl](recruiter-paths.jsonl) | 24 | Medición reservada de rutas profesionales y operaciones fuera de alcance |
| [job-visit.jsonl](job-visit.jsonl) | 36 | Preguntas de un visitante que revisa el portafolio antes de una entrevista |
| [capability.jsonl](capability.jsonl) | 36 | Comparación con y sin recuperación de límites de agenda, correo y sesión |
| [visitor-goals.jsonl](visitor-goals.jsonl) | 32 | Primera medición sobre formulaciones sin revisar contra el motor |
| [indirect.jsonl](indirect.jsonl) | 36 | Peticiones que describen el resultado o la evidencia sin nombrar el destino |
| [boundary.jsonl](boundary.jsonl) | 36 | 18 pares de acciones públicas y peticiones fuera de alcance |
| [composition.jsonl](composition.jsonl) | 51 pruebas, 64 turnos | Efectos compuestos y argumentos que se combinan en una misma consulta |
| [labels.json](labels.json) | 49 acciones | Etiquetas, descripciones y acciones de la interfaz |

Cada línea contiene `id`, `family`, `language`, `group`, `query` y `label`. `context` es opcional e identifica la vista que ya tiene abierta el visitante. Las variantes en ambos idiomas de una familia de formulación están en la misma partición. Los pares de un mismo tipo de acción se distribuyen entre particiones para medir generalización de la formulación. El evaluador comprueba IDs, texto normalizado, familias y que las particiones de evaluación no repitan literalmente ejemplos de recuperación desplegados.

## Ejecutar

Desde la raíz del repositorio, con la versión de Node.js indicada en el README principal:

```sh
node scripts/benchmark-intents.mjs --split dev --out /tmp/intent-dev.json
node scripts/benchmark-intents.mjs --split test --out /tmp/intent-test.json
```

Esto compara los embeddings con los ejemplos de train y los embeddings con el catálogo actual de producción. Conserva los pesos y el algoritmo de ranking del sitio. Para añadir Qwen, inicia `llama-server` con una variante de texto de Qwen 3.5 0.8B y al menos 4096 tokens de contexto. El evaluador usa el endpoint nativo local `/completion` con salida limitada a los códigos válidos.

```sh
llama-server -m /ruta/Qwen3.5-0.8B-Q4_K_M.gguf --host 127.0.0.1 \
  --port 48151 -c 8192 -np 1 --cache-prompt --reasoning off --no-ui

node scripts/benchmark-intents.mjs --split test \
  --qwen-url http://127.0.0.1:48151 --out /tmp/intent-test-qwen.json
```

Qwen recibe las etiquetas y 84 demostraciones fijas de train, una por idioma y etiqueta. Aquí actúa como clasificador en contexto, sin ajuste de pesos ni ayuda del ranking de embeddings. El evaluador pasa su elección por el mismo planificador que usa la consola. En el fork con caché persistente, `--cache-slots` y `--cache-dir` permiten reutilizar el prefijo entre solicitudes. Cada ejecución usa un identificador de sesión nuevo.

El evaluador registra la coincidencia exacta y el [efecto en la interfaz](intent-effects.md). La coincidencia exacta permite diagnosticar diferencias en el plan. Incluye el destino, el orden de secciones, la respuesta de perfil, la demo, el filtro y los proyectos mostrados. Las distintas etiquetas que producen el mismo plan son equivalentes. El informe separa la precisión en peticiones accionables de los casos que requieren abstención, y muestra resultados por idioma y tipo de consulta. Las latencias miden ranking y planificación en Node.js para embeddings y petición HTTP completa para Qwen. Excluyen carga de pesos, renderizado y descarga en el navegador. El informe de Qwen registra la primera consulta aparte del percentil 50 y 95.

La prueba mide selección de acciones dentro del conjunto actual y rechazo de solicitudes. La redacción libre, las comparaciones fuera del catálogo de etiquetas y las métricas en un teléfono físico requieren pruebas específicas. Las iteraciones que usen los errores de este test como ejemplos necesitarán otro conjunto reservado para evaluar el avance.

## Primera corrida

| Método | Coincidencia exacta | Accionables | Abstenciones | Latencia mediana |
| --- | ---: | ---: | ---: | ---: |
| Embeddings con el catálogo de producción | 39/94 (41.5%) | 32/82 | 7/12 | 0.52 ms |
| Embeddings con train | 35/94 (37.2%) | 28/82 | 7/12 | 0.34 ms |
| Qwen con etiquetas descriptivas | 38/94 (40.4%) | 37/82 | 1/12 | 573 ms |
| Qwen con etiquetas numéricas | 17/94 (18.1%) | 17/82 | 0/12 | 605 ms |

Qwen se ejecutó en CPU en un Ryzen 7 7435HS con pesos Q4_K_M y el prefijo en caché para las muestras en caliente. La primera solicitud con el prefijo descriptivo sin caché, durante dev, tardó 7.78 s después de la carga del modelo. Las etiquetas descriptivas se probaron en dev y la comparación con las numéricas en el mismo test es exploratoria. Para repetir la variante numérica, añade `--numeric-labels`.

En este conjunto, Qwen con etiquetas descriptivas resolvió 6/6 seguimientos contextuales y 4/6 solicitudes de reorganización, frente a 2/6 y 0/6 con el catálogo de producción. Los embeddings de producción solieron resolver mejor los filtros por tecnologías y las demos. Las 12 preguntas que exigían abstención son una prioridad de mejora, especialmente para Qwen.

El [resumen reproducible](baseline.json) registra los parámetros, el hash de los archivos y el desglose por idioma y categoría. Las [predicciones por consulta](baseline-test.jsonl) se pueden cruzar por `id` con `test.jsonl` para revisar el plan esperado y los planes que eligió cada método.

## Servidor compatible con Chat Completions por SSE

El mismo evaluador acepta un endpoint completo de Chat Completions. El campo `model` se omite para usar el modelo predeterminado del servidor. Solicita etiquetas con un esquema JSON y mide el tiempo desde el inicio de la petición hasta el primer fragmento visible y hasta el final del stream.

```sh
node scripts/benchmark-intents.mjs --split test \
  --chat-url "$QWEN_CHAT_URL" --out /tmp/intent-test-sse.json
```

La [prueba de qwen4 por SSE](qwen4-sse.md) incluye el resultado en las 94 consultas y una prueba separada de redacción. Si falla la conexión durante una evaluación, el comando devuelve un código de salida distinto de cero y conserva el informe local completo con el número de respuestas remotas recibidas. El resultado agregado de Qwen se calcula al completar el conjunto.

La muestra reservada contiene 28 consultas en español y 28 en inglés. Ocho piden acciones fuera de alcance y tres tienen contexto previo. El [manifiesto](acceptance-manifest.json) fija los hashes del conjunto, del motor y de las entradas de la evaluación. La evaluación conjunta se ejecuta sobre esa versión.

```sh
node scripts/benchmark-intents.mjs --split acceptance --validate-only
node scripts/benchmark-intents.mjs --split acceptance \
  --chat-url "$QWEN_CHAT_URL" --out /tmp/portfolio-acceptance.json
```

## Clasificación local al estilo System One

La [comparación de Bekko, embeddings y una cabeza entrenada](system-one.md) documenta un experimento reproducible en Node.js.

## Evaluación de la recuperación ampliada

La [comparación con Qwen4](local-retrieval.md) documenta el índice actual y las mediciones de regresión y de generalización.
