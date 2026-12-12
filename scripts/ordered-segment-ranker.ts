import type { ModelRank } from '../src/engine/modelClient'
import type { ModelAction, ModelExample } from '../src/engine/modelCorpus'
import { createRankerFromEncoder } from '../src/engine/modelRanker.ts'
import type { createStaticEncoder } from '../src/engine/staticEncoder'

const keyFor = (action: ModelAction) => JSON.stringify(action, Object.keys(action).sort())

export function createOrderedSegmentRanker(embed: ReturnType<typeof createStaticEncoder>, examples: ModelExample[]) {
  function encode(text: string) {
    const whole = embed(text)
    const words = text.trim().split(/\s+/)
    const width = Math.ceil(words.length * .6)
    const beginning = words.length > 3 ? embed(words.slice(0, width).join(' ')) : whole
    const ending = words.length > 3 ? embed(words.slice(-width).join(' ')) : whole
    const vector = new Float32Array(3 * whole.length)
    vector.set(whole.map(value => value * Math.sqrt(.60)))
    vector.set(beginning.map(value => value * Math.sqrt(.20)), whole.length)
    vector.set(ending.map(value => value * Math.sqrt(.20)), 2 * whole.length)
    return vector
  }

  const rank = createRankerFromEncoder(encode, examples, { tools: false })
  return (query: string, primary: ModelRank[]) => {
    const original = primary[0]
    if (original?.composed || original?.groundedPair || original?.action.kind === 'reject' || (original?.score ?? 0) >= .71) return primary
    const [choice, second] = rank(encode(query))
    if (!choice || choice.score < .49 || (second && choice.score - second.score < .035)) return primary
    if (['reject', 'next', 'ordinal', 'restore', 'compare-current'].includes(choice.action.kind)) return primary
    const originalKey = original && keyFor(original.action)
    const choiceKey = keyFor(choice.action)
    if (originalKey === choiceKey) return primary
    const corroborating = primary.slice(0, 8).find(candidate => keyFor(candidate.action) === choiceKey)
    if (original && original.score >= .46 && (!corroborating || original.score - corroborating.score > .09)) return primary
    return [choice, ...primary]
  }
}
