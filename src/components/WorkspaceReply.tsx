import { profileAnswers, technologyUsage } from '../data/profileAnswers'
import { contributionHighlight, projectEvidence } from '../data/projectEvidence'
import { experienceCopy } from '../data/experienceCopy'
import type { ModelAction } from '../engine/modelCorpus'
import { education, experiences } from '../data/portfolioData'
import type { Workspace } from '../engine/intentPlanner'
import { useLanguage, usePortfolio } from '../state/usePortfolioState'
import HostedAnswer from './HostedAnswer'

export default function WorkspaceReply({ workspace, open, onClose }: {
  workspace: Workspace
  open: boolean
  onClose: () => void
}) {
  const { language, t } = useLanguage()
  const { executeAction, moveTo } = usePortfolio()
  const es = language === 'es'
  const { careerEntry, profileQuestion, projectId, result, layout, route } = workspace
  const answer = profileQuestion ? profileAnswers[profileQuestion] : undefined
  const careerRole = experiences.find(role => role.id === careerEntry)
  const careerTitle = careerEntry === 'education' ? education.institution
    : careerEntry === 'competitions' ? 'InnovaTecNM' : careerRole?.company
  const careerDescription = careerEntry === 'education' ? `${education.degree[language]}. ${education.status[language]}.`
    : careerEntry === 'competitions' ? (es ? 'Puedes ver qué desarrollé en la prótesis transfemoral, el brazo robótico y OcuScan.' : 'See what I built for the transfemoral prosthesis, the robotic arm and OcuScan.') : undefined
  const cases = result.matches.map(({ project }) => project)
  const evidence = route.includes('projects') ? cases.map(project => ({
    project,
    highlight: project.id === projectId && workspace.workSample ? undefined : projectEvidence[project.id]?.highlight,
  })) : []
  const entries = result.technologies.flatMap(name => technologyUsage.filter(entry => entry.name === name))
  const roles = answer?.experienceIds?.flatMap(id => experiences.filter(role => role.id === id))
  const currentCase = cases.find(project => project.id === projectId)
  const sample = projectId ? projectEvidence[projectId]?.samples?.find(item => item.id === workspace.workSample) : undefined
  const contribution = projectId && workspace.highlight === contributionHighlight(projectId)
    ? projectEvidence[projectId]?.contribution[language] : undefined
  const technologies = result.technologies.join(' · ')
  const title = answer?.title[language] ?? careerTitle ?? sample?.title[language] ?? currentCase?.name ?? (layout === 'compare' ? (es ? 'Comparación de proyectos' : 'Project comparison')
    : technologies || t(`nav.${route[0]}`))
  const detail = answer?.description[language] ?? careerDescription ?? sample?.detail[language] ?? contribution
    ?? (currentCase ? t(`case.${currentCase.id}`)
      : layout === 'compare' ? (es ? 'Los casos quedan juntos para comparar su alcance, tecnología y resultados.' : 'The cases are side by side so you can compare scope, stack, and outcomes.')
      : layout === 'split' ? (es ? 'Abrí las dos secciones en paralelo. Puedes intercambiar su orden.' : 'Both sections are open side by side. You can swap their order.')
      : technologies ? (es ? 'Filtré el catálogo y enlacé las tecnologías con los casos que las usan.' : 'I filtered the catalog and linked the technologies to the cases that use them.')
      : route.length > 1 ? (es ? 'Reorganicé las secciones en el orden que pediste.' : 'I reordered the sections as requested.')
      : (es ? 'Esta sección está al frente de la vista.' : 'This section is at the front of the view.'))

  const followUps: { label: string; action: ModelAction }[] = []
  if (layout === 'focus' && route.includes('projects') && !projectId && cases.length > 1) {
    followUps.push({ label: es ? 'Comparar la selección' : 'Compare the selection', action: { kind: 'compare', scope: 'visible' } })
  }

  return <section id="workspace-reply" className="workspace-reply" hidden={!open} aria-labelledby="workspace-reply-title">
    <div className="workspace-reply-inner">
      <header>
        <h2 id="workspace-reply-title">{title}</h2>
        <button type="button" onClick={onClose} aria-label={es ? 'Cerrar respuesta' : 'Close answer'}>×</button>
      </header>
      {workspace.hostedAnswer ? <HostedAnswer answer={workspace.hostedAnswer} /> : careerRole ? <>
        <p>{t(`experience.${careerRole.id}.role`)} · {es ? experienceCopy[careerRole.id].period : careerRole.period}</p>
        <p>{es ? experienceCopy[careerRole.id].details[0] : careerRole.description[0]}</p>
      </> : <p>{detail}</p>}
      {entries.length > 0 && <dl className="profile-usage">
        {entries.map(entry => <div key={entry.name}>
          <dt><button type="button" onClick={() => { executeAction({ kind: 'technology', name: entry.name }, entry.name); onClose() }}
            aria-label={es ? `Ver proyectos con ${entry.name}` : `See projects using ${entry.name}`}>
            {entry.name} <span aria-hidden="true">↗</span>
          </button></dt>
          <dd>{entry.projects.length} {es ? 'proyectos' : 'projects'} · {entry.roles.length} {es ? 'puestos' : 'roles'}</dd>
        </div>)}
      </dl>}
      {(evidence.length > 0 || route[0] === 'experience' && roles?.length) ? <ul className="workspace-evidence" aria-label={es ? 'Ver casos y referencias' : 'View cases and references'}>
        {evidence.map(({ project, highlight }) => <li key={project.id}>
          <a href={highlight ? `#evidence-${highlight.id}` : `#case-${project.id}`} onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            if (project.id === projectId && highlight?.id === workspace.highlight && !workspace.workSample) moveTo('projects')
            else if (!executeAction({ kind: 'project', id: project.id, highlight: highlight?.id }, highlight?.label[language] ?? project.name)) return
            event.preventDefault()
            onClose()
          }}>{highlight?.label[language] ?? project.name} <span aria-hidden="true">↗</span></a>
        </li>)}
        {route[0] === 'experience' && roles?.map(role => <li key={role.id}>
          <a href={`#work-${role.id}`} onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            if (!executeAction({ kind: 'section', module: 'experience', careerEntry: role.id }, role.company)) return
            event.preventDefault()
            onClose()
          }}>{role.company} <span aria-hidden="true">↗</span></a>
        </li>)}
      </ul> : null}
      {followUps.length > 0 && <div className="workspace-follow-ups">
        {followUps.map(({ label, action }) => <button key={label} className="workspace-follow-up" type="button"
          onClick={() => { if (executeAction(action, label)) onClose() }}>
          {label} <span aria-hidden="true">↵</span>
        </button>)}
      </div>}
    </div>
  </section>
}
