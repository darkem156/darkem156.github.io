import { contributionHighlight, projectEvidence } from '../data/projectEvidence.ts'
import { contactLinks, experiences, projects } from '../data/portfolioData.ts'
import { profileAnswers } from '../data/profileAnswers.ts'
import type { ProfileQuestion } from '../data/profileAnswers'
import type { IntentChoice, IntentContext, IntentPlan, Module, Workspace } from './intentPlanner'
import type { ModelRank } from './modelClient'
import type { ModelAction } from './modelCorpus'
import { projectTopics } from './semanticEngine.ts'
import type { Exploration, Topic } from './semanticEngine'
import { experimentEvidence } from './experiments.ts'

const rolesByTopic: Record<Topic, string[]> = {
  ai: ['urbaniaplaneacion', 'fiverr'],
  backend: ['kenduit', 'urbaniaplaneacion', 'fiverr'],
  cloud: ['kenduit', 'urbaniaplaneacion', 'fiverr'],
  frontend: ['urbaniaplaneacion', 'kenduit'],
}
const professionalProjects = new Set(experiences.flatMap(role => role.projectId ? [role.projectId] : []))

function emptyResult(query: string): Exploration {
  return { query, topics: [], keywords: [], technologies: [], matches: [], experienceIds: [], comparison: false, semantic: true }
}

function preferredAction(ranks: ModelRank[]) {
  const first = ranks[0]
  if (first?.action.kind === 'compare-current') {
    const namedPair = ranks.find(({ action }) => action.kind === 'compare' && action.ids?.length === 2)
    if (namedPair && first.score - namedPair.score < .045) return namedPair
  }
  if (first?.action.kind !== 'compare' || first.groundedPair) return first
  const { ids, technology } = first.action
  const single = ranks.find(({ action }) =>
    (action.kind === 'project' && ids?.includes(action.id)) || (action.kind === 'technology' && technology === action.name),
  )
  // Comparing two related cases needs more evidence than opening the closest case.
  return single && first.score - single.score < .012 ? single : first
}

function relatedChoices(ranks: ModelRank[]): IntentChoice[] {
  const best = ranks[0]
  if (!best || best.action.kind === 'reject' || best.score < .38) return []
  const choices: IntentChoice[] = []
  for (const { action, score } of ranks) {
    if (score < best.score - .065 || score < .38) continue
    if (action.kind !== 'section' && action.kind !== 'project' && action.kind !== 'profile' && action.kind !== 'demo') continue
    if (choices.some(choice => choice.kind === action.kind && JSON.stringify(choice) === JSON.stringify(action))) continue
    choices.push(action)
    if (choices.length === 2) break
  }
  return choices
}

