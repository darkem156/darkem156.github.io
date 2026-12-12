import { useId, useState } from 'react'
import type { CSSProperties } from 'react'
import type { Language } from '../state/usePortfolioState'
import './robotic-arm-vision.css'

const stages = [
  { id: 'frame', es: 'Imagen', en: 'Frame' },
  { id: 'mask', es: 'Máscara HSV', en: 'HSV mask' },
  { id: 'orientation', es: 'Orientación', en: 'Orientation' },
] as const

export default function RoboticArmVision({ language }: { language: Language }) {
  const [stage, setStage] = useState<(typeof stages)[number]['id']>('orientation')
  const [angle, setAngle] = useState(-28)
  const title = useId()
  const input = useId()
  const es = language === 'es'
  const captions = {
    frame: es ? 'La cámara captura el objeto y el fondo en el mismo cuadro.' : 'The camera captures the object and background in the same frame.',
    mask: es ? 'El filtro HSV conserva los píxeles dentro del intervalo de color.' : 'The HSV filter keeps pixels within the color range.',
    orientation: es ? 'El contorno alargado se ajusta a un rectángulo rotado para estimar el centro y el ángulo.' : 'A rotated rectangle fits the elongated contour to estimate its center and angle.',
  }

  return <section className="arm-vision" aria-labelledby={title}>
    <header>
      <h4 id={title}>{es ? 'Cómo la cámara ubica un lápiz' : 'How the camera locates a pen'}</h4>
      <p>{es ? 'Gira el lápiz de ejemplo y recorre las etapas de visión.' : 'Rotate the sample pen and trace the vision pipeline.'}</p>
    </header>
    <div className="arm-stages" role="group" aria-label={es ? 'Etapa de visión' : 'Vision stage'}>
      {stages.map(item => <button key={item.id} type="button" aria-pressed={stage === item.id}
        onClick={() => setStage(item.id)}>{item[language]}</button>)}
    </div>
    <div className="arm-layout">
      <div className="arm-sensor" data-stage={stage} aria-hidden="true" style={{ '--pen-angle': `${angle}deg` } as CSSProperties}>
        <div className="arm-pen"><div className="arm-pen-shape" /></div>
        {stage === 'orientation' && <><div className="arm-centre" /><span>{angle}°</span></>}
      </div>
      <div className="arm-controls">
        <label htmlFor={input}>{es ? 'Rotación del lápiz' : 'Pen rotation'}</label>
        <output htmlFor={input}>{angle}°</output>
        <input id={input} type="range" min="-75" max="75" value={angle}
          aria-valuetext={es ? `${angle} grados` : `${angle} degrees`}
          onChange={event => setAngle(event.target.valueAsNumber)} />
        <p role="status">{captions[stage]}</p>
      </div>
    </div>
    <p className="arm-caption">{es
      ? 'La escena sintética muestra la etapa de visión publicada en GitHub. En el concurso, esas detecciones alimentaban el cálculo de movimiento del brazo.'
      : 'This synthetic scene illustrates the vision stage published on GitHub. During the competition, camera detections fed into the arm’s motion calculations.'}</p>
  </section>
}
