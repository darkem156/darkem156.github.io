import { experiences, projects } from '../data/portfolioData.ts'
import { profileAnswers } from '../data/profileAnswers.ts'
import { projectEvidence } from '../data/projectEvidence.ts'
import { parseHostedSelection } from './hybridContract.ts'
import type { HostedRequest } from './hybridContract'
import type { IntentPlan, Workspace } from './intentPlanner'
import type { ModelRank } from './modelClient'

type Decode = (query: string, ranks: ModelRank[], executing?: boolean) => IntentPlan

function describe(view: Workspace) {
  const { layout, route, projectId, highlight, workSample, profileQuestion, experiment, contactChannel, careerEntry, projectIds, projectScope } = view
  return JSON.stringify({
    layout, route, project: projectId, highlight, sample: workSample, profile: profileQuestion, demo: experiment,
    channel: contactChannel, role: careerEntry, compare: projectIds, scope: projectScope,
    stack: view.result.technologies, topics: view.result.topics, exclude: view.excludedTechnologies,
    cases: view.result.matches.slice(0, 4).map(({ project }) => project.id),
  })
}

export async function resolveHostedCommand({
  endpoint, query, ranks, localPlan, decode, language, active, signal,
}: {
  endpoint: string
  query: string
  ranks: ModelRank[]
  localPlan: IntentPlan
  decode: Decode
  language: 'es' | 'en'
  active: Workspace | null
  signal: AbortSignal
}): Promise<IntentPlan> {
  const mode = ranks[0]?.hostedRoute
  if (!endpoint || !mode || localPlan.kind === 'unresolved' && (localPlan.scope || localPlan.tone)) return localPlan
  const candidates = new Map<string, Extract<IntentPlan, { kind: 'workspace' }>>()
  function add(plan: IntentPlan) {
    if (plan.kind !== 'workspace' || candidates.size >= 10) return
    const key = describe(plan.workspace)
    if (!candidates.has(key)) candidates.set(key, plan)
  }
  add(localPlan)
  const alternatives = ranks[0]?.hostedCandidates ?? []
  // Interleave local decisions and ungated reference matches. The latter are
  // limited to public views in the worker and are never auto-executed.
  const rankedCandidates = ranks.slice(0, 8).flatMap((rank, index) => [rank, alternatives[index]])
  rankedCandidates.push(...alternatives.slice(ranks.length))
  for (const rank of rankedCandidates) {
    if (!rank) continue
    if (rank.score < .28 || rank.action.kind === 'reject' || rank.action.kind === 'restore') continue
    add(decode(query, [{ ...rank, score: 1 }], true))
    if (candidates.size === 10) break
  }
  if (!candidates.size) return localPlan

  const sources = new Map<string, { title: string; text: string }>()
  function cite(title: string, text?: string) {
    if (!text || sources.size >= 6 || sources.has(text)) return
    const excerpt = text.length <= 350 ? text : text.slice(0, 343) + '…'
    sources.set(text, { title: title.slice(0, 100), text: excerpt })
  }
  function citeProject(id?: string) {
    const project = projects.find(item => item.id === id)
    if (project) cite(project.name, projectEvidence[project.id]?.contribution[language])
  }
  if (mode === 'synthesis') {
    for (const { workspace: view } of candidates.values()) {
      const profile = view.profileQuestion && profileAnswers[view.profileQuestion]
      if (profile) cite(profile.title[language], profile.description[language])
      const sample = view.projectId && projectEvidence[view.projectId]?.samples?.find(item => item.id === view.workSample)
      if (sample) cite(sample.title[language], sample.detail[language])
      citeProject(view.projectId)
      const role = experiences.find(item => item.id === view.careerEntry)
      if (role) cite(role.company, role.description[0])
    }
    citeProject(active?.projectId)
    for (const { workspace: view } of candidates.values()) {
      for (const match of view.result.matches.slice(0, 2)) citeProject(match.project.id)
    }
  }

  const request: HostedRequest = {
    query, mode, language,
    context: active ? JSON.stringify({ route: active.route, project: active.projectId, sample: active.workSample, cases: active.result.matches.slice(0, 6).map(({ project }) => project.id) }) : '',
    candidates: [...candidates.keys()],
    sources: [...sources.values()],
  }
  try {
    const response = await fetch(endpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request), signal: AbortSignal.any([signal, AbortSignal.timeout(7500)]),
    })
    if (!response.ok) return localPlan
    const decision = parseHostedSelection(await response.json(), request)
    if (!decision) return localPlan
    const hostedAnswer = decision.answer ? {
      text: decision.answer, sources: decision.references.map(id => request.sources[id - 1]),
    } : undefined
    if (mode === 'synthesis' && !decision.choice && !hostedAnswer) return localPlan
    if (!decision.choice) {
      return localPlan.kind === 'unresolved' ? { ...localPlan, hostedAnswer } : {
        kind: 'unresolved', result: localPlan.kind === 'workspace' ? localPlan.workspace.result : {
          query, topics: [], keywords: [], technologies: [], matches: [], experienceIds: [], comparison: false, semantic: true,
        },
        choices: [{ kind: 'section', module: 'projects' }], hostedAnswer,
      }
    }
    const plan = [...candidates.values()][decision.choice - 1]
    return hostedAnswer ? { ...plan, workspace: { ...plan.workspace, hostedAnswer } } : plan
  } catch {
    return localPlan
  }
}
