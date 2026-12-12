import { modelExamples, projectAliases } from './modelCorpus.ts'
import type { ModelAction, ModelExample } from './modelCorpus'
import type { ModelRank } from './modelClient'
import { cosine, createStaticEncoder } from './staticEncoder.ts'

import { createQuerySpans, createToolResolver, embedNames, technologyAliases } from './portfolioTools.ts'

function createGrounding(embed: ReturnType<typeof createStaticEncoder>, examples: ModelExample[]) {
  const technologies = new Map<string, ReturnType<typeof embedNames>>()
  for (const { action } of examples) {
    if (action.kind === 'technology' && !technologies.has(action.name)) {
      technologies.set(action.name, embedNames([action.name, ...technologyAliases[action.name] ?? []], embed))
    }
  }
  const projectNames = Object.entries(projectAliases).map(([id, name]) => ({ id, names: embedNames([name], embed) }))

  return (spans: ReturnType<typeof createQuerySpans>, ranks: ModelRank[]) => {
    const first = ranks[0]
    if (!first) return ranks
    const { action } = first
    const technology = action.kind === 'technology' ? action.name : action.kind === 'compare' ? action.technology : undefined
    const comparesCases = action.kind === 'compare-current' || action.kind === 'compare' && Boolean(action.ids)
    if (!technology && !comparesCases) return ranks

    // With pooled embeddings a whole request can resemble a filter even when it
    // names a tool outside the catalog. Verify the entity using shorter spans.
    if (technology) {
      const names = technologies.get(technology)
      if (!names || spans.match(names, .9)) return ranks
      // Other technologies may have similar whole-query scores. Check the
      // actual entity before committing to a result filter.
      const grounded = ranks.find(rank => {
        const candidate = rank.action
        const name = candidate.kind === 'technology' ? candidate.name : candidate.kind === 'compare' ? candidate.technology : undefined
        const aliases = name && technologies.get(name)
        return candidate.kind === action.kind && aliases && first.score - rank.score <= .09 && spans.match(aliases, .9)
      })
      return grounded ? [grounded, ...ranks.filter(rank => rank !== grounded && rank !== first)] : []
    }

    const named = new Set(projectNames.filter(({ names }) => spans.match(names)).map(({ id }) => id))
    if (named.size !== 2) return ranks
    const exactPair = ranks.find(({ action: candidate }) =>
      candidate.kind === 'compare' && candidate.ids?.length === 2 && candidate.ids.every(id => named.has(id)),
    )
    if (!exactPair || first.score - exactPair.score > .09) return ranks
    return [{ ...exactPair, groundedPair: true }, ...ranks.filter(rank => rank !== exactPair)]
  }
}

export function preferSupportedRanks(original: ModelRank[], candidate: ModelRank[]) {
  const [previous] = original
  const [next] = candidate
  if (previous?.action.kind === 'reject' || previous?.composed || previous?.groundedPair || !next || next.score < .56 || next.score < (previous?.score ?? 0)) return original
  return candidate
}

type RankOptions = {
  tools?: boolean
  projection?: readonly (readonly number[])[]
  toolResolver?: ReturnType<typeof createToolResolver>
  augmentation?: readonly ModelExample[]
}

function projectEmbedding(vector: Float32Array, projection: NonNullable<RankOptions['projection']>) {
  const output = new Float32Array(vector.length)
  for (const [index, value] of vector.entries()) {
    const row = projection[index]
    for (let column = 0; column < output.length; column++) output[column] += value * row[column]
  }
  const norm = Math.hypot(...output)
  return norm ? output.map(value => value / norm) : output
}

export function createModelRanker(bytes: ArrayBuffer, examples: ModelExample[] = modelExamples, options: RankOptions = {}) {
  return createRankerFromEncoder(createStaticEncoder(bytes), examples, options)
}

export function createRankerFromEncoder(embed: ReturnType<typeof createStaticEncoder>, examples: ModelExample[] = modelExamples, options: RankOptions = {}) {
  const { tools = examples === modelExamples, projection, augmentation = [] } = options
  const ground = createGrounding(embed, [...examples, ...augmentation])
  const resolveTool = tools ? options.toolResolver ?? createToolResolver(embed) : undefined
  const encode = (text: string) => {
    const vector = embed(text)
    return projection ? projectEmbedding(vector, projection) : vector
  }
  const groups = new Map<string, { action: ModelAction; vectors: Float32Array[]; primaryCount: number }>()
  function indexExamples(source: readonly ModelExample[], primary: boolean) {
    for (const { action, text } of source) {
      const key = JSON.stringify(action, Object.keys(action).sort())
      const group = groups.get(key) ?? { action, vectors: [], primaryCount: 0 }
      group.vectors.push(encode(text))
      if (primary) group.primaryCount++
      groups.set(key, group)
    }
  }
  indexExamples(examples, true)
  indexExamples(augmentation, false)

  return (query: string | Float32Array, cachedSpans?: ReturnType<typeof createQuerySpans>, useAugmentation = false) => {
    const prompt = typeof query === 'string' ? encode(query) : projection ? projectEmbedding(query, projection) : query
    const sorted: ModelRank[] = []
    for (const { action, vectors, primaryCount } of groups.values()) {
      const count = useAugmentation ? vectors.length : primaryCount
      if (!count) continue
      let best = -Infinity
      let second = -Infinity
      let third = -Infinity
      for (let index = 0; index < count; index++) {
        const score = cosine(vectors[index], prompt)
        if (score >= best) {
          third = second
          second = best
          best = score
        } else if (score >= second) {
          third = second
          second = score
        } else if (score > third) {
          third = score
        }
      }
      // Several close examples should carry more weight than one outlier.
      if (count < 2) second = best
      if (count < 3) third = second
      sorted.push({ action, score: .8 * best + .1 * second + .1 * third })
    }
    sorted.sort((a, b) => b.score - a.score)

    if (typeof query !== 'string') return sorted
    const spans = cachedSpans ?? createQuerySpans(query, embed)
    const tool = resolveTool?.(spans, sorted)
    return tool ? [{ ...tool, composed: true }, ...sorted] : ground(spans, sorted)
  }
}
