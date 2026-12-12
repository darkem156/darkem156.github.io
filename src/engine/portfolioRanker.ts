import { createCapabilityScope } from './capabilityScope.ts'
import { createCaseDetailRank } from './caseDetail.ts'
import { createEmbeddingAgreement, createProfileConsensus } from './embeddingAgreement.ts'
import { createEmployerResidual } from './employerResidual.ts'
import { experiences } from '../data/portfolioData.ts'
import { profileAnswers } from '../data/profileAnswers.ts'
import type { ModelRank } from './modelClient'
import type { ModelAction } from './modelCorpus'
import { modelExamples, projectAliases } from './modelCorpus.ts'
import { createRankerFromEncoder, preferSupportedRanks } from './modelRanker.ts'
import { createStaticEncoder } from './staticEncoder.ts'
import { createPublicViewFallback, createQuerySpans, createToolResolver, embedNames } from './portfolioTools.ts'
import { focusQuery } from './queryFocus.ts'

type RetrievalGroup = { action: ModelAction; texts: string[] }
type RetrievalIndex = {
  groups: RetrievalGroup[]
  projection: number[][]
  augmentation?: { groups: RetrievalGroup[] }
  recovery?: { groups: RetrievalGroup[] }
  sectionDetails?: { groups: RetrievalGroup[] }
}

function recoveryFamily(action: ModelAction) {
  return action.kind === 'demo' || (action.kind === 'section' && action.module === 'architecture') ? 'lab' : action.kind
}

function isGrounded(rank: ModelRank | undefined) {
  return rank?.action.kind === 'reject' || rank?.composed || rank?.groundedPair
}

type RankerExperiment = (encode: ReturnType<typeof createStaticEncoder>) => (
  spans: ReturnType<typeof createQuerySpans>, ranks: ModelRank[], alternatives: ModelRank[]
) => ModelRank[]

