# AI-Powered Adaptive Portfolio

Caso de estudio de la consola bilingüe del portafolio. Las cifras y el procedimiento se pueden comprobar en el [benchmark](../benchmark/local-retrieval.md).

## Español

### Una pregunta cambia lo que muestra mi portafolio

Un reclutador puede querer ver un solo proyecto. Un ingeniero puede querer comparar dos casos o ir directo a una decisión técnica. Construí una consola bilingüe para que cada visitante pueda pedir lo que le interesa y la página le acerque la evidencia.

**Pruébalo.** Escribe «Muéstrame los proyectos con React sin Python». La lista queda en un solo caso. Después prueba «¿Qué corregiste en el checkout de KENDUIT?». El sitio cambia de ficha, resalta esa contribución y deja a mano una demo sobre idempotencia.

### Cómo se convierte una pregunta en una interacción

El campo está disponible a lo largo del sitio. Un Web Worker convierte el texto en un vector de 64 dimensiones y recupera acciones cercanas al significado de la consulta. El planificador usa los datos publicados para decidir qué casos pasan el filtro, qué sección va primero o qué contribución debe recibir el foco. También usa la selección visible cuando el visitante dice «de esos». Las respuestas breves enlazan la evidencia y permiten continuar, por ejemplo, comparando los proyectos que quedaron.

### Por qué elegí embeddings locales

Probé un modelo generativo pequeño en el navegador. En mi iPhone encontré problemas de WebGPU y memoria. Opté por embeddings cuantizados que pesan **4.33 MB** y corren en un Web Worker. El sitio se sirve como archivos estáticos. Con el modo híbrido configurado, una pregunta compleja puede pasar al servidor para elegir entre vistas ya validadas y sintetizar extractos públicos. La navegación directa se resuelve en el dispositivo.

La búsqueda también necesita reconocer los límites del sitio. «¿Dónde puedo escribirte para coordinar una entrevista?» puede abrir Contacto. «Invita al jefe de mi equipo desde tu calendario y confirma el horario» deja la página en su estado actual y ofrece un paso que el visitante puede ejecutar.

### Qué medí

Separé las consultas conocidas de las formulaciones reservadas. Evalué si la página hacía lo que la persona pidió, desde mostrar el conjunto correcto de casos hasta conservar la vista ante una operación fuera de alcance.

La consola pasó **738 consultas de regresión**, **51 pruebas de composición** y **ocho conversaciones de seguimiento**. En la primera medición de una muestra nueva con 15 consultas por idioma, completó **21 de 30**. Qwen4 completó **29 de 30** con el mismo contrato de acciones. Ambos conservaron la vista en las seis peticiones fuera de alcance. Con los pesos cargados, la selección local tardó 6.5 ms de mediana en Node. Qwen4 tardó 364 ms incluyendo la red. Queda trabajo para distinguir la tecnología que uso habitualmente de la que prefiero y para recuperar evidencia en preguntas indirectas. [Método y resultados](../benchmark/local-retrieval.md)

## English

### A question changes what my portfolio shows

A recruiter may want one project to review. An engineer may want to compare two case studies or go straight to a technical decision. I built a bilingual console so each visitor can ask for what interests them and see the relevant evidence on the page.

**Try it.** Ask “Show me the projects built with React without Python.” The list narrows to one case. Then ask “What did you fix in the KENDUIT checkout?” The site opens that case, highlights the contribution, and offers a demo about idempotency.

### From a question to a change on the page

The command field stays available as you browse. A Web Worker encodes the text into a 64-dimensional vector and retrieves actions close to its meaning. The planner uses the public project data to decide which cases match, which section goes first, or which contribution to highlight. It also follows the visible selection when a visitor says “of those.” Short replies link to the evidence and offer actions such as comparing the remaining projects.

### Why I chose local embeddings

I tried running a small generative model in the browser. On my iPhone I ran into WebGPU and memory issues. I chose quantized embeddings that weigh **4.33 MB** and run in a Web Worker. The portfolio is served as static files. With hybrid mode configured, a complex question can go to a server to choose among validated views and synthesize public excerpts. Direct navigation is resolved on the device.

The search also needs to respect what the site can do. “Where can I reach you to arrange an interview?” can open Contact. “Send the interview invite for me” keeps the current view and offers a step the visitor can take.

### What I measured

I separated familiar regression cases from held-out wording. I measured whether the interface produced the requested effect, such as showing the right set of projects or keeping the current view when asked for an unsupported operation.

The console passed **738 regression queries**, **51 composition tests**, and **eight follow-up conversations**. On the first run of a new sample with 15 queries per language, it fully resolved **21 of 30**. Qwen4 resolved **29 of 30** with the same action contract. Both kept the current view on all six unsupported requests. Median selection took 6.5 ms in Node with the local weights loaded and 364 ms for Qwen4 including the network. Some indirect queries still confuse tools I use regularly with personal preferences or miss the relevant evidence. [Method and results](../benchmark/local-retrieval.md)

## Integración visual

Reutiliza la ficha existente del Portafolio. La entrada de Proyectos puede mostrar un comando ejecutable y un diagrama compacto de pregunta, recuperación, acción y cambio de vista. Debajo, muestra el resultado de regresión y la comparación reservada con sus etiquetas, en la misma pantalla. Enlaza el benchmark para quien quiera reproducir el resultado. Conserva la atribución del modelo base y de la simulación WebGL documentadas en el [README](../README.md).

Los dos idiomas deben mostrar los mismos hechos. Las pruebas en Chromium con emulación de iPhone sirven como verificación del flujo, y la prueba real de Emmanuel como observación cualitativa. Un indicador de latencia o memoria requiere sus condiciones de medición. Los repositorios privados, las credenciales y el endpoint de evaluación quedan fuera de la versión pública.
