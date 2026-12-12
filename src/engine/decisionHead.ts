import type { ModelAction } from './modelCorpus'
import type { ModelRank } from './modelClient'

type DecisionClass = { label: string; action: ModelAction; weights: number[] }
export type DecisionModel = { classes: DecisionClass[]; nearestWeight: number; minMargin: number }

export function decisionActionKey(action: ModelAction): string {
  if (action.kind === 'strongest') return '{"kind":"profile","question":"strength"}'
  if (action.kind === 'rank') return action.scope === 'production'
    ? '{"kind":"profile","question":"production"}'
    : '{"kind":"section","module":"projects"}'
  if (action.kind === 'reject') return '{"kind":"reject"}'
  return JSON.stringify(action)
}

export function createDecisionHead(model: DecisionModel) {
  const knownActions = new Map(model.classes.map((category, index) => [decisionActionKey(category.action), index]))
  const reject = model.classes.findIndex(category => category.action.kind === 'reject')
  if (reject === -1) throw new Error('Decision model must include abstention')

  return (embedding: Float32Array, ranks: ModelRank[]) => {
    const nearest = model.classes.map(() => -.1)
    for (const { action, score } of ranks) {
      const index = knownActions.get(decisionActionKey(action))
      if (index !== undefined) nearest[index] = Math.max(nearest[index], score)
    }
    const linear = model.classes.map(({ weights }) => {
      let value = weights[embedding.length]
      for (let i = 0; i < embedding.length; i++) value += weights[i] * embedding[i]
      return value
    })
    const spread = (scores: number[]) => {
      const mean = scores.reduce((sum, score) => sum + score, 0) / scores.length
      return Math.sqrt(scores.reduce((sum, score) => sum + (score - mean) ** 2, 0) / scores.length) || 1
    }
    const linearScale = (1 - model.nearestWeight) / spread(linear)
    const nearestScale = model.nearestWeight / spread(nearest)
    const ordered = linear.map((score, index) => ({ index, score: score * linearScale + nearest[index] * nearestScale }))
      .sort((a, b) => b.score - a.score)
    const margin = ordered[0].score - ordered[1].score
    const selected = model.classes[margin < model.minMargin ? reject : ordered[0].index]
    const action = selected.action.kind === 'reject'
      ? ranks.find(item => item.action.kind === 'reject')?.action ?? selected.action
      : selected.action
    return { label: selected.label, action, margin }
  }
}

export function createHybridDecisionHead(model: DecisionModel) {
  const classify = createDecisionHead(model)
  const supported = new Set(model.classes.map(category => decisionActionKey(category.action)))
  return (embedding: Float32Array, ranks: ModelRank[]) => {
    const closest = ranks[0]
    if (!closest || closest.score < .46 || closest.action.kind === 'reject' || !supported.has(decisionActionKey(closest.action))) return ranks
    // Follow-ups need workspace context, which the frozen text encoder does not have.
    if (closest.action.kind === 'compare-current' || closest.action.kind === 'next' || closest.action.kind === 'ordinal') return ranks
    const key = decisionActionKey(closest.action)
    const { action } = classify(embedding, ranks)
    if (decisionActionKey(action) === key) return ranks
    return [
      { action, score: 1 },
      ...ranks.filter(rank => rank.action.kind === 'project' && rank.action !== action)
        .map(rank => ({ ...rank, score: rank.score * .9 })),
    ]
  }
}
