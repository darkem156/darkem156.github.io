import { useState } from 'react'
import type { CSSProperties } from 'react'
import type { Project } from '../data/types'
import type { Language } from '../state/usePortfolioState'

const diagrams = {
  'transfemoral-prosthesis': {
    caption: { en: 'From sensor to simulation', es: 'Del sensor a la simulación' },
    nodes: [['MPU6050', 16, 32], ['Arduino', 42, 32], ['Socket.IO', 65, 68], ['Three.js', 86, 35]],
    wires: ['M 77 64 H 202 Q 220 64 228 82 L 293 123 Q 310 136 326 120 L 412 70'],
  },
  'kenduit-platform': {
    caption: { en: 'Application and hosting', es: 'Aplicación e infraestructura' },
    nodes: [['JavaScript', 17, 50], ['Laravel', 49, 50], ['PostgreSQL', 82, 50], ['AWS', 66, 78]],
    wires: ['M 82 100 H 235 H 394', 'M 235 101 V 141 Q 235 156 250 156 H 379 Q 394 156 394 141 V 101'],
  },
  'urbaniaplaneacion-saas': {
    caption: { en: 'Documents and retrieval', es: 'Expedientes y recuperación' },
    nodes: [['React', 16, 33], ['Django', 47, 33], ['RAG', 47, 71], ['llama.cpp', 82, 71]],
    wires: ['M 77 66 H 212 Q 226 66 226 80 V 128 Q 226 142 240 142 H 394'],
  },
  'ai-legal-research': {
    caption: { en: 'Local inference', es: 'Inferencia local' },
    nodes: [['Python', 17, 73], ['Embeddings', 39, 33], ['RAG', 62, 73], ['llama.cpp', 84, 33]],
    wires: ['M 82 146 H 120 Q 138 146 138 128 V 84 Q 138 66 156 66 H 224 Q 242 66 242 84 V 128 Q 242 146 260 146 H 338 Q 356 146 356 128 V 84 Q 356 66 374 66 H 403'],
  },
  'portfolio-intent-driven': {
    caption: { en: 'From question to action', es: 'De la pregunta a la acción' },
    nodes: [['TypeScript', 16, 53], ['Embeddings', 49, 53], ['React', 82, 29], ['WebGL', 82, 76]],
    wires: ['M 77 106 H 301 Q 315 106 315 92 V 72 Q 315 58 329 58 H 394', 'M 315 92 V 138 Q 315 152 329 152 H 394'],
  },
} as const

const roles: Record<string, Record<string, Record<Language, string>>> = {
  'transfemoral-prosthesis': {
    MPU6050: { en: 'Acceleration readings were used to estimate tilt on two axes.', es: 'Las lecturas de aceleración permitían estimar la inclinación en dos ejes.' },
    Arduino: { en: 'Read the tilt and an analog muscle signal, then sent them over serial.', es: 'Procesaba la inclinación y una señal muscular analógica y las enviaba por puerto serie.' },
    'Socket.IO': { en: 'The Node.js service read the serial port and published the readings to the browser.', es: 'El servicio en Node.js leía el puerto serie y emitía las lecturas hacia el navegador.' },
    'Three.js': { en: 'Loaded STL parts and showed their articulation in a 3D model.', es: 'Cargaba las piezas STL y mostraba cómo se articulaban en el modelo 3D.' },
  },
  'urbaniaplaneacion-saas': {
    React: { en: 'Views for files, timelines and project tracking.', es: 'Vistas de expedientes, cronogramas y seguimiento de proyectos.' },
    Django: { en: 'Backend for administrative and document workflows.', es: 'Backend para procesos administrativos y flujos documentales.' },
    RAG: { en: 'Retrieves excerpts from regulations before generating a response.', es: 'Recupera fragmentos de normativa antes de generar una respuesta.' },
    'llama.cpp': { en: 'Runs the open models used by the assistant.', es: 'Ejecuta los modelos abiertos que utiliza el asistente.' },
  },
  'kenduit-platform': {
    JavaScript: { en: 'Custom web application features for international clients.', es: 'Funcionalidades web a medida para clientes internacionales.' },
    Laravel: { en: 'Application logic and REST API endpoints.', es: 'Lógica de la aplicación y endpoints REST.' },
    PostgreSQL: { en: 'One of the relational databases I administered.', es: 'Una de las bases de datos relacionales que administré.' },
    AWS: { en: 'Hosting for Linux servers I managed.', es: 'Infraestructura para los servidores Linux que administré.' },
  },
  'ai-legal-research': {
    Python: { en: 'Document retrieval pipeline for the prototype.', es: 'Flujo de recuperación documental del prototipo.' },
    Embeddings: { en: 'Vector representations for matching passages to a query.', es: 'Representaciones vectoriales para relacionar una consulta con fragmentos.' },
    RAG: { en: 'Supplies retrieved regulatory text to the model as context.', es: 'Proporciona al modelo el texto normativo recuperado como contexto.' },
    'llama.cpp': { en: 'Runs inference locally.', es: 'Ejecuta la inferencia local.' },
  },
  'portfolio-intent-driven': {
    TypeScript: { en: 'Typed query results and navigation actions.', es: 'Resultados de búsqueda y acciones de navegación tipados.' },
    Embeddings: { en: 'Match the meaning of a question to an available action.', es: 'Relacionan el significado de la pregunta con una acción disponible.' },
    React: { en: 'Applies the requested order and layout to the modules.', es: 'Aplica el orden y la distribución solicitados a las secciones.' },
    WebGL: { en: 'Draws the fluid that responds to the pointer.', es: 'Dibuja el fluido que responde al puntero.' },
  },
}

export default function ProjectDiagram({ project, language }: { project: Project; language: Language }) {
  const [node, setNode] = useState<string | null>(null)
  const diagram = diagrams[project.id as keyof typeof diagrams]
  if (!diagram) return null
  return <figure className="project-diagram" data-diagram={project.id} data-node-selected={Boolean(node)}>
    <figcaption>{diagram.caption[language]}</figcaption>
    <div className="diagram-network">
      <svg className="diagram-tracks" viewBox="0 0 480 200" preserveAspectRatio="none" aria-hidden="true">
        {diagram.wires.map(path => <g key={path}>
          <path d={path} className="diagram-wire" vectorEffect="non-scaling-stroke" />
          <path d={path} className="diagram-pulse" pathLength="100" vectorEffect="non-scaling-stroke" />
        </g>)}
      </svg>
      <ul aria-label={language === 'es' ? 'Componentes' : 'Components'}>
        {diagram.nodes.map(([label, x, y]) => <li key={label} style={{ '--node-x': `${x}%`, '--node-y': `${y}%` } as CSSProperties}>
          <button type="button" aria-pressed={node === label} onClick={() => setNode(node === label ? null : label)}>{label}</button>
        </li>)}
      </ul>
    </div>
    <p className="diagram-readout" aria-live="polite">
      <span key={node ?? ''}>{node ? roles[project.id]?.[node]?.[language] : language === 'es' ? 'Selecciona un componente' : 'Select a component'}</span>
    </p>
  </figure>
}