export function planFromModel(input: string, ranks: ModelRank[], context: IntentContext, semantic = true): IntentPlan {
  const query = input.trim()
  const result = emptyResult(query)
  result.semantic = semantic
  const currentProject = context.workspace?.projectId
  const activeCaseOrder = context.visibleCaseOrder ?? context.workspace?.caseOrder ?? context.workspace?.projectIds
    ?? context.result?.matches.map(match => match.project.id)
  const standalone = ranks.filter(rank => rank.action.kind !== 'case-detail')
  const ordinary = preferredAction(standalone)
  const detail = ranks.find(rank => rank.action.kind === 'case-detail')
  const activeProject = (!context.currentModule || context.currentModule === 'projects') &&
    context.workspace?.layout !== 'compare' ? context.selectedProject ?? currentProject : undefined
  const canUseCase = activeProject && projectEvidence[activeProject]
  const protectedAction = ordinary?.composed || ordinary?.groundedPair || ordinary?.action.kind === 'reject' && ordinary.action.scope
  const hasContextualMatch = detail && !protectedAction && (ordinary?.score ?? 0) < .68
    && detail.score >= (ordinary?.score ?? 0) + .045
  const closest = canUseCase && hasContextualMatch ? detail : ordinary
  if (hasContextualMatch && !canUseCase) {
    return { kind: 'unresolved', result, scope: 'context', choices: [{ kind: 'section', module: 'projects' }] }
  }
  if (!closest || closest.score < .46) return { kind: 'unresolved', result, choices: relatedChoices(ranks) }
  if (closest.action.kind === 'reject') {
    const { tone, scope, publicCase } = closest.action
    if (!scope) return { kind: 'unresolved', result, tone }
    const module = scope === 'technology' ? 'skills' : scope === 'scheduling' || scope === 'communication' ? 'contact' : 'projects'
    const choices: IntentChoice[] = [{ kind: 'section', module }]
    if (publicCase) choices.unshift({ kind: 'project', id: publicCase })
    return { kind: 'unresolved', result, scope, choices }
  }

  const { action, score } = closest
  if (action.kind === 'restore') return { kind: 'restore' }
  if (action.kind === 'next') {
    const route = context.workspace?.route ?? []
    const next = route[Math.max(0, route.indexOf(context.currentModule ?? route[0])) + 1]
    return next ? { kind: 'next', destination: next } : { kind: 'unresolved', result }
  }

  let route: Module[] = ['projects']
  let layout: Workspace['layout'] = 'browse'
  let projectId: string | undefined
  let highlight: Workspace['highlight']
  let workSample: Workspace['workSample']
  let projectIds: string[] | undefined
  let technology: string | undefined
  let technologySet: Extract<ModelAction, { kind: 'technology-set' }> | undefined
  let topic: Topic | undefined
  let experiment: Workspace['experiment']
  let profileQuestion: ProfileQuestion | undefined
  let projectScope: Workspace['projectScope']
  let contactChannel: Workspace['contactChannel']
  let careerEntry: Workspace['careerEntry']
  const visibleSubset = (action.kind === 'technology' || action.kind === 'technology-set' || action.kind === 'compare')
    && action.scope === 'visible'
  const visiblePool = visibleSubset ? context.renderedProjectIds ?? activeCaseOrder : undefined
  if (visibleSubset && (!visiblePool || (action.kind === 'compare' && visiblePool.length < 2))) {
    return { kind: 'unresolved', result, scope: 'context', choices: [{ kind: 'section', module: 'projects' }] }
  }

  switch (action.kind) {
    case 'section':
      route = [action.module]
      if (action.module === 'contact' && action.channel && Object.prototype.hasOwnProperty.call(contactLinks, action.channel)) {
        contactChannel = action.channel
      }
      if (action.module === 'experience' &&
        (action.careerEntry === 'education' || action.careerEntry === 'competitions' || experiences.some(role => role.id === action.careerEntry))) {
        careerEntry = action.careerEntry
      }
      if (action.module === 'projects') {
        projectScope = 'relevance'
        layout = 'focus'
      }
      break
    case 'demo': {
      experiment = action.experiment
      const evidence = experimentEvidence[experiment]
      route = ['projects']
      projectId = evidence.projectId
      highlight = 'highlight' in evidence ? evidence.highlight : undefined
      workSample = 'workSample' in evidence ? evidence.workSample : undefined
      break
    }
    case 'strongest':
      profileQuestion = 'strength'
      break
    case 'profile':
      profileQuestion = action.question
      break
    case 'project':
      projectId = action.id
      {
        const evidence = projectEvidence[projectId]
        const featured = evidence?.highlight?.id === action.highlight ? evidence?.highlight : undefined
        highlight = featured?.id
        workSample = evidence?.samples?.find(sample => sample.id === (action.sample ?? featured?.sample))?.id
      }
      break
    case 'case-detail': {
      if (!activeProject || !canUseCase) return { kind: 'unresolved', result }
      projectId = activeProject
      if (action.detail === 'contribution') {
        highlight = contributionHighlight(projectId)
      } else {
        workSample = currentProject === projectId ? context.workspace?.workSample : undefined
        highlight = workSample ? undefined : canUseCase.highlight?.id ?? contributionHighlight(projectId)
      }
      break
    }
    case 'ordinal': {
      projectId = activeCaseOrder?.[action.index]
        ?? (!activeCaseOrder?.length && context.currentModule === 'projects' && !currentProject ? projects[action.index]?.id : undefined)
      if (!projectId) return { kind: 'unresolved', result }
      break
    }
    case 'neighbor': {
      const selected = context.selectedProject ?? currentProject
      const index = selected ? activeCaseOrder?.indexOf(selected) ?? -1 : -1
      projectId = index >= 0 ? activeCaseOrder?.[index + action.step] : undefined
      if (!projectId) return { kind: 'unresolved', result, scope: 'context', choices: [{ kind: 'section', module: 'projects' }] }
      break
    }
    case 'technology':
      technology = action.name
      topic = action.topic
      route = ['projects', 'skills']
      layout = 'focus'
      break
    case 'technology-set':
      technologySet = action
      topic = action.topic
      route = ['projects', 'skills']
      layout = 'focus'
      break
    case 'topic':
      topic = action.topic
      profileQuestion = topic
      route = ['projects', 'experience']
      layout = 'focus'
      break
    case 'rank':
      projectScope = action.scope
      if (action.scope === 'production') profileQuestion = 'production'
      route = action.scope === 'production' ? ['projects', 'experience'] : ['projects']
      layout = 'focus'
      break
    case 'parallel':
      route = action.modules ?? ['projects', 'experience']
      topic = action.topic
      technology = action.technology
      layout = 'split'
      break
    case 'sequence':
      route = action.route
      topic = action.topic
      technology = action.technology
      layout = 'route'
      break
    case 'compare-current':
      if (!currentProject || action.id === currentProject) return { kind: 'unresolved', result }
      projectIds = [currentProject, action.id]
      layout = 'compare'
      break
    case 'compare':
      technology = action.technology
      projectIds = visiblePool ?? action.ids ?? (action.technology ? projects.filter(project => project.technologies.includes(action.technology!)).map(project => project.id)
        : context.workspace?.projectIds ?? context.result?.matches.map(match => match.project.id))
      if (technology && projectIds && projectIds.length < 2) {
        return { kind: 'unresolved', result, availableTechnology: projectIds.length ? technology : undefined }
      }
      if (!projectIds || projectIds.length < 2) projectIds = projects.map(project => project.id)
      layout = 'compare'
      break
  }

  const answer = profileQuestion && profileAnswers[profileQuestion]
  if (answer) {
    layout = 'focus'
    projectId = answer.openProject
    if (projectId && answer.openHighlight) highlight = projectEvidence[projectId]?.highlight?.id
    if (profileQuestion === 'kenduitChallenge') workSample = 'checkout'
    if (profileQuestion === 'production') projectScope = 'production'
    route = profileQuestion === 'english' ? ['experience', 'projects']
      : answer.experienceIds && profileQuestion !== 'usage' ? ['projects', 'experience']
        : projectId ? ['projects'] : ['projects', 'skills']
  }

  if (topic) result.topics = [topic]
  if (technology) result.technologies = [technology]
  if (technologySet) result.technologies = technologySet.names
  if (answer && answer.technologies) result.technologies = answer.technologies
  function matchesTechnologySet(names: string[]) {
    if (!technologySet) return true
    if (!names.length) return false
    const includes = (name: string) => names.includes(name)
    if (technologySet.exclude?.some(includes)) return false
    if (!technologySet.names.length) return true
    return technologySet.match === 'all' ? technologySet.names.every(includes) : technologySet.names.some(includes)
  }
  if (technology || technologySet || topic || projectId || projectIds || projectScope || answer) {
    const filtered = projects.filter(project =>
      (!visiblePool || visiblePool.includes(project.id))
      && (!projectIds || projectIds.includes(project.id))
      && (!answer || answer.projectIds.includes(project.id))
      && (!projectId || project.id === projectId)
      && (!technology || project.technologies.includes(technology))
      && matchesTechnologySet(project.technologies)
      && (!topic || answer || projectTopics(project).includes(topic))
      && (projectScope !== 'production' || professionalProjects.has(project.id)),
    )
    result.matches = filtered.map(project => {
      const similarity = ranks.find(({ action }) => action.kind === 'project' && action.id === project.id)?.score ?? score
      const points = Math.round(similarity * 100)
      const matchedTechnology = result.technologies.find(name => project.technologies.includes(name))
      return {
        project,
        score: points,
        signals: [matchedTechnology ? { kind: 'technology' as const, value: matchedTechnology, weight: points }
          : topic ? { kind: 'concept' as const, value: topic, weight: points }
            : { kind: semantic ? 'semantic' as const : 'name' as const, value: project.name, weight: points }],
      }
    }).sort((a, b) => b.score - a.score)
    if (answer && answer.experienceIds) result.experienceIds = answer.experienceIds
    else if (result.technologies.length) result.experienceIds = experiences.filter(role => technologySet
      ? matchesTechnologySet(role.technologies) : result.technologies.some(name => role.technologies.includes(name))).map(role => role.id)
    else if (topic) result.experienceIds = rolesByTopic[topic]
    else if (projectScope === 'production') result.experienceIds = experiences.filter(role => role.projectId).map(role => role.id)
    else if (projectId) result.experienceIds = experiences.filter(role => role.projectId === projectId).map(role => role.id)
  }
  if (projectId) {
    layout = 'inspect'
    if (result.experienceIds.length && semantic && !experiment) route = ['projects', 'experience']
  }
  if (careerEntry && experiences.some(role => role.id === careerEntry)) result.experienceIds = [careerEntry]
  result.target = route[0]
  result.comparison = Boolean(projectIds)
  return {
    kind: 'workspace',
    workspace: {
      layout, route, destination: projectId ? `case-${projectId}` : route[0],
      projectId, highlight, workSample, projectIds, caseOrder: projectId && activeCaseOrder?.includes(projectId) ? activeCaseOrder : undefined,
      experiment, profileQuestion, contactChannel, careerEntry,
      skillSpotlight: profileQuestion === 'strength' ? result.technologies[0] : undefined,
      projectScope, technologyMatch: technologySet?.match, excludedTechnologies: technologySet?.exclude,
      sourceProjectCount: visiblePool?.length, result,
    },
  }
}
