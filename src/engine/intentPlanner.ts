import type { WorkSampleId } from '../data/projectEvidence'
import type { ModelAction, UnavailableScope } from './modelCorpus'
import type { ProfileQuestion } from '../data/profileAnswers'
import type { HostedAnswer } from './hybridContract'
import type { ContactChannel } from '../data/portfolioData'
import { projects } from '../data/portfolioData.ts'
import { explore, normalize } from './semanticEngine.ts'
import type { Exploration } from './semanticEngine.ts'
import type { Experiment } from './experiments.ts'
import { experimentEvidence, experimentFromQuery } from './experiments.ts'

export const defaultOrder = ['projects', 'experience', 'skills', 'search', 'contact'] as const
export type PageSection = typeof defaultOrder[number]
export type Module = PageSection | 'architecture'
export type Destination = Module | `contact-${ContactChannel}` | `work-${string}` | `case-${string}` | `evidence-${string}`
  | 'hero'
type Layout = 'browse' | 'inspect' | 'compare' | 'route' | 'split' | 'focus'

export interface Workspace {
  layout: Layout
  route: Module[]
  destination: Destination
  projectId?: string
  highlight?: string
  workSample?: WorkSampleId
  contactChannel?: ContactChannel
  careerEntry?: string
  projectIds?: string[]
  caseOrder?: string[]
  profileQuestion?: ProfileQuestion
  skillSpotlight?: string
  projectScope?: 'production' | 'relevance'
  technologyMatch?: 'all' | 'any'
  excludedTechnologies?: string[]
  sourceProjectCount?: number
  experiment?: Experiment
  hostedAnswer?: HostedAnswer
  result: Exploration
}

export type IntentChoice = Extract<ModelAction, { kind: 'section' | 'project' | 'profile' | 'demo' }>

export type IntentPlan =
  | { kind: 'workspace'; workspace: Workspace }
  | { kind: 'restore' }
  | { kind: 'next'; destination: Module }
  | { kind: 'unresolved'; result: Exploration; tone?: 'casual'; scope?: UnavailableScope; availableTechnology?: string; choices?: IntentChoice[]; hostedAnswer?: HostedAnswer }

export interface IntentContext {
  result: Exploration | null
  workspace: Workspace | null
  currentModule?: Module
  selectedProject?: string
  visibleCaseOrder?: string[]
  renderedProjectIds?: string[]
}

const sectionWords: Record<Module, RegExp> = {
  search: /\b(explorador|explorer|mapa|grafo|graph|knowledge map)\b/,
  projects: /\b(proyectos?|projects?|casos? de estudio|case stud(?:y|ies)|trabajos|portfolio pieces|examples? of (?:his|your) work|que (?:ha |has )?construido|what (?:have you|has emmanuel) (?:built|made))\b/,
  experience: /\b(experiencia|experience|historial laboral|work history|trayectoria|resume|curriculum|cv)\b/,
  skills: /\b(habilidades|skills|stack|tecnologias|technologies|herramientas|toolkit)\b/,
  architecture: /\b(laboratorio|lab|demo|arquitectura|architecture|ranking|traza|trace|(?:como funciona|how does) (?:el |la |the )?(?:portafolio|este sitio|busqueda|portfolio|search|site))\b/,
  contact: /\b(contact(?:o|ar(?:te|lo)?|ame)?|email|correo|linkedin|github|get in touch|contrat(?:ar|arte|arlo)|hire)\b/,
}

const projectNames: Record<string, string[]> = {
  'urbaniaplaneacion-saas': ['urbania', 'urbania planeacion'],
  'ai-legal-research': ['ai legal', 'legal research', 'asistente legal', 'investigacion juridica', 'investigacion legal', 'prototipo legal'],
  'kenduit-platform': ['kenduit'],
  'portfolio-intent-driven': ['intent driven portfolio', 'este portafolio', 'this portfolio', 'portafolio adaptativo', 'adaptive portfolio'],
}
const ordinalWords = [/\b(?:primer[oa]?|first)\b/, /\b(?:segund[oa]|second)\b/, /\b(?:tercer[oa]?|third)\b/, /\b(?:cuart[oa]|fourth)\b/]
const comparisonWords = /\b(compar(?:a(?:los?|las?)?|ar|acion|e|ison)|versus|vs|diferencias?|differences?)\b/
const sequenceWords = /\b(?:(?:y )?(?:luego|despues|a continuacion)|(?:and )?(?:then|followed by))\b/
const splitWords = /\b(?:lado a lado|en paralelo|juntos|side by side|alongside|together)\b/
const references = /^(?:y |and )|\b(?:esos|estos|ellos|anteriores|those|these|them|comparalos|comparalas)\b/

function projectOrder(context: IntentContext) {
  if (context.workspace?.projectIds?.length) return context.workspace.projectIds
  const ranked = context.result?.matches.map(match => match.project.id) ?? []
  if (context.workspace?.projectId) return [...new Set([context.workspace.projectId, ...ranked])]
  return ranked.length ? ranked : projects.map(project => project.id)
}

function projectMentions(phrase: string) {
  return projects.flatMap(project => {
    const indices = [project.name, ...projectNames[project.id] ?? []]
      .map(alias => ` ${phrase} `.indexOf(` ${normalize(alias)} `)).filter(index => index >= 0)
    return indices.length ? [{ id: project.id, index: Math.min(...indices) }] : []
  }).sort((a, b) => a.index - b.index).map(project => project.id)
}

