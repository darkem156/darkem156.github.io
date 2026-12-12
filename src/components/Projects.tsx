import { useLayoutEffect, useState } from 'react'
import { usePortfolio, useLanguage } from '../state/usePortfolioState'
import type { Language } from '../state/usePortfolioState'
import { projects } from '../data/portfolioData'
import type { Project } from '../data/types'
import { contributionHighlight, projectEvidence } from '../data/projectEvidence'
import { topicLabels } from '../engine/semanticEngine'
import ProjectDiagram from './ProjectDiagram'
import PortfolioCaseStudy from './PortfolioCaseStudy'
import SlotCacheBenchmark from './SlotCacheBenchmark'
import UrbaniaWalkthrough from './UrbaniaWalkthrough'
import CheckoutSample from './CheckoutSample'
import OcuScanPipeline from './OcuScanPipeline'
import RoboticArmVision from './RoboticArmVision'
import PortfolioPhotos from './PortfolioPhotos'

const categories = [
  ['All', 'projects.filter.all'], ['Full Stack', 'projects.category.fullstack'],
  ['Backend', 'projects.category.backend'], ['Frontend', 'projects.category.frontend'],
  ['Cloud', 'projects.category.cloud'], ['AI', 'projects.category.ai'],
  ['Engineering', 'projects.category.engineering'],
] as const
type Category = typeof categories[number][0]

const archivedCode = [
  { repo: 'screw-puzzle', title: 'Screw Puzzle', es: 'Proyecto universitario con shaders GLSL y renderizado directo en WebGL', en: 'University project with GLSL shaders and direct WebGL rendering' },
  { repo: 'tap', title: 'TAP', es: 'Proyecto individual con app Flutter y backend para exámenes y asistencia', en: 'Solo project with a Flutter app and backend for exams and attendance' },
  { repo: 'metodos', title: 'Métodos numéricos', es: 'Proyecto individual para resolver y graficar sistemas con métodos numéricos', en: 'Solo project for solving and plotting systems with numerical methods' },
  { repo: 'graficacion', title: 'Graficación', es: 'Ejercicio universitario de transformaciones 3D', en: 'University exercise in 3D transformations' },
  { repo: 'PatsApp', title: 'PatsApp', es: 'Proyecto personal anterior de mensajería con React, Express y MySQL', en: 'Earlier personal messaging project with React, Express and MySQL' },
]

function projectViewCount(visible: number, total: number, language: Language) {
  return language === 'es' ? `${visible} de ${total} proyectos` : `${visible} of ${total} projects`
}

