# Emmanuel Chan Cohuo · Portafolio

Portafolio bilingüe de desarrollo full stack e IA aplicada. La portada combina la simulación de fluidos WebGL y el campo de estrellas del portafolio original con un explorador de proyectos conectado a la búsqueda.

## Desarrollo

Con Node.js 22.18 o posterior y pnpm:

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm test
pnpm lint
pnpm build
pnpm preview
```

El build genera un sitio estático en `dist/`.

GitHub Pages publica el resultado de `pnpm build` desde el código de `main`. Cada push a esa rama ejecuta las pruebas, el lint y la compilación antes de desplegar. Para comprobar la compilación en local, ejecuta `pnpm build` y luego `pnpm preview`.

### Actualizar el CV

Edita [el contenido bilingüe del CV](scripts/resume/content.json). La plantilla Harvard del CV original se mantiene en [print.css](scripts/resume/print.css) y usa Carlito, una fuente compatible con las métricas de Calibri.

Instala Chromium con `pnpm exec playwright install chromium` y Poppler con el gestor de paquetes de tu sistema. Poppler proporciona `pdfinfo` y `pdftotext`.

```sh
pnpm resume                 # Exporta ambos idiomas a public/
pnpm resume --lang en       # Exporta solo el PDF en inglés
pnpm resume --private       # Guarda cv-en.pdf y cv-es.pdf en ~/Downloads/
```

Define `RESUME_PHONE` en el entorno antes de ejecutar `--private` para incluir el teléfono en esa copia local. El PDF se guarda en Descargas, fuera del proyecto de Vite.

El exportador valida que cada PDF tenga una página, etiquetas de estructura y menos de 2.5 MB. Compara el texto con el contenido maquetado usando los modos normal y de orden visual de `pdftotext`. Si alguna validación falla, conserva los PDF anteriores. [Guía de formato de Greenhouse](https://support.greenhouse.io/hc/en-us/articles/200989175-Unsuccessful-resume-parse).

### Compartir una vista previa

Apunta el túnel de Cloudflare al puerto que muestra Vite. Guarda el nombre de host que imprime `cloudflared` en `.env.local`, por ejemplo `PORTFOLIO_TUNNEL_HOST=mi-tunel.trycloudflare.com`. Usa solo el nombre de host, sin `https://` ni barra final. Reinicia Vite si ya estaba abierto. Si abres otro túnel rápido, actualiza el nombre en ese archivo.

### Fotos de las fichas