function sectionsIn(phrase: string) {
  return ([...defaultOrder, 'architecture'] as const).flatMap(section => {
    const match = sectionWords[section].exec(phrase)
    if (!match || (section === 'contact' && match[0] === 'github' && phrase.includes('github actions'))) return []
    return [{ section, index: match.index }]
  }).sort((a, b) => a.index - b.index).map(item => item.section)
}

export function planIntent(query: string, context: IntentContext): IntentPlan {
  const phrase = normalize(query.slice(0, 160))
  const result = explore(query)
  if (/^(?:(?:por favor|please) )?(?:reinicia(?:r)?(?: (?:la vista|el portafolio))?|restaur(?:a|ar) (?:la )?vista|vuelve al inicio|volver al inicio|inicio|home|reset(?: (?:view|layout))?|restore (?:the )?(?:layout|view)|go (?:back )?(?:home|to (?:the )?top))(?: (?:por favor|please))?$/.test(phrase)) {
    return { kind: 'restore' }
  }

  const priorRoute = context.workspace?.route ?? []
  if (/^(?:siguiente(?: seccion)?|next(?: section)?|continua|continue)$/.test(phrase) && priorRoute.length > 1) {
    const index = Math.max(0, priorRoute.indexOf(context.currentModule ?? priorRoute[0]))
    const next = priorRoute[index + 1]
    if (next) return { kind: 'next', destination: next }
  }

  const split = splitWords.test(phrase)
  const commands = phrase.split(sequenceWords).map(command => command.trim()).filter(Boolean)
  const orderedProjects = projectOrder(context)
  const priorMatches = context.workspace?.projectIds ?? context.result?.matches.map(match => match.project.id) ?? []
  const clauses = commands.map(command => {
    const analysis = commands.length === 1 ? result : explore(command)
    const sections = sectionsIn(command)
    const named = projectMentions(command)
    const experiment = experimentFromQuery(command)
    const compare = comparisonWords.test(command)
    const implicitCompare = /^(?:comparalos|comparalas|compare (?:them|these|those))$/.test(command)
    const contextual = references.test(command) && named.length === 0 && analysis.matches.length === 0
    const previousProject = context.workspace?.projectId ?? priorMatches[0]
    const compareWithPrevious = named.length === 1 && previousProject && previousProject !== named[0]
      && /^(?:compara con|comparalo con|compare with|compare against)\b/.test(command)
    const ids = named.length >= 2 ? named : compareWithPrevious ? [previousProject, named[0]]
      : contextual && compare ? (priorMatches.length ? priorMatches : orderedProjects)
      : analysis.matches.length >= 2 ? analysis.matches.map(match => match.project.id)
      : analysis.comparison ? projects.map(project => project.id) : implicitCompare ? orderedProjects : []
    const explicitComparison = compare && ids.length >= 2
    const ordinal = ordinalWords.findIndex(pattern => pattern.test(command))
    const explicitOpen = /\b(?:abre|abrir|open|inspect|inspecciona|elige|select)\b/.test(command)
    const ordinalPhrase = /\b(?:el|la|the) (?:primer[oa]?|segund[oa]|tercer[oa]?|cuart[oa]|first|second|third|fourth)\b/.test(command)
    const pointsToProject = !sections.some(section => section !== 'projects')
    const ordinalRequested = ordinal >= 0 && (explicitOpen || ordinalPhrase) && pointsToProject && !split
    const projectId = experiment ? experimentEvidence[experiment].projectId : !compare && pointsToProject && !split
      ? (ordinalRequested ? orderedProjects[ordinal] : undefined) ?? (named.length === 1 ? named[0] : undefined)
      : undefined
    const target = projectId || explicitComparison ? 'projects' : ordinalRequested ? undefined : sections[0] ?? analysis.target
    return { analysis, sections, target, projectId, projectIds: explicitComparison ? ids : undefined, contextual, experiment }
  })
  const requestedModules = split
    ? clauses.flatMap(clause => clause.sections.length ? clause.sections : clause.target ? [clause.target] : [])
    : clauses.flatMap(clause => clause.target ? [clause.target] : [])
  const route = [...new Set(requestedModules)]
  if (route.length === 0) return { kind: 'unresolved', result }

  const projectAction = clauses.find(clause => clause.projectId || clause.projectIds)
  const projectId = projectAction?.projectId
  const projectIds = projectAction?.projectIds
  const experiment = projectAction?.experiment
  const evidence = experiment ? experimentEvidence[experiment] : undefined
  const withSignals = clauses.find(({ analysis }) => analysis.matches.length || analysis.technologies.length || analysis.topics.length)
  const effectiveResult = (withSignals?.analysis ?? (clauses.some(clause => clause.contextual) ? context.result : null)) ?? result
  const layout = split && route.length === 2 ? 'split' : route.length > 1 ? 'route' : projectIds ? 'compare' : projectId ? 'inspect' : 'browse'
  return {
    kind: 'workspace',
    workspace: {
      layout,
      route,
      destination: projectId && route[0] === 'projects' ? `case-${projectId}` : route[0],
      projectId,
      projectIds,
      experiment,
      highlight: evidence && 'highlight' in evidence ? evidence.highlight : undefined,
      workSample: evidence && 'workSample' in evidence ? evidence.workSample : undefined,
      result: { ...effectiveResult, query: query.trim().slice(0, 160), target: route[0], comparison: Boolean(projectIds) },
    },
  }
}

export function arrangeModules(route: Module[] = []) {
  return [...new Set([...route.filter(module => module !== 'architecture'), ...defaultOrder])]
}