export default function Projects() {
  const { state, dispatch, result, workspace, navigation, catalogVersion, selectProject, rememberRenderedProjects, openProjectCatalog } = usePortfolio()
  const { t, language } = useLanguage()
  const es = language === 'es'
  const [filter, setFilter] = useState<{ key: Category; result: typeof result; catalogVersion: number }>({ key: 'All', result, catalogVersion })
  const [comparison, setComparison] = useState<{ visible: boolean; result: typeof result } | null>(null)
  const comparisonOpen = comparison?.result === result ? comparison.visible : Boolean(workspace?.projectIds?.length || result?.comparison)
  const expandedProject = projects.find(project => project.id === state.expandedProject)
  const activeFilter = filter.result === result && filter.catalogVersion === catalogVersion
    && (!expandedProject || expandedProject.category.includes(filter.key)) ? filter.key : 'All'
  const prioritized = workspace?.projectIds ?? (workspace?.projectId ? [...new Set([workspace.projectId, ...state.priorityProjects])] : state.priorityProjects)

  const rank = (project: Project) => {
    const index = prioritized.indexOf(project.id)
    return index < 0 ? projects.length : index
  }
  const list = projects.filter(project => activeFilter === 'All' || project.category.includes(activeFilter)).sort((a, b) => rank(a) - rank(b))
  const matches = list.filter(project => prioritized.includes(project.id))
  const adaptive = result === workspace?.result && Boolean(result?.semantic) && workspace?.route.includes('projects')
  const combinedTopic = Boolean(result?.technologies.length && result.topics.length)
  const hasExplicitSubset = workspace?.sourceProjectCount !== undefined || Boolean(workspace?.technologyMatch) || combinedTopic
  const scoped = workspace?.route.includes('projects') && (prioritized.length > 0 || hasExplicitSubset)
  const shown = scoped ? list.filter(project => prioritized.includes(project.id) || project.id === state.expandedProject) : list
  const showcase = !workspace && activeFilter === 'All'
  useLayoutEffect(() => {
    rememberRenderedProjects(shown.map(project => project.id))
  }, [shown, rememberRenderedProjects])
  const spotlight = result === workspace?.result ? workspace?.skillSpotlight : undefined
  const separator = workspace?.technologyMatch === 'all' ? (es ? ' y ' : ' and ')
    : workspace?.technologyMatch === 'any' ? (es ? ' o ' : ' or ') : ' · '
  const topicScope = result?.topics.map(topic => topicLabels[topic][language]).join(' · ')
  const technologyScope = result?.technologies.join(separator)
  const excludedScope = workspace?.excludedTechnologies?.length
    ? `${es ? 'Sin' : 'Without'} ${workspace.excludedTechnologies.join(es ? ' ni ' : ' or ')}` : undefined
  const viewScope = workspace?.projectId ? projects.find(project => project.id === workspace.projectId)?.name
    : workspace?.projectScope === 'production' ? (es ? 'Trabajo para empresas' : 'Work for companies')
      : [topicScope, technologyScope, excludedScope].filter(Boolean).join(' · ')
  const viewLabel = workspace?.layout === 'compare' ? (es ? 'Comparación' : 'Comparison')
      : viewScope || (es ? 'Orden de relevancia' : 'Relevance order')
  const selected = shown.find(project => project.id === state.expandedProject)
    ?? shown.find(project => state.selectedProject === project.id) ?? shown[0]
  const compared = workspace?.projectIds?.flatMap(id => projects.filter(project => project.id === id))
    ?? (scoped && hasExplicitSubset ? shown : matches.length > 1 ? matches : list)
  const describe = (project: Project) => {
    const key = `case.${project.id}`
    return es && t(key) !== key ? t(key) : project.description
  }

  function chooseProject(projectId: string) {
    selectProject({ projectId, caseOrder: shown.map(project => project.id) })
  }

  function renderProject(project: Project) {
    const open = state.expandedProject === project.id
    const evidence = projectEvidence[project.id]
    return <article key={project.id} id={`case-${project.id}`} data-arrival data-ranked={prioritized.includes(project.id)} className="case-card">
      {open && !scoped && <button className="text-control case-back-link" type="button" onClick={openProjectCatalog}>
        <span aria-hidden="true">←</span>{es ? 'Volver a todos los proyectos' : 'Back to all projects'}
      </button>}
      <div className="case-overview">
        <div className="case-copy">
          <header>
            <p className="case-type">{project.category.map(category => t(categories.find(([id]) => id === category)?.[1] ?? category)).join(' / ')}</p>
            <h3>{project.name}</h3>
            {project.recognition && <p className="case-recognition">{project.recognition.label[language]}</p>}
          </header>
          <p>{describe(project)}</p>
          {evidence && <div className="case-contribution" id={`evidence-${contributionHighlight(project.id)}`}>
            <h4>{es ? 'Mi contribución' : 'My contribution'}</h4>
            <p>{evidence.contribution[language]}</p>
          </div>}
          <div className="case-actions">
            {project.technologies.length > 0 && <button className="text-control case-expand" type="button" aria-expanded={open} aria-controls={`evidence-${project.id}`}
              onClick={() => dispatch(open ? { type: 'CLOSE_EXPANDED' } : { type: 'EXPAND_PROJECT', projectId: project.id })}>
              {es ? 'Stack del proyecto' : 'Project stack'} <span aria-hidden="true">{open ? '−' : '+'}</span>
            </button>}
            {project.id === 'urbaniaplaneacion-saas' && <a className="text-control case-experiment" href="#evidence-urbi-retrieval">{es ? 'Ver el recorrido de Urbi' : 'See the Urbi walkthrough'}</a>}
            {project.id === 'kenduit-platform' && <a className="text-control case-experiment" href="#evidence-kenduit-platform-payment-confirmation">{es ? 'Simular un evento de pago repetido' : 'Simulate a repeated payment event'}</a>}
            {project.link && <a className="text-control" href={project.link}>{es ? 'Sitio web' : 'Website'}</a>}
            {project.repository && <a className="text-control" href={project.repository}>{es ? 'Ver código en GitHub' : 'View code on GitHub'} <span aria-hidden="true">↗</span></a>}
            {project.recognition?.source && <a className="text-control" href={project.recognition.source}>{es ? 'Programa de la fase regional' : 'Regional event listing'} <span aria-hidden="true">↗</span></a>}
          </div>
          {project.technologies.length > 0 && <div className="case-evidence" id={`evidence-${project.id}`} data-open={open} inert={!open}>
            <div>
              <p className="work-stack">{project.technologies.join(' / ')}</p>
            </div>
          </div>}
        </div>
        <div className="case-visual">
          <ProjectDiagram key={project.id} project={project} language={language} />
          {project.id === 'ocuscan' && <OcuScanPipeline language={language} />}
          {project.id === 'robotic-arm' && <RoboticArmVision language={language} />}
          {project.id === 'ai-legal-research' && <SlotCacheBenchmark language={language} />}
          {evidence?.impact && <div className="case-outcome">
            <h4>{es ? 'Qué cambió' : 'What changed'}</h4>
            <p>{evidence.impact[language]}</p>
          </div>}
        </div>
      </div>
      <PortfolioPhotos anchor={`case-${project.id}`} language={language} />
      <div className="case-details">
        {project.id === 'portfolio-intent-driven' && <PortfolioCaseStudy language={language} />}
        {evidence?.samples && <dl className="case-client case-deliverables">
          {evidence.samples.map(sample => <div key={sample.id}
            id={`evidence-${project.id}-${sample.id}`}
            data-selected={workspace?.projectId === project.id && workspace.workSample === sample.id}>
            <dt>{sample.link
              ? <a href={sample.link}>{sample.title[language]} <span aria-hidden="true">↗</span></a>
              : sample.title[language]}</dt>
            <dd>
              <p>{sample.detail[language]}</p>
              {sample.stack.length > 0 && <p className="work-stack">{sample.stack.join(' / ')}</p>}
              {sample.id === 'payment-confirmation' && <CheckoutSample language={language} />}
            </dd>
          </div>)}
        </dl>}
      </div>
      {project.id === 'urbaniaplaneacion-saas' && <UrbaniaWalkthrough
        key={navigation?.destination === 'evidence-urbi-retrieval' ? workspace?.query ?? navigation.destination : undefined}
        language={language}
        showSource={navigation?.destination === 'evidence-urbi-retrieval'}
      />}
    </article>
  }

  return <section id="projects" className="editorial-section project-index" aria-labelledby="project-title">
    <header className="editorial-header project-heading" data-arrival>
      <div>
        <h2 id="project-title">{t('nav.projects')}</h2>
      </div>
      <div className="project-tools">
        <label className="project-filter">
          <span>{es ? 'Área' : 'Area'}</span>
          <select aria-label={es ? 'Filtrar proyectos por área' : 'Filter projects by area'}
            value={scoped && activeFilter === 'All' ? '' : activeFilter}
            onChange={event => {
              const key = event.target.value as Category
              if (key === 'All' && scoped) {
                openProjectCatalog()
                return
              }
              selectProject(null)
              setFilter({ key, result, catalogVersion })
            }}>
            {scoped && <option value="" disabled>{es ? 'Selección de la consulta' : 'Query selection'}</option>}
            {categories.map(([key, label]) => <option key={key} value={key}>
              {key === 'All' ? (es ? 'Todos los proyectos' : 'All projects') : t(label)}
            </option>)}
          </select>
        </label>
        {compared.length > 1 && <button className="project-compare" type="button" aria-expanded={comparisonOpen}
          onClick={() => setComparison({ visible: !comparisonOpen, result })}>
          {comparisonOpen ? (es ? 'Cerrar comparación' : 'Close comparison') : (es ? 'Comparar proyectos' : 'Compare projects')}
        </button>}
      </div>
    </header>
    {!adaptive && spotlight && <p className="case-spotlight">
      <strong>{spotlight}</strong> · {es ? 'Proyectos con esta tecnología' : 'Projects using this technology'}
    </p>}
    {(adaptive || scoped) && <div className="case-live-scope" key={workspace?.query} aria-live="polite">
      <div>
        <strong>{viewLabel}</strong>
        <p>{scoped && !shown.length
          ? (workspace?.sourceProjectCount !== undefined
            ? (es ? 'Ningún proyecto de la selección coincide con el filtro.' : 'No projects in the selection match this filter.')
            : (es ? 'No hay proyectos publicados para esta combinación.' : 'There are no published projects for this combination.'))
          : projectViewCount(shown.length, scoped ? projects.length : list.length, language)}
          {shown.length > 1 && workspace?.layout !== 'compare' && ` · ${es ? 'ordenados por relevancia' : 'ranked by relevance'}`}</p>
      </div>
    </div>}
    {compared.length > 1 && comparisonOpen && <div className="compare-area">
      {workspace?.layout === 'compare' && result === workspace.result ? <div className="case-duel" role="region" aria-label={es ? 'Comparación de proyectos' : 'Project comparison'}>
        {compared.map(project => <article key={project.id} data-case={project.id}>
          <h3>{project.name}</h3>
          <p>{describe(project)}</p>
          <p className="work-stack">{project.technologies.slice(0, 4).join(' / ')}</p>
          <a className="text-control" href={`#case-${project.id}`}>{es ? 'Abrir caso' : 'Open case'} <span aria-hidden="true">↗</span></a>
        </article>)}
      </div> : <div className="compare-scroll" role="region" tabIndex={0} aria-label={es ? 'Comparación de proyectos' : 'Project comparison'}>
        <table>
          <thead><tr><th scope="col">{es ? 'Proyecto' : 'Project'}</th><th scope="col">{es ? 'Solución' : 'Solution'}</th><th scope="col">Stack</th></tr></thead>
          <tbody>{compared.map(project => <tr key={project.id}>
            <th scope="row"><a href={`#case-${project.id}`}>{project.name}</a></th>
            <td>{describe(project)}</td><td>{project.technologies.slice(0, 4).join(' · ')}</td>
          </tr>)}</tbody>
        </table>
      </div>}
    </div>}
    {selected && <div className="case-workbench" data-adapted={Boolean(adaptive)}>
      {shown.length > 1 && <label className="case-picker">
        <span>{es ? 'Elegir proyecto' : 'Choose project'}</span>
        <select value={selected.id} onChange={event => chooseProject(event.target.value)}>
          {shown.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
        </select>
      </label>}
      {shown.length > 1 && <div className="case-register" data-showcase={showcase} role="group" aria-label={es ? 'Seleccionar proyecto' : 'Select project'}>
        {shown.map(project => {
          const summary = showcase ? projectEvidence[project.id]?.catalogSummary?.[language] : undefined
          return <button key={project.id} type="button" data-case={project.id} data-professional={Boolean(summary)} aria-pressed={selected.id === project.id}
            onClick={() => chooseProject(project.id)}>
            <span>{project.name}</span>
            {summary && <small>{summary}</small>}
          </button>
        })}
      </div>}
      <div className="case-grid" key={adaptive ? selected.id : undefined}>{renderProject(selected)}</div>
    </div>}
    {!list.length && <p>{t('projects.emptyState')}</p>}
    <details className="public-code" data-arrival>
      <summary>{es ? 'Archivo de proyectos' : 'Project archive'}</summary>
      <ul>{archivedCode.map(item => <li key={item.repo}>
        <a href={`https://github.com/darkem156/${item.repo}`}>
          <strong>{item.title}</strong><span>{item[language]}</span><span className="public-code-arrow" aria-hidden="true">↗</span>
        </a>
      </li>)}</ul>
    </details>
  </section>
}
