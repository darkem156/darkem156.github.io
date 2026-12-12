import { useState } from 'react'
import type { Language } from '../state/usePortfolioState'
import { useModelCommand } from '../state/useModelCommand'
import CommandGuide from './CommandGuide'

const commands = [
  { es: 'Muéstrame los proyectos con React sin Python', en: 'Show me the projects built with React without Python.' },
  { es: 'Abre el checkout de KENDUIT', en: 'Open the KENDUIT checkout' },
] as const

const stages = [
  {
    label: { es: 'Pregunta', en: 'Question' },
    stack: { es: 'Entrada en español o inglés', en: 'Input in English or Spanish' },
    detail: {
      es: '«Abre el checkout de KENDUIT» es una petición para abrir una muestra concreta dentro de un proyecto.',
      en: '“Open the KENDUIT checkout” asks the page to open a specific demo within a project.',
    },
  },
  {
    label: { es: 'Recuperación', en: 'Retrieval' },
    stack: { es: 'Embeddings de 64 dimensiones · 4.33 MB', en: '64-dimensional embeddings · 4.33 MB' },
    detail: {
      es: 'Un Web Worker convierte el texto en un vector y compara su significado con las acciones y muestras que conoce el sitio. Todo ocurre en el navegador.',
      en: 'A Web Worker converts the text into a vector and compares its meaning with the site’s available actions and demos. This runs in the browser.',
    },
  },
  {
    label: { es: 'Acción', en: 'Action' },
    stack: { es: 'Planificador · datos publicados', en: 'Planner · public project data' },
    detail: {
      es: 'El planificador comprueba que el checkout pertenece a KENDUIT y prepara la vista con esa muestra al frente.',
      en: 'The planner checks that the checkout belongs to KENDUIT and prepares the view with that demo in focus.',
    },
  },
  {
    label: { es: 'Cambio de vista', en: 'View change' },
    stack: { es: 'Ficha · filtro · comparación', en: 'Case study · filter · comparison' },
    detail: {
      es: 'La página abre el caso, lleva el foco al apartado del carrito y checkout y ofrece un botón para volver a todos los proyectos.',
      en: 'The page opens the case, moves focus to the cart and checkout section and offers a button to return to all projects.',
    },
  },
] as const

const measurements = [
  { es: 'Consultas de regresión', en: 'Regression queries', value: '738/738' },
  { es: 'Pruebas de composición', en: 'Composition tests', value: '51/51' },
  { es: 'Conversaciones de seguimiento', en: 'Follow-up conversations', value: '8/8' },
] as const

const heldOut = [
  { id: 'local', es: 'Motor local', en: 'Local engine', count: 21 },
  { id: 'qwen', es: 'Qwen4', en: 'Qwen4', count: 29 },
] as const
const heldOutTotal = 30

export default function PortfolioCaseStudy({ language }: { language: Language }) {
  const es = language === 'es'
  const [active, setActive] = useState(0)
  const [query, setQuery] = useState('')
  const { feedback, guide, running, submit, cancel } = useModelCommand(query, false)
  const current = stages[active]

  return <div id="evidence-portfolio-console" className="portfolio-case-study">
    <h4>{es ? 'La consola por dentro' : 'Inside the console'}</h4>
    <p>{es
      ? 'Prueba una de estas consultas para ver cómo cambia la página. Debajo puedes seguir el ejemplo de KENDUIT paso a paso.'
      : 'Try either query to see how the page changes. Below, you can follow the KENDUIT example step by step.'}</p>
    <div className="case-study-commands" role="group" aria-label={es ? 'Comandos de ejemplo' : 'Example commands'}>
      {commands.map(command => <button key={command.en} type="button" className="text-control case-study-command"
        disabled={running} onClick={() => {
          setQuery(command[language])
          void submit(command[language])
        }}>
        <span>{command[language]}</span><span aria-hidden="true">↵</span>
      </button>)}
    </div>
    {feedback && <p className="case-study-feedback" role="status">{feedback}</p>}
    {guide && <CommandGuide {...guide} onPick={cancel} />}

    <div className="case-study-flow" data-stage={active}>
      <div className="case-study-flow-stages" role="group" aria-label={es ? 'Etapas de una consulta' : 'Query stages'}>
        {stages.map((stage, index) => <button type="button" key={stage.label.en} aria-pressed={index === active}
          onClick={() => setActive(index)}>{stage.label[language]}</button>)}
      </div>
      <div className="case-study-flow-readout" aria-live="polite">
        <span>{current.stack[language]}</span>
        <p>{current.detail[language]}</p>
      </div>
    </div>

    <details className="case-study-measurement">
      <summary>{es ? 'Cómo lo probé y qué medí' : 'How I tested it and what I measured'}</summary>
      <dl>
        {measurements.map(sample => <div key={sample.en}>
          <dt>{sample[language]}</dt>
          <dd>{sample.value}</dd>
        </div>)}
      </dl>
      <p>{es ? `Primera medición con ${heldOutTotal} preguntas nuevas` : `First run on ${heldOutTotal} unseen queries`}</p>
      <ul className="case-study-benchmark-bars">
        {heldOut.map(sample => <li key={sample.id} data-engine={sample.id}>
          <span>{sample[language]}</span>
          <meter min={0} max={heldOutTotal} value={sample.count} aria-label={sample[language]} />
          <strong>{sample.count}/{heldOutTotal}</strong>
        </li>)}
      </ul>
        <p>{es
          ? 'Medí si la página produjo el efecto pedido con 15 peticiones en cada idioma. Ambos motores conservaron la vista en las seis peticiones fuera de alcance. La mediana de selección fue de 6.5 ms en Node con los pesos cargados y de 364 ms para Qwen4 con la red incluida.'
          : 'I measured whether the page produced the requested effect across 15 requests in each language. Both engines kept the current view on all six unsupported requests. Median action selection took 6.5 ms in Node with the weights loaded and 364 ms for Qwen4 including the network.'}</p>
        <p>{es
          ? 'Probé también un modelo generativo pequeño en mi iPhone y encontré límites de memoria y WebGPU. La consola usa embeddings de 4.33 MB en un Web Worker.'
          : 'I also tried a small generative model on my iPhone and ran into memory and WebGPU limits. The console uses 4.33 MB embeddings in a Web Worker.'}</p>
    </details>
  </div>
}
