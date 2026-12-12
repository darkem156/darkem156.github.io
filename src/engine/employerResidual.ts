import { experiences } from '../data/portfolioData.ts'
import { profileAnswers } from '../data/profileAnswers.ts'
import type { ModelRank } from './modelClient'
import { projectAliases } from './modelCorpus.ts'
import type { ModelExample } from './modelCorpus'
import { createRankerFromEncoder } from './modelRanker.ts'
import { createQuerySpans, embedNames } from './portfolioTools.ts'
import type { createStaticEncoder } from './staticEncoder'

const employment = { kind: 'section', module: 'experience' } as const
const project = { kind: 'section', module: 'projects' } as const

export function createEmployerResidual(
  encode: ReturnType<typeof createStaticEncoder>,
  examples: ModelExample[],
  projection: number[][],
) {
  const namesByRole = experiences.map(role => ({
    role,
    spans: embedNames(role.projectId ? [role.company, projectAliases[role.projectId] ?? role.company] : [role.company], encode),
  }))

  function buildMaskedIndex() {
    const maskedExamples = examples.flatMap(({ action, text }) => {
      if (action.kind === 'section' && action.module === 'projects') return [{ action: project, text }]
      const entry = action.kind === 'section' && action.careerEntry
        ? namesByRole.find(item => item.role.id === action.careerEntry)
        : undefined
      const projectId = action.kind === 'project' ? action.id
        : action.kind === 'profile' ? profileAnswers[action.question].openProject : undefined
      const role = entry ?? (projectId && namesByRole.find(item => item.role.projectId === projectId))
      if (!role) return []
      const spans = createQuerySpans(text, encode)
      const name = spans.match(role.spans, .97)
      if (!name) return []
      const residual = spans.without([name])
      return residual.split(' ').length >= 3 ? [{ action: entry ? employment : project, text: residual }] : []
    })
    return createRankerFromEncoder(encode, maskedExamples, { tools: false, projection })
  }

  let rankMasked: ReturnType<typeof createRankerFromEncoder> | undefined
  const scoreWithoutName = (text: string) => {
    rankMasked ??= buildMaskedIndex()
    return rankMasked(encode(text))
  }
  let rankEntries: ReturnType<typeof createRankerFromEncoder> | undefined
  const scoreByRole = (text: string) => {
    rankEntries ??= createRankerFromEncoder(encode, examples.filter(({ action }) => action.kind === 'section' && action.careerEntry),
      { tools: false, projection })
    return rankEntries(encode(text))
  }

  return (query: string, spans: ReturnType<typeof createQuerySpans>, baseline: ModelRank[]) => {
    const first = baseline[0]
    const genericReject = first?.action.kind === 'reject' && !first.action.tone && !first.action.scope
    if (first?.composed || first?.groundedPair || first?.action.kind === 'reject' && !genericReject
      || first?.action.kind === 'section' && first.action.careerEntry) return baseline
    const competingRoute = first && first.score >= .46 && first.action.kind !== 'topic' && first.action.kind !== 'compare'
      && first.action.kind !== 'compare-current' && !(first.action.kind === 'section' && first.action.module === 'experience')
    const names = namesByRole.flatMap(({ role, spans: aliases }) => {
      const name = spans.match(aliases, .97)
      return name ? [{ id: role.id, name }] : []
    })
    if (names.length !== 1) return baseline
    const [{ id, name }] = names
    const [best, runnerUp] = scoreByRole(query)
    if (best?.action.kind !== 'section' || best.action.careerEntry !== id || best.score < .49
      || best.score - (runnerUp?.score ?? 0) < .07 || (first?.score ?? 0) - best.score > .02) return baseline
    if (competingRoute && (best.score < (genericReject ? .78 : .605) || best.score - first.score < (genericReject ? .08 : .10))) return baseline
    const [masked, alternate] = scoreWithoutName(spans.without([name]))
    if (masked?.action.kind !== 'section' || masked.action.module !== 'experience' || masked.score < .48
      || masked.score - (alternate?.score ?? 0) < .09) return baseline
    // A generic rejection can resemble a valid job question. Override it
    // only when the wording without the company strongly confirms the role.
    if (genericReject && (masked.score < .70 || masked.score - (alternate?.score ?? 0) < .17)) return baseline
    return [best, ...baseline]
  }
}