Arranca la vista de desarrollo con `pnpm dev --host 127.0.0.1 --port 4375` y el gestor con `pnpm dev:photos`. Abre [el gestor local](http://127.0.0.1:4381/), elige la ficha y revisa la vista previa. Para usar otro puerto de desarrollo, pasa la URL al gestor en `PORTFOLIO_PHOTO_PREVIEW`.

El gestor convierte JPG, PNG y WebP a WebP en el navegador. Al pulsar **Guardar en ficha local**, escribe la imagen en `src/assets/case-photos/`. El gestor se escucha solo en loopback y se ejecuta por separado de Vite. Las imágenes guardadas sí se incluyen en la próxima compilación, una vez incorporadas al repositorio.

## Recorrido interactivo

- Mueve el puntero para dibujar estelas cian, violetas y magenta. En pantallas táctiles el fluido responde al contacto.
- Escribe en la terminal de portada o elige un área en el grafo. Prueba «Muéstrame proyectos con RAG y modelos locales» o «Compara proyectos con Python».
- Selecciona un proyecto del grafo para ver sus tecnologías o abrir su ficha. Las búsquedas y filtros del mapa actualizan el mapa en su lugar. La terminal aplica cambios a la página completa.
- En **Arquitectura**, reproduce la ruta de una consulta y abre una barra del gráfico para ver las señales y los pesos del ranking.

La consola y el explorador de **AI-Powered Adaptive Portfolio** interpretan consultas en español e inglés con [Static Similarity MRL Multilingual](https://huggingface.co/sentence-transformers/static-similarity-mrl-multilingual-v1). El Web Worker usa un vocabulario WordPiece latino y embeddings de 64 dimensiones cuantizados a int8. Los pesos de 4.3 MB se cargan al ejecutar la primera consulta. Las preguntas directas se resuelven en el dispositivo.

### Modo híbrido

El enrutador compara embeddings de consultas directas con peticiones de síntesis. También revisa la distancia entre los primeros resultados de recuperación. Si esa evidencia justifica una revisión remota, la consola envía la consulta al ejecutar, junto con un máximo de diez vistas candidatas y hasta seis pasajes públicos. El servidor devuelve un identificador y, para síntesis, una respuesta breve con referencias. La página valida ambas y ejecuta únicamente una vista que el planificador ya resolvió. Una cuota agotada o un proveedor indisponible devuelve el control al plan local.

Prueba «¿Qué tecnologías usas más?» para ver la ruta local y «Para una vacante con React y APIs, ¿qué parte de tu experiencia es la mejor evidencia y por qué?» para ver la ruta de síntesis.

Para probarlo en local, copia las variables públicas de [.env.example](.env.example) a `.env.local`. Configura en el mismo archivo `GROQ_API_KEY` o `PORTFOLIO_AI_CHAT_URL` con un endpoint compatible con Chat Completions por SSE. Arranca `pnpm dev:ai` y `pnpm dev` en terminales separadas. El API local se vincula a loopback y usa un contador en memoria. Usa `PORTFOLIO_ALLOWED_ORIGINS` si cambias el origen de Vite.

Para habilitar el modo híbrido en GitHub Pages, despliega el API por separado con `pnpm dlx wrangler deploy` y guarda la URL HTTPS del Worker terminada en `/api/portfolio-ai` en la variable de repositorio de GitHub Actions `VITE_PORTFOLIO_AI_URL`. La lista de orígenes en `wrangler.jsonc` autoriza `https://darkem156.github.io`. Workers AI está configurado como proveedor disponible. Para usar Groq primero, configura `pnpm dlx wrangler secret put GROQ_API_KEY`. El Worker hace un máximo de dos intentos por consulta y reserva cada uno contra un total de 50 al día UTC mediante un Durable Object. Las claves pertenecen al servidor. Si el build se hace sin la variable pública, funciona en modo local.

El modelo propone acciones del portafolio mediante similitud coseno con las representaciones del catálogo. Cada acción validada puede abrir una ficha, filtrar proyectos, elegir una demo o reorganizar la página. Si no hay una coincidencia suficiente, la consola conserva la vista y ofrece acciones disponibles. Los enfoques rápidos se pueden compartir con `?focus=ai`, `?focus=backend`, `?focus=cloud` y `?focus=frontend`.

La consola queda fija bajo la navegación cuando una consulta activa una vista adaptada. Al ejecutar una pregunta, la página coloca las secciones de la consulta primero y anima la entrada de la vista. **Respuesta** abre una nota con enlaces al trabajo relevante. Una consulta contextual como «Compáralo con KENDUIT» puede usar el caso abierto por la consulta anterior.

Las preguntas de perfil, como «¿Qué tecnologías usas más?» o «What have you built with AI?», abren una respuesta bilingüe con enlaces a casos del catálogo. La frecuencia cuenta por separado proyectos y puestos documentados. Las respuestas sobre experiencia, dominio y preferencias se editan en [src/data/profileAnswers.ts](src/data/profileAnswers.ts).

La simulación detiene el ciclo de GPU tras disipar el movimiento y libera recursos al desmontarse. El campo de estrellas respeta la visibilidad de la pestaña. Con la preferencia de movimiento reducido se mantienen las vistas estáticas y los controles interactivos.

El código de la simulación parte de [WebGL Fluid Simulation de Pavel Dobryakov](https://github.com/PavelDoGreat/WebGL-Fluid-Simulation). La licencia MIT se distribuye en [public/licenses/webgl-fluid-simulation.txt](public/licenses/webgl-fluid-simulation.txt).

| Código | Contenido |
| --- | --- |
| `src/components/FluidBackground.tsx` | Simulación WebGL y seguimiento del puntero |
| `src/components/InteractiveStarfield.tsx` | Partículas y dispersión a lo largo del movimiento del cursor |
| `src/components/SearchBar.tsx` | Consulta semántica, grafo e inspector de proyectos |
| `src/components/Architecture.tsx` | Recorrido visual y gráfico de resultados |
| `src/engine/modelWorker.ts` | Inferencia y ranking por embeddings |
| `src/engine/staticEncoder.ts` | Tokenización WordPiece y cálculo de embeddings |
| `src/engine/modelCorpus.ts` | Ejemplos bilingües y acciones permitidas |
| `src/engine/modelPlanner.ts` | Traducción de acciones a filtros y navegación |
| `src/data/portfolioData.ts` | Catálogo, trayectoria y tecnologías |
| `test/exploration.test.mjs` | Pruebas de búsqueda bilingüe y ranking |

## Cursor de comandos

Abre **Comando** desde cualquier sección, pulsa `Ctrl K` / `⌘ K` o usa `Alt` + clic para abrir el cuadro junto al cursor. Después de la primera consulta, el cuadro muestra el destino previsto mientras escribes. Al ejecutar, el plan puede reordenar las secciones, abrir una ficha, comparar proyectos o iniciar una ruta. En los resultados se puede cambiar entre los casos sugeridos y volver al catálogo. La vista en paralelo usa dos columnas en pantallas anchas y una pila en pantallas estrechas.

- «Quiero ver los proyectos que ha hecho Emmanuel»
- «Compara Urbania con KENDUIT» y luego «Abre el segundo»
- «Muéstrame proyectos con RAG, luego experiencia y después contacto»
- «Pon proyectos de IA y experiencia lado a lado»
- «Restaura la vista»

El Web Worker calcula los vectores de los ejemplos al cargar el modelo. Para regenerar los pesos compactos, descarga `0_StaticEmbedding/tokenizer.json` y `0_StaticEmbedding/model.safetensors` del commit `b68f4122911bcffcd6e1f695f2d99cd6788972d8` y usa `python scripts/build-static-model.py /ruta/al/directorio` con NumPy instalado. La versión derivada conserva la [licencia Apache 2.0](public/licenses/static-embeddings-apache-2.0.txt).

Después de la portada, la línea de experiencia avanza con el desplazamiento. Los diagramas de proyectos y las conexiones del mapa se animan al entrar en pantalla. El índice de tecnologías muestra los casos y puestos del catálogo que mencionan cada herramienta.

La portada permite ejecutar comandos y ver su recorrido antes de confirmarlos. La sección Proyectos presenta un diagrama técnico por caso y permite recorrerlos desde el índice.

## Muestras de proyectos

Las muestras viven en sus fichas. Puedes recorrer cómo Urbi cita fuentes, reproducir un reintento de pago en KENDUIT o explorar los flujos de visión de OcuScan y del brazo robótico.

Los comandos y los enlaces anteriores a las demos llevan a la evidencia correspondiente. El recorrido técnico del buscador se puede inspeccionar en **Motor de búsqueda**.

Las órbitas, el mapa, los diagramas y la línea de experiencia tienen movimiento ambiental. Una estela en tonos violeta y azul sigue al puntero con WebGL y se dibuja en Canvas 2D cuando WebGL no está disponible. Las animaciones respetan la preferencia de movimiento reducido del sistema.

## Caso de estudio

El [caso de estudio bilingüe](docs/CASE-STUDY.md) describe las decisiones del buscador y cómo medí las acciones que ejecuta la consola.

## Evaluación de la consola

El [benchmark bilingüe](benchmark/README.md) contiene preguntas separadas en train, dev y test, además de instrucciones para comparar los embeddings con Qwen 3.5 0.8B.

## Prueba de Qwen en el navegador

Abre el servidor de desarrollo por HTTPS o en localhost con `?qwen=1` y selecciona **Cargar Qwen**. La página activa Qwen 3.5 0.8B después de inicializar el modelo en un Web Worker. Usa WebGPU si hay un adaptador disponible y CPU/WebAssembly cuando el navegador no expone WebGPU. En WebGPU descarga los pesos ONNX de Hugging Face, aproximadamente 469 MB con q4f16 o 551 MB con q4. La vía CPU usa el GGUF Q3_K_S de 441 MB con llama.cpp en WebAssembly y un hilo de cómputo. El panel y el reporte indican qué backend se usó. Las consultas se procesan en el dispositivo. La consola usa embeddings para recuperar hasta seis acciones candidatas y Qwen elige una de ellas o la abstención.

Prueba la misma consulta varias veces con el modelo listo y exporta el reporte desde el panel. El JSON incluye tiempos de lectura y carga, latencia por consulta, tiempo de inferencia de Qwen, tokens de entrada, FPS y pausas de fotogramas durante la fase medida. El heap de JavaScript aparece cuando el navegador lo expone, y el límite por búfer es una capacidad del adaptador. El monitor conserva la fase activa en el almacenamiento de sesión para señalar una interrupción observada al recargar.
