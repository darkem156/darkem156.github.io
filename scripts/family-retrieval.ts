import type { ModelRank } from '../src/engine/modelClient'
import type { ModelExample } from '../src/engine/modelCorpus'
import { createRankerFromEncoder } from '../src/engine/modelRanker.ts'
import { focusQuery } from '../src/engine/queryFocus.ts'
import type { createStaticEncoder } from '../src/engine/staticEncoder'

const actionKey = (action: ModelRank['action']) => JSON.stringify(action, Object.keys(action).sort())
const familyOf = (action: ModelRank['action']) => action.kind === 'strongest' ? 'profile' : action.kind

export function createFamilyRetrieval(
  encode: ReturnType<typeof createStaticEncoder>,
  examples: ModelExample[],
  specificProjection: number[][],
  familyProjection: number[][],
) {
  const retrieveSpecific = createRankerFromEncoder(encode, examples, { projection: specificProjection, tools: false })
  const retrieveFamily = createRankerFromEncoder(encode, examples, { projection: familyProjection, tools: false })
  return (query: string, primary: ModelRank[]) => {
    const current = primary[0]
    if (current?.composed || current?.groundedPair || current?.action.kind === 'reject' || (current?.score ?? 0) >= .68) return primary
    const focused = focusQuery(query)
    if (!focused) return primary
    const vector = encode(focused)
    const specific = retrieveSpecific(vector)
    const families = new Map<ReturnType<typeof familyOf>, number>()
    for (const rank of retrieveFamily(vector)) {
      const family = familyOf(rank.action)
      if (!families.has(family)) families.set(family, rank.score)
    }
    const shortlist = specific.slice(0, 8).map(rank => ({
      rank, score: .72 * rank.score + .28 * (families.get(familyOf(rank.action)) ?? 0),
    })).sort((left, right) => right.score - left.score)
    const [chosen, second] = shortlist
    if (!chosen || chosen.rank.score < .5 || chosen.score - (second?.score ?? 0) < .018) return primary
    if (['reject', 'next', 'ordinal', 'restore', 'compare-current'].includes(chosen.rank.action.kind)) return primary
    if (current && actionKey(current.action) === actionKey(chosen.rank.action) && current.score >= .46) return primary
    const previous = current && shortlist.find(item => actionKey(item.rank.action) === actionKey(current.action))
    if (current && current.score >= .55 && (!previous || chosen.score - previous.score < .035)) return primary
    return [chosen.rank, ...primary]
  }
}
