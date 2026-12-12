import type { ModelRank } from './modelClient'
import type { ModelExample } from './modelCorpus'
import { createRankerFromEncoder } from './modelRanker.ts'
import type { createStaticEncoder } from './staticEncoder'

const identity = (action: ModelRank['action']) => JSON.stringify(action, Object.keys(action).sort())

function createParallelRankings(
  encode: ReturnType<typeof createStaticEncoder>, examples: ModelExample[], projection: number[][],
) {
  const vectors = new Map(examples.map(({ text }) => [text, encode(text)]))
  const cached = (text: string) => vectors.get(text) ?? encode(text)
  const raw = createRankerFromEncoder(cached, examples, { tools: false })
  const projected = createRankerFromEncoder(cached, examples, { tools: false, projection })
  vectors.clear()
  return { raw, projected }
}

export function createProfileConsensus(
  encode: ReturnType<typeof createStaticEncoder>, examples: ModelExample[], projectedRank: ReturnType<typeof createRankerFromEncoder>,
) {
  let rawRank: ReturnType<typeof createRankerFromEncoder> | undefined
  return (query: string, current: ModelRank | undefined): ModelRank | undefined => {
    const rejection = current?.action.kind === 'reject'
    if (current?.composed || current?.groundedPair || (current?.score ?? 0) >= (rejection ? .69 : .53)
      || current?.action.kind === 'reject' && current.action.scope) return

    // Agreement on the top action in both spaces can recover a public answer
    // the main ranker left below threshold. Overriding an abstention also
    // requires strong margins against the next alternative in both spaces.
    rawRank ??= createRankerFromEncoder(encode, examples, { tools: false })
    const vector = encode(query)
    const [raw, rawNext] = rawRank(vector)
    const [projected, projectedNext] = projectedRank(vector)
    if (raw.action.kind !== 'profile' && raw.action.kind !== 'topic' || identity(raw.action) !== identity(projected.action)) return
    const floor = Math.min(raw.score, projected.score)
    const margin = Math.min(raw.score - (rawNext?.score ?? 0), projected.score - (projectedNext?.score ?? 0))
    const strong = floor >= .65 && margin >= .08
    const consistent = !rejection && floor >= .50 && margin >= .03
    if (strong || consistent) return { action: raw.action, score: floor }
  }
}

export function createEmbeddingAgreement(
  encode: ReturnType<typeof createStaticEncoder>,
  examples: ModelExample[],
  projection: number[][],
  restrict = true,
  maximum?: number,
) {
  function sampleExamples() {
    if (!maximum) return examples
    const groups = new Map<string, ModelExample[]>()
    for (const example of examples) {
      const key = identity(example.action)
      const group = groups.get(key) ?? []
      group.push(example)
      groups.set(key, group)
    }
    return [...groups.values()].flatMap(group => group.length <= maximum ? group
      : Array.from({ length: maximum }, (_, i) => group[Math.round(i * (group.length - 1) / (maximum - 1))]))
  }
  let representations: ReturnType<typeof createParallelRankings> | undefined
  return (query: string, baseline: ModelRank[]) => {
    const first = baseline[0]
    if (first?.composed || first?.groundedPair || first?.action.kind === 'reject' || (first?.score ?? 0) >= .7) return baseline

    const base = first?.action
    const canRefine = base?.kind === 'section' && first.score >= .46 && !base.channel && !base.careerEntry &&
      (base.module === 'experience' || base.module === 'contact')
    const weakContext = base?.kind === 'compare-current' && first.score < .46
    if (restrict && !canRefine && !weakContext) return baseline

    representations ??= createParallelRankings(encode, sampleExamples(), projection)
    const vector = encode(query)
    const topProjected = representations.projected(vector).slice(0, 8)
    const rawRanks = new Map(representations.raw(vector).slice(0, 8).map((rank, ordinal) => [identity(rank.action), { rank, ordinal }]))
    const candidates = topProjected.flatMap((rank, ordinal) => {
      const neighbor = rawRanks.get(identity(rank.action))
      if (!neighbor) return []
      return [{
        rank,
        agreement: 1 / (4 + ordinal) + 1 / (4 + neighbor.ordinal),
        evidence: Math.min(rank.score, neighbor.rank.score),
      }]
    }).sort((a, b) => b.agreement - a.agreement)
    const [best, next] = candidates
    if (!best || best.evidence < .43 || best.agreement - (next?.agreement ?? 0) < .035) return baseline
    const { action } = best.rank
    // These destinations have no filter arguments or dependencies on an earlier result.
    if (action.kind !== 'profile' && action.kind !== 'topic' && action.kind !== 'section' && action.kind !== 'project') return baseline
    if (restrict) {
      const refinesLocation = canRefine && action.kind === 'section' && action.module === base.module
        && Boolean(action.careerEntry || action.channel)
      const resolvesWeakContext = weakContext && (action.kind === 'topic' || action.kind === 'section' && action.careerEntry)
      if (!refinesLocation && !resolvesWeakContext) return baseline
    }
    if (first && identity(first.action) === identity(action)) return baseline
    const previous = first && candidates.find(item => identity(item.rank.action) === identity(first.action))
    if (first && first.score >= .46 && !previous && best.evidence < .57) return baseline
    return [{ action, score: Math.max(.46, best.rank.score) }, ...baseline]
  }
}