export function createPortfolioRanker(bytes: ArrayBuffer, index: RetrievalIndex, options?: {
  experiment?: RankerExperiment
  resolveClauseScope?: boolean
  resolveCapabilityScope?: boolean
  useAgreement?: boolean
  useEmployerResidual?: boolean
}) {
  const encode = createStaticEncoder(bytes)
  const toolResolver = createToolResolver(encode)
  const publicViewFallback = createPublicViewFallback(encode)
  const caseDetailRank = createCaseDetailRank(encode)
  const capabilityScope = options?.resolveCapabilityScope === false ? undefined : createCapabilityScope(encode)
  const curated = createRankerFromEncoder(encode, modelExamples, { toolResolver })
  const additional = index.groups.flatMap(({ action, texts }) => texts.map(text => ({ action, text })))
  const augmentation = (index.augmentation?.groups ?? []).flatMap(({ action, texts }) => texts.map(text => ({ action, text })))
  const primaryExamples = [...modelExamples, ...additional]
  const expanded = createRankerFromEncoder(encode, primaryExamples, {
    tools: true, projection: index.projection, toolResolver, augmentation,
  })
  const details = index.sectionDetails?.groups.flatMap(({ action, texts }) => texts.map(text => ({ action, text })))
  const examples = [
    ...primaryExamples, ...augmentation,
    ...(index.recovery?.groups ?? []).flatMap(({ action, texts }) => texts.map(text => ({ action, text }))),
    ...(details ?? []),
  ]
  const agreement = options?.useAgreement !== false ? createEmbeddingAgreement(encode, examples, index.projection, true, 12) : undefined
  const profileConsensus = createProfileConsensus(encode, primaryExamples, expanded)
  const employerResidual = options?.useEmployerResidual !== false ? createEmployerResidual(encode, examples, index.projection) : undefined
  let rankDetails: ReturnType<typeof createRankerFromEncoder> | undefined
  const profileChannels = new Map(['github', 'linkedin'].map(channel => [channel, embedNames([channel], encode)]))
  const employers = new Map(experiences.map(role => [role.id,
    embedNames(role.projectId ? [role.company, projectAliases[role.projectId] ?? role.company] : [role.company], encode),
  ]))
  const roleByProject = new Map(experiences.flatMap(role => role.projectId ? [[role.projectId, role.id] as const] : []))

  function namedChannel(ranked: ModelRank | undefined, spans: ReturnType<typeof createQuerySpans>) {
    const action = ranked?.action
    const names = action?.kind === 'section' && action.channel && profileChannels.get(action.channel)
    return !names || Boolean(spans.match(names, .95))
  }

  function refineSection(query: string, spans: ReturnType<typeof createQuerySpans>, ranks: ModelRank[]) {
    const base = ranks[0]
    if (!details?.length || !base || base.score < .46) return ranks
    const action = base.action
    const section = action.kind === 'section' && !action.channel && !action.careerEntry
      && (action.module === 'contact' || action.module === 'experience') ? action.module : undefined
    const project = action.kind === 'project' && !action.sample && !action.highlight ? action.id
      : action.kind === 'profile' ? profileAnswers[action.question].openProject : undefined
    const role = !isGrounded(base) && project ? roleByProject.get(project) : undefined
    const employer = role && employers.get(role)
    const linkedRole = employer && spans.match(employer, .97) ? role : undefined
    if (!section && !linkedRole) return ranks

    // A named employer can refer to either the project or the job. Compare
    // those destinations only when both point to the same employer.
    rankDetails ??= createRankerFromEncoder(encode, details, { tools: false, projection: index.projection })
    const [first, second] = rankDetails(encode(query))
    if (first?.action.kind !== 'section' || first.score - (second?.score ?? 0) < .08) return ranks
    const confirmedRole = first.action.careerEntry && employers.get(first.action.careerEntry)
    const threshold = confirmedRole && spans.match(confirmedRole, .97) ? .60 : .61
    const sameSection = first.action.module === section && first.score >= threshold && first.score - base.score >= .01
    const roleOverProject = linkedRole && first.action.careerEntry === linkedRole && first.score >= .68 && first.score - base.score >= .055
    return (sameSection || roleOverProject) && namedChannel(first, spans) ? [first, ...ranks] : ranks
  }
  const rerank = options?.experiment?.(encode)
  let recoveryRank: ReturnType<typeof createRankerFromEncoder> | undefined
  function recover(query: string, spans: ReturnType<typeof createQuerySpans>, ranks: ModelRank[]) {
    const first = ranks[0]
    const score = first?.score ?? 0
    if (!index.recovery?.groups.length || score >= .46 || isGrounded(first)) return ranks
    recoveryRank ??= createRankerFromEncoder(encode, [
      ...primaryExamples, ...augmentation,
      ...index.recovery.groups.flatMap(({ action, texts }) => texts.map(text => ({ action, text }))),
    ], { tools: true, projection: index.projection, toolResolver })
    const candidates = recoveryRank(query, spans)
    // Explore the additional formulations only when the ordinary index
    // returned no actionable match and the new evidence is substantially closer.
    const [best, alternative] = candidates
    if (!best || !first || best.score < .53 || best.score - score < .1) return ranks
    const sameAction = JSON.stringify(first.action) === JSON.stringify(best.action)
    const supportedFamily = recoveryFamily(first.action) === recoveryFamily(best.action)
      && best.score - (alternative?.score ?? 0) >= .035
    return sameAction || supportedFamily ? candidates : ranks
  }
  function retrieve(query: string, spans: ReturnType<typeof createQuerySpans>) {
    const original = curated(query, spans)
    if (isGrounded(original[0])) return original

    const primary = preferSupportedRanks(original, expanded(query, spans))
    const first = primary[0]
    const score = first?.score ?? 0
    if (!augmentation.length || isGrounded(first) || first?.action.kind === 'project' || score >= .6) return primary

    const proposed = preferSupportedRanks(original, expanded(query, spans, true))
    const next = proposed[0]
    if (!next || next.score < .55 || next.score - score < .02) return primary
    if (first?.action.kind === 'topic' && next.action.kind !== 'topic') return primary
    return proposed
  }
  function rank(query: string): ModelRank[] {
    const focused = options?.resolveClauseScope === false ? query : focusQuery(query)
    if (focused === null) return [{ action: { kind: 'reject' }, score: .46 }]
    const spans = createQuerySpans(focused, encode)
    const ranks = recover(focused, spans, retrieve(focused, spans))
    const first = ranks[0]
    const tentativeContact = first?.action.kind === 'section' && first.action.module === 'contact'
    if (!isGrounded(first)) {
      const strongResult = (first?.score ?? 0) >= (tentativeContact ? .7 : .66)
      const scope = capabilityScope?.(focused, spans, tentativeContact, strongResult)
      if (scope) return [{ action: { kind: 'reject', scope }, score: .6, composed: true }, ...ranks]
    }
    const refined = refineSection(focused, spans, ranks)
    const agreed = agreement?.(focused, refined)
    const ranked = agreed && namedChannel(agreed[0], spans) ? agreed : refined
    const employerRanks = employerResidual?.(focused, spans, ranked) ?? ranked
    const fallback = publicViewFallback(spans, employerRanks) ?? profileConsensus(focused, employerRanks[0])
    const finalRanks: ModelRank[] = fallback ? [fallback, ...employerRanks] : employerRanks
    if (fallback || ranked[0]?.action.kind === 'reject' && finalRanks[0]?.action.kind !== 'reject') {
      const scope = capabilityScope?.(focused, spans, false, !fallback)
      if (scope) return [{ action: { kind: 'reject', scope }, score: .6, composed: true }, ...ranked]
    }
    const lead = finalRanks[0]
    const candidates = rerank && !isGrounded(lead) && (lead?.score ?? 0) < .71
      ? rerank(spans, finalRanks, expanded(encode(focused), undefined, true)) : finalRanks
    const firstCandidate = candidates[0]
    const protectedAction = firstCandidate?.composed || firstCandidate?.groundedPair
      || firstCandidate?.action.kind === 'reject' && firstCandidate.action.scope
    const detail = protectedAction ? undefined : caseDetailRank(focused)
    return detail ? [...candidates, detail] : candidates
  }
  return Object.assign(rank, {
    hostedShortlist(query: string) {
      return expanded(encode(focusQuery(query) ?? query), undefined, true)
        .filter(({ action }) => action.kind === 'project' || action.kind === 'profile' || action.kind === 'topic'
          || action.kind === 'demo' || action.kind === 'compare' && action.ids || action.kind === 'section' && !action.channel)
        .slice(0, 8)
    },
  })
}
