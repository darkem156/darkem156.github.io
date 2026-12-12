# Evaluación de qwen4 por SSE

Se probó el modelo predeterminado del servidor de Emmanuel, reportado como `qwen4` con huella `b12991-7a7142b20`. La prueba usa el endpoint de Chat Completions por SSE, temperatura 0, razonamiento desactivado con `chat_template_kwargs.enable_thinking` y salida JSON con etiquetas permitidas. El alias y la huella identifican lo que reportó el servidor durante la corrida.

## Selección de acciones

Se usaron las 94 preguntas de test ya publicadas en este repositorio y las 84 demostraciones de train definidas por el evaluador. La comparación mide el plan visible que se obtiene al pasar cada etiqueta por el mismo planificador del portafolio.

| Método | Plan exacto | Accionables | Abstenciones |
| --- | ---: | ---: | ---: |
| Embeddings de producción en la corrida SSE | 39/94 | 32/82 | 7/12 |
| Qwen 3.5 0.8B de la corrida anterior | 38/94 | 37/82 | 1/12 |
| qwen4 por SSE | 88/94 | 76/82 | 12/12 |

qwen4 acertó 44 de 47 en cada idioma. Resolvió todos los filtros, demos, comparaciones, reorganizaciones y seguimientos de esta muestra. Los seis errores estuvieron en la distinción entre apartados y casos cercanos, entre experiencia profesional y una demo, y en una abstención ante una pregunta de frontend que sí tenía respuesta.

Las 94 respuestas portaron una etiqueta válida. Desde este cliente, la mediana hasta el primer fragmento visible fue de 238 ms y la mediana hasta el final de la respuesta de 302 ms. El percentil 95 de respuesta completa fue de 855 ms y la primera petición de la corrida tardó 1.39 s. Son mediciones de la conexión y servicio durante esta corrida. El protocolo de salida de qwen4 fue JSON por SSE, y el de la corrida local con 0.8B fue gramática nativa.

## Redacción de la guía

- **Comparación directa**. Se enviaron las seis preguntas originales de la prueba de Qwen 3.5 0.8B con el mismo prompt y Urbania como sugerencia fija. qwen4 conservó el idioma y ofreció el caso en las seis. Ante preguntas de conversión o ahorros, evitó cifras inventadas. Una frase aludió a resultados del caso sin especificar cuáles. La mediana de respuesta completa fue de 858 ms.
- **Guía estructurada**. Se enviaron seis preguntas nuevas con un siguiente paso elegido de antemano por el sitio. Las seis cumplieron el esquema de respuesta y conservaron el identificador correcto. La revisión manual encontró declaraciones personales sin evidencia, como «I don't cook», y una invitación a Urbania que sonó más como una descripción que como una conversación. La mediana de respuesta completa fue de 706 ms.

El resultado sostiene usar qwen4 para producir primeras etiquetas y borradores de entrenamiento. Para las etiquetas, conviene revisar especialmente variantes de apartados cercanos y abstenciones. Para redacción, conviene aprobar el texto antes de usarlo como objetivo de entrenamiento. El [informe por consulta](qwen4-sse.json) guarda las respuestas y tiempos de esta corrida.
