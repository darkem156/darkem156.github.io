# Evaluación por efecto en la interfaz

Se volvieron a puntuar las mismas [94 consultas reservadas](test.jsonl), 47 en español y 47 en inglés, con sus contextos originales. El evaluador conserva la coincidencia exacta como diagnóstico y aplica los criterios de efecto al plan que genera cada método. Este análisis automatizado usa la relación entre el plan y los componentes que lo muestran. No mide tiempos en Safari, animaciones, posición de scroll ni lo que entiende un visitante al leer la página.

| Método | Plan exacto | Efecto completo | Parcial | Fallo | Mantiene la vista cuando corresponde |
| --- | ---: | ---: | ---: | ---: | ---: |
| Embeddings con ejemplos de entrenamiento | 35 | 36 | 18 | 40 | 7/12 |
| Embeddings actuales | 39 | 42 | 19 | 33 | 7/12 |
| Embeddings con clasificador híbrido | 42 | 43 | 18 | 33 | 7/12 |
| Clasificador local por separado | 48 | 49 | 19 | 26 | 3/12 |
| Qwen4 remoto (predicciones archivadas) | 88 | 88 | 0 | 6 | 12/12 |

El híbrido y el clasificador por separado son las variantes descritas en [el experimento System One](system-one.md). El renglón remoto procede de las [predicciones archivadas](qwen4-sse.json) y se incluye como referencia histórica.

Se da por completo un caso abierto que expone la evidencia solicitada, aunque cambie el perfil de la nota flotante. Mostrar ese proyecto entre varios es un resultado parcial. Si alguien pide comparar proyectos, deben aparecer juntos en la vista comparativa. Una pregunta sobre preferencias o dominio requiere mostrar la evidencia de esa preferencia o dominio. Ante una pregunta fuera del catálogo, la consola puede sugerir un proyecto y mantener la vista hasta que el visitante elija seguir la sugerencia.

En inglés, la consulta sobre la aportación a Urbania abre el caso correcto, que contiene el apartado de contribuciones. Cuenta como acierto de efecto, aunque difiere del plan exacto. En la versión actual se resuelven por completo 6 de 12 filtros, 3 de 8 peticiones de casos y 2 de 6 seguimientos. Ninguna de las seis peticiones de reorganización queda completa. Cinco de las doce consultas fuera de alcance provocan navegación improcedente. Los datos justifican conservar los embeddings de producción y concentrar el trabajo en esas acciones.

Desde la raíz del repositorio:

```sh
node scripts/benchmark-intents.mjs --split test --decision-head --out /tmp/portfolio-effect-test.json
```

El comando reproduce las tres variantes de embeddings. Las [predicciones por consulta](intent-effects.jsonl) conservan ambos criterios para los cinco métodos. El [evaluador](../scripts/intent-effect.mjs) especifica los efectos aceptados. Para afinar el catálogo con ejemplos de este análisis, reserva preguntas inéditas para la siguiente medición.

## Segunda iteración con el mismo modelo de embeddings

Se ampliaron los ejemplos bilingües de acciones y se agruparon por acción. El ranking usa la coincidencia más cercana y el respaldo de hasta dos coincidencias adicionales. Antes de aplicar un filtro o resolver una comparación cercana, vuelve a usar el mismo encoder sobre fragmentos cortos para comprobar la entidad del catálogo. Esto evita que la similitud general de «filtra por proyectos» convierta una tecnología ajena al sitio en un filtro de Laravel o RAG.

| Partición | Versión | Completo | Parcial | Fallo |
| --- | --- | ---: | ---: | ---: |
| Desarrollo | Anterior | 56 | 11 | 27 |
| Desarrollo | Ampliada | 75 | 6 | 13 |
| Reservada | Anterior | 42 | 19 | 33 |
| Reservada | Ampliada | 43 | 13 | 38 |

En la partición reservada, la reorganización pasó de 0 a 3 aciertos completos de 6. Las abstenciones correctas subieron de 7 a 9 de 12 y los filtros de 6 a 7 de 12. La navegación bajó de 5 a 3 de 14, las demos de 4 a 2 de 6 y las comparaciones de 2 a 1 de 4. Son resultados mixtos. Los cambios se eligieron en desarrollo. La medición reservada sirve para detectar regresiones después de congelarlos.

La mediana de ranking y planificación en Node.js pasó de 0.34 a 0.57 ms en desarrollo. El archivo de embeddings sigue pesando 4.33 MB. Esas cifras excluyen la descarga, la inicialización del worker y el renderizado. El clasificador entrenado quedó disponible solo en el evaluador de Node.js.

Para la siguiente iteración, conviene separar semánticamente la operación (abrir, comparar, poner en paralelo o recorrer) de las entidades (casos, tecnologías y secciones) para componer planes válidos. Ante varias interpretaciones cercanas, ofrecer acciones concretas para que el visitante elija preserva el contexto. La siguiente medición necesita preguntas nuevas de navegación y demos para determinar si mejora la generalización.

## Operaciones con argumentos recuperados por separado

El [catálogo de operaciones](../src/engine/portfolioTools.ts) usa el mismo encoder para recuperar secciones, proyectos y filtros. Luego compara el resto de la consulta con las operaciones que puede ejecutar. Un filtro puede acompañar una vista en paralelo o un recorrido de varias secciones. Para comparar por tecnología, el plan necesita al menos dos casos disponibles. Si solo hay uno, la consola conserva la vista y ofrece abrir ese caso.

La prueba dirigida combina operaciones, secciones y filtros en español e inglés, y comprueba la selección de una evidencia medida. Se reproduce con `node --test test/modelPlanner.test.mjs`. En el conjunto original, el resultado se mantuvo en 75/94 completos en desarrollo y 43/94 en el conjunto reservado. Ese conjunto mide principalmente intenciones individuales. La mediana de ranking y planificación en Node.js pasó de 0.58 a 1.23 ms en el conjunto reservado. El archivo del modelo conserva el mismo tamaño.

Los nuevos puntos de entrada de perfil abren la gráfica del ensayo de caché y el recorrido de fuentes de Urbi. La ampliación de evidencia debe partir de los casos publicados. Una cifra medida debe conservar el protocolo y una decisión de arquitectura debe enlazar al caso que la demuestra.
