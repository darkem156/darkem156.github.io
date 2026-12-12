import { contactLinks, experiences, projects } from '../data/portfolioData.ts'
import { contributionHighlight, projectEvidence } from '../data/projectEvidence.ts'
import { defaultOrder, type Destination, type Module, type Workspace } from './intentPlanner.ts'
import { experimentEvidence } from './experiments.ts'

export type PublicDestination = {
  module: Module | 'hero'
  destination: Destination
  projectId?: string
  experienceId?: string
  catalog?: true
}

export const consoleCase = {
  module: 'projects', destination: 'evidence-portfolio-console', projectId: 'portfolio-intent-driven',
} as const

export function presentWorkspace(view: Workspace): Workspace {
  if (!view.route.includes('architecture')) return view
  const hasProjectView = view.route.includes('projects')
  const route = hasProjectView ? view.route.filter(module => module !== 'architecture')
    : view.route.map(module => module === 'architecture' ? consoleCase.module : module)
  const layout = route.length === 1 && (view.layout === 'split' || view.layout === 'route') ? 'browse' : view.layout
  return {
    ...view,
    route,
    layout,
    destination: hasProjectView && view.destination !== 'architecture' ? view.destination
      : route[0] === 'projects' && !hasProjectView ? consoleCase.destination : route[0],
    result: { ...view.result, target: route[0] },
    ...(hasProjectView ? {} : { projectId: consoleCase.projectId, highlight: 'portfolio-console' }),
  }
}

export function publicDestination(hash: string): PublicDestination | null {
  const id = hash.replace(/^#/, '')
  if (!id || id === 'hero') return { module: 'hero', destination: 'hero' }
  if (id === 'architecture' || id === 'experiments' || id === 'ranking-trace') return consoleCase
  const section = defaultOrder.find(module => module === id)
  if (section) return { module: section, destination: section, catalog: section === 'projects' ? true : undefined }

  const project = projects.find(({ id: projectId }) => {
    if (id === `case-${projectId}`) return true
    const evidence = projectEvidence[projectId]
    return evidence && (id === `evidence-${projectId}` || id === `evidence-${contributionHighlight(projectId)}`
      || (evidence.highlight && id === `evidence-${evidence.highlight.id}`)
      || evidence.samples?.some(sample => id === `evidence-${projectId}-${sample.id}`))
  })
  if (project) {
    const destination: Destination = id === `evidence-${project.id}` ? `case-${project.id}` : id as `case-${string}` | `evidence-${string}`
    return { module: 'projects', destination, projectId: project.id }
  }
  if (id === 'work-competitions') return { module: 'experience', destination: id }
  const role = experiences.find(entry => id === `work-${entry.id}`)
  if (role || id === 'work-education') {
    return { module: 'experience', destination: `work-${role?.id ?? 'education'}`, experienceId: role?.id }
  }
  const contact = (Object.keys(contactLinks) as (keyof typeof contactLinks)[]).find(channel => id === `contact-${channel}`)
  if (contact) return { module: 'contact', destination: `contact-${contact}` }
  const experiment = (['retrieval', 'delivery', 'routing'] as const).find(value => id === `demo-${value}`)
  if (experiment) {
    const evidence = experimentEvidence[experiment]
    return { module: 'projects', destination: evidence.anchor, projectId: evidence.projectId }
  }
  return null
}
