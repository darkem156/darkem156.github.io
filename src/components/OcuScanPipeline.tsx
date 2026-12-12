import { useState } from 'react'
import type { Language } from '../state/usePortfolioState'
import './ocuscan-pipeline.css'

const exams = {
  external: {
    label: { es: 'Examen externo', en: 'External exam' },
    model: 'MAHILA',
    input: { es: 'Imagen del ojo externo', en: 'External eye image' },
    purpose: { es: 'Procesa una región candidata de la conjuntiva para el módulo de tamizaje.', en: 'Processes a candidate conjunctival region for the screening module.' },
  },
  retina: {
    label: { es: 'Fondo de ojo', en: 'Fundus exam' },
    model: 'RETFound',
    input: { es: 'Imagen de fondo de ojo', en: 'Retinal fundus image' },
    purpose: { es: 'Procesa la fotografía de retina con el modelo especializado de esa ruta.', en: 'Processes the retinal photograph with the model specialized for this route.' },
  },
} as const
const modes = ['external', 'retina'] as const

export default function OcuScanPipeline({ language }: { language: Language }) {
  const es = language === 'es'
  const [mode, setMode] = useState<(typeof modes)[number]>('external')
  const exam = exams[mode]

  return <section className="ocuscan-pipeline" aria-labelledby="ocuscan-pipeline-title">
    <header>
      <h4 id="ocuscan-pipeline-title">{es ? 'Dos rutas de inferencia' : 'Two inference paths'}</h4>
      <p>{es ? 'El tipo de imagen determina qué modelos ejecuta el servidor local.' : 'The image type determines which models the local server runs.'}</p>
    </header>
    <div className="ocuscan-modes" role="group" aria-label={es ? 'Tipo de examen' : 'Exam type'}>
      {modes.map(item => <button type="button" key={item} aria-pressed={item === mode} onClick={() => setMode(item)}>
        {exams[item].label[language]}
      </button>)}
    </div>
    <ol className="ocuscan-flow" key={mode}>
      <li><span>Flutter</span><strong>{exam.input[language]}</strong></li>
      <li><span>{es ? 'FastAPI local' : 'Local FastAPI'}</span><strong>{exam.model} + EyeCLIP</strong></li>
      <li><span>{es ? 'Reporte' : 'Report'}</span><strong>{es ? 'Resultados por ojo' : 'Results by eye'}</strong></li>
    </ol>
    <p className="ocuscan-explanation" role="status">
      <strong>{exam.model}</strong> {exam.purpose[language]} <strong>EyeCLIP</strong> {es ? 'aporta una señal experimental separada.' : 'provides a separate experimental signal.'}
    </p>
    <p className="ocuscan-note">{es ? 'Esta muestra ilustra la arquitectura del prototipo. Los resultados del sistema se diseñaron para investigación y demostración.' : 'This walkthrough illustrates the prototype architecture. The system outputs were designed for research and demonstrations.'}</p>
  </section>
}
