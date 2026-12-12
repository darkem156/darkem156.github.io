import { useEffect, useState } from 'react'
import type { Language } from '../state/usePortfolioState'
import './urbania-walkthrough.css'

const stages = [
  {
    label: { es: 'Consulta', en: 'Query' },
    stack: 'React → Django',
    detail: {
      es: 'La pantalla envía la pregunta con el agente y la conversación activos. Django prepara el contexto y los documentos adjuntos.',
      en: 'The UI sends the question with the active agent and thread. Django prepares the context and any attached documents.',
    },
    code: 'submit({ agentId, threadId, question })',
  },
  {
    label: { es: 'Fuentes', en: 'Sources' },
    stack: 'Django → RAG',
    detail: {
      es: 'El backend busca solo en los documentos asignados al agente, ordena los fragmentos y conserva la referencia al documento y la sección.',
      en: 'The backend searches the documents assigned to the agent, ranks passages and keeps a reference to each document and section.',
    },
    code: 'corpus = documents.for_agent(agent_id)\nquery_vector = embed(question)\npassages = rank_by_cosine(query_vector, corpus)\ncontext = passages[:limit]',
  },
  {
    label: { es: 'Respuesta', en: 'Answer' },
    stack: 'llama.cpp → React',
    detail: {
      es: 'llama.cpp recibe los fragmentos como contexto y transmite la respuesta por partes. React vincula cada referencia al texto que la respalda.',
      en: 'llama.cpp receives the passages as context and streams the answer. React links each reference to its supporting text.',
    },
    code: 'for chunk in model.stream(question, context):\n    yield chunk\n\nyield source_references(context)',
  },
] as const

const scenario = {
  question: { es: '¿Qué adjunto para abrir un expediente?', en: 'What do I attach to open an application?' },
  source: { es: 'Guía de trámites · § 1', en: 'Application guide · § 1' },
  passage: {
    es: 'Para abrir un expediente, adjunta la solicitud firmada, una identificación y el plano de ubicación del predio.',
    en: 'To open an application, attach the signed request, a form of identification and the site location plan.',
  },
  answer: {
    es: 'Adjunta tres documentos: la solicitud firmada, una identificación y el plano de ubicación.',
    en: 'Attach three documents: the signed request, a form of identification and the site location plan.',
  },
}

