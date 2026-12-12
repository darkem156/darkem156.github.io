import { MAX_COMMAND_LENGTH } from '../engine/hybridContract'
import { useRef, useState } from 'react'
import { explore, projectTopics, topicLabels } from '../engine/semanticEngine'
import type { Topic } from '../engine/semanticEngine'
import { usePortfolio, useLanguage } from '../state/usePortfolioState'
import { projects } from '../data/portfolioData'
import { rankWithModel } from '../engine/modelClient'
import { planFromModel } from '../engine/modelPlanner'

const profiles: Topic[] = ['ai', 'backend', 'cloud', 'frontend']
const colors = { ai: '#ffdb79', backend: '#d1d3ff', cloud: '#ffc5ae', frontend: '#b8f1db' }
const diagramLabels: Record<string, string> = {
  'urbaniaplaneacion-saas': 'Urbania Planeación',
  'ai-legal-research': 'AI Legal Research',
  'kenduit-platform': 'KENDUIT',
  'portfolio-intent-driven': 'Adaptive Portfolio',
  ocuscan: 'OcuScan',
  'transfemoral-prosthesis': 'StepBionic',
  'robotic-arm': 'Vidaxi Bot',
}
const graphOrder = Object.keys(diagramLabels)
const catalog = [...projects].sort((a, b) => graphOrder.indexOf(a.id) - graphOrder.indexOf(b.id))
const graphPosition = (index: number, count: number) => count === 1 ? .5 : .16 + .68 * index / (count - 1)