export default function UrbaniaWalkthrough({ language, showSource = false }: { language: Language; showSource?: boolean }) {
  const es = language === 'es'
  const last = stages.length - 1
  const [active, setActive] = useState(showSource ? last : 0)
  const [playing, setPlaying] = useState(false)
  const [sourceOpen, setSourceOpen] = useState(showSource)
  const current = stages[active]

  useEffect(() => {
    if (!playing || active === last) return
    const timer = window.setTimeout(() => {
      setActive(active + 1)
      if (active + 1 === last) setPlaying(false)
    }, 1550)
    return () => window.clearTimeout(timer)
  }, [active, last, playing])

  function select(step: number) {
    setPlaying(false)
    setActive(step)
    setSourceOpen(false)
  }

  function play() {
    if (active === last) {
      setActive(0)
      setSourceOpen(false)
    }
    setPlaying(true)
  }

  const conversation = es ? 'Apertura de expediente' : 'Opening an application'
  const agent = es ? 'Urbanismo' : 'Urban planning'
  return <section id="evidence-urbi-retrieval" className="urbania-story" aria-labelledby="urbi-story-title" data-stage={active}>
    <header className="urbania-exhibit-heading">
      <h4 id="urbi-story-title">{es ? 'De la pregunta a la fuente' : 'From question to source'}</h4>
      <p>{es ? 'Recreación de Urbi con un expediente de ejemplo.' : 'A recreation of Urbi with a sample application.'}</p>
    </header>

    <div className="urbania-body">
      <div className="urbi-product" aria-label={es ? 'Interfaz de Urbi' : 'Urbi interface'}>
        <aside className="urbi-sidebar" aria-label={es ? 'Conversaciones de Urbi' : 'Urbi conversations'}>
          <div className="urbi-sidebar-heading">
            <strong>Urbi</strong>
            <span>{es ? 'Tu asistente' : 'Your assistant'} · {agent}</span>
          </div>
          <div className="urbi-thread">
            <span className="urbi-avatar" aria-hidden="true">U</span>
            <strong>{conversation}</strong>
          </div>
        </aside>
        <div className="urbi-conversation">
          <div className="urbi-thread-header">
            <span className="urbi-agent-icon" aria-hidden="true">U</span>
            <div>
              <strong>{conversation}</strong>
              <span>Urbi · {agent} (RAG)</span>
            </div>
          </div>
          <div className="urbi-transcript" aria-live="polite">
            {active === 0 ? <div className="urbi-empty">
              <span className="urbi-agent-icon" aria-hidden="true">U</span>
              <strong>{es ? 'Urbi · Urbanismo' : 'Urbi · Urban planning'}</strong>
              <p>{es ? 'Pregúntame algo sobre las referencias de Urbanismo' : 'Ask me about the urban planning references'}</p>
            </div> : <p className="urbi-message-own">{scenario.question[language]}</p>}
            {active === 1 && <p className="urbi-loading"><i aria-hidden="true" />
              {es ? 'Consultando las referencias…' : 'Searching the references…'}
            </p>}
            {active === 2 && <div className="urbi-reply-row">
              <span className="urbi-avatar urbi-avatar-assistant" aria-hidden="true">U</span>
              <div className="urbi-message-assistant">
                <p>{scenario.answer[language]}</p>
                <button type="button" className="urbi-reference-toggle" aria-expanded={sourceOpen} aria-controls="urbi-demo-source"
                  onClick={() => setSourceOpen(open => !open)}>
                  <span className="urbi-document-icon" aria-hidden="true" />
                  {es ? '1 fragmento de referencias' : '1 reference passage'}
                  <span className="urbi-chevron" aria-hidden="true" />
                </button>
                <figure id="urbi-demo-source" className="urbi-reference" hidden={!sourceOpen}>
                  <figcaption>{scenario.source[language]}</figcaption>
                  <blockquote>{scenario.passage[language]}</blockquote>
                </figure>
              </div>
            </div>}
          </div>
          <form className="urbi-composer" onSubmit={event => {
            event.preventDefault()
            if (active === 0) { setActive(1); setPlaying(true) }
          }}>
            <label className="sr-only" htmlFor="urbi-demo-prompt">{es ? 'Consulta de ejemplo' : 'Sample prompt'}</label>
            <textarea id="urbi-demo-prompt" rows={2} readOnly value={active === 0 ? scenario.question[language] : ''}
              placeholder={es ? 'Escribe tu pregunta…' : 'Type your question…'} />
            {active === 1 && playing
              ? <button type="button" className="urbi-send urbi-stop" onClick={() => setPlaying(false)}>{es ? 'Detener' : 'Stop'}</button>
              : <button type="submit" className="urbi-send" disabled={active !== 0}>{es ? 'Enviar' : 'Send'}</button>}
          </form>
        </div>
      </div>

      <div className="urbania-inspector">
        <div className="urbania-flow-stages" role="group" aria-label={es ? 'Etapas del recorrido' : 'Walkthrough stages'}>
          {stages.map((stage, index) => <button key={stage.stack} type="button" aria-pressed={active === index}
            onClick={() => select(index)}>{stage.label[language]}</button>)}
        </div>
        <div className="urbania-story-system">
          <span className="urbania-inspector-stack">{current.stack}</span>
          <p>{current.detail[language]}</p>
          <details>
            <summary>{es ? 'Pseudocódigo de esta etapa' : 'Pseudocode for this step'}</summary>
            <pre><code>{current.code}</code></pre>
          </details>
        </div>
        <div className="urbania-playback">
          <button type="button" className="text-control" onClick={playing ? () => setPlaying(false) : play}>
            {playing ? (es ? 'Pausar' : 'Pause') : (es ? 'Reproducir recorrido' : 'Play walkthrough')}
          </button>
          {active < last && <button type="button" className="text-control" onClick={() => select(active + 1)}>
            {es ? 'Siguiente etapa' : 'Next step'} <span aria-hidden="true">→</span>
          </button>}
        </div>
      </div>
    </div>
  </section>
}