export default function SearchBar() {
  const { mapResult: result, setMapResult } = usePortfolio()
  const { language, t } = useLanguage()
  const es = language === 'es'
  const [picked, setPicked] = useState<{ id: string; result: typeof result } | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState('')
  const [running, setRunning] = useState(false)
  const [error, setError] = useState(false)
  const request = useRef(0)
  const found = result?.matches ?? []
  const activeProject = (picked && picked.result === result ? catalog.find(project => project.id === picked.id) : found[0]?.project) ?? catalog[0]
  const activeMatch = found.find(match => match.project.id === activeProject.id)
  const featuredTopics = result?.topics ?? []
  const label = (topic: Topic) => topicLabels[topic][language]
  const matchedAreas = activeMatch?.signals.flatMap(signal => signal.kind === 'concept' ? [label(signal.value)]
    : signal.kind === 'technology' ? [signal.value] : []) ?? []
  const target = result?.target

  function stopSearch() {
    request.current++
    setRunning(false)
    setError(false)
  }

  function filter(query: string, topic?: Topic) {
    stopSearch()
    setDraft(query)
    setMapResult(query || topic ? explore(query, topic) : null)
  }

  async function search() {
    const query = draft.trim()
    if (!query) {
      filter('')
      return
    }
    const id = ++request.current
    setRunning(true)
    setError(false)
    try {
      const ranks = await rankWithModel(query)
      if (id !== request.current) return
      const plan = planFromModel(query, ranks, { result: null, workspace: null })
      setMapResult(plan.kind === 'workspace' ? plan.workspace.result : plan.kind === 'unresolved' ? plan.result : explore(query))
    } catch {
      if (id === request.current) setError(true)
    } finally {
      if (id === request.current) setRunning(false)
    }
  }

  const searchStatus = running ? (es ? 'Buscando proyectos…' : 'Finding projects…')
    : error ? (es ? 'El modelo local no se pudo cargar. Puedes reintentar.' : 'The local model failed to load. You can retry.')
    : found.length ? (es ? `${found.length} proyectos relacionados` : `${found.length} related projects`)
    : result ? (es ? 'Sin proyectos relacionados.' : 'No related projects.')
    : (es ? 'Selecciona un área o un nodo para explorar sus conexiones.' : 'Select a topic or node to explore its connections.')

  return (
    <section id="search" className="discovery" aria-labelledby="search-heading">
      <header className="discovery-header editorial-header" data-arrival>
        <div>
          <h2 id="search-heading">{t('nav.search')}</h2>
          <p>{es ? 'Elige un área para ver qué proyectos la ponen en práctica.' : 'Pick an area to see which projects put it into practice.'}</p>
        </div>
        <form role="search" className="discovery-form" onSubmit={event => { event.preventDefault(); void search() }}>
          <label className="sr-only" htmlFor="portfolio-query">{es ? 'Buscar en el portafolio' : 'Search the portfolio'}</label>
          <span className="discovery-search-icon" aria-hidden="true" />
          <input ref={input} id="portfolio-query" type="search" value={draft} maxLength={MAX_COMMAND_LENGTH}
            placeholder={es ? 'Ej. RAG y Python' : 'e.g. RAG and Python'}
            onChange={event => { stopSearch(); setDraft(event.target.value) }}
            onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); filter('') } }}
          />
          <button type="submit" disabled={running}>{es ? 'Explorar' : 'Explore'}</button>
        </form>
      </header>
      <div className="discovery-stage" data-arrival>
        <div className="graph-area" aria-label={es ? 'Mapa de temas y proyectos' : 'Map of topics and projects'}>
          <div className="graph-labels" aria-hidden="true"><span>{es ? 'ÁREAS' : 'FOCUS AREAS'}</span><span>{es ? 'PROYECTOS' : 'PROJECTS'}</span></div>
          <div className="graph-canvas" style={catalog.length > 4 ? { minHeight: catalog.length * 60 } : undefined}>
            <svg className="graph-edges" viewBox="0 0 650 326" preserveAspectRatio="none" aria-hidden="true">
              {profiles.flatMap((topic, index) => catalog.map((project, output) => {
                const projectAreas = projectTopics(project)
                if (!projectAreas.includes(topic)) return null
                const selected = activeProject.id === project.id
                const matched = found.some(match => match.project.id === project.id)
                const traced = matched && (featuredTopics.includes(topic) || !projectAreas.some(area => featuredTopics.includes(area)))
                const from = graphPosition(index, profiles.length) * 326
                const to = graphPosition(output, catalog.length) * 326
                const line = `M 118 ${from} C 285 ${from}, 366 ${to}, 530 ${to}`
                return <g key={`${topic}-${project.id}`} className={traced ? 'edge edge-live' : selected ? 'edge edge-selected' : 'edge'} style={{ color: colors[topic] }}>
                  <path d={line} className="edge-base" vectorEffect="non-scaling-stroke" />
                  {(selected || traced || projectAreas[0] === topic) && <path d={line} className={selected || traced ? 'edge-signal' : 'edge-signal edge-signal-ambient'} pathLength={100} vectorEffect="non-scaling-stroke" />}
                </g>
              }))}
            </svg>
            {profiles.map((topic, index) => <button key={topic} type="button"
              className={`graph-node graph-topic${featuredTopics.includes(topic) ? ' graph-lit' : ''}`}
              style={{ top: `${graphPosition(index, profiles.length) * 100}%`, color: colors[topic] }}
              aria-pressed={result?.profile === topic} onClick={() => filter('', result?.profile === topic ? undefined : topic)}>
              <span aria-hidden="true" className="graph-dot" />{label(topic)}
            </button>)}
            {catalog.map((project, index) => <button key={project.id} type="button"
              className={`graph-node graph-project${activeProject.id === project.id ? ' graph-selected' : ''}${found.some(match => match.project.id === project.id) ? ' graph-lit' : ''}`}
              style={{ top: `${graphPosition(index, catalog.length) * 100}%` }} aria-pressed={activeProject.id === project.id}
              onClick={() => setPicked({ id: project.id, result })}>
              {diagramLabels[project.id] ?? project.name}<span aria-hidden="true" className="graph-dot" />
            </button>)}
          </div>
        </div>
        <aside className="graph-inspector">

          <div className="graph-inspector-body" key={activeProject.id}>
            <h3>{activeProject.name}</h3>
            <p>{language === 'es' ? t(`case.${activeProject.id}`) : activeProject.description}</p>
            {matchedAreas.length > 0 && <p className="graph-match">
              {es ? 'Coincide con' : 'Matches'} <strong>{[...new Set(matchedAreas)].join(' · ')}</strong>
            </p>}
            <div className="graph-tech">
              {activeProject.technologies.slice(0, 4).map(tech => <button type="button" key={tech} onClick={() => filter(tech)}>{tech}</button>)}
            </div>
            <a className="graph-case-link" href={`#case-${activeProject.id}`}>{es ? 'Abrir proyecto' : 'Open project'}</a>
          </div>
        </aside>
      </div>
      <div className="discovery-status" aria-live="polite" aria-atomic="true">
        <span><i aria-hidden="true" />{searchStatus}</span>
        {result && <div>
          {target && <a href={`#${target}`}>{t(`nav.${target}`)}</a>}
          <button type="button" onClick={() => { filter(''); input.current?.focus({ preventScroll: true }) }}>{es ? 'Limpiar' : 'Clear'}</button>
        </div>}
      </div>
    </section>
  )
}
