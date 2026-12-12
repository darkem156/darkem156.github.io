import type { ModelRank } from '../src/engine/modelClient'
import type { ModelAction } from '../src/engine/modelCorpus'
import type { createStaticEncoder } from '../src/engine/staticEncoder'
import { cosine } from '../src/engine/staticEncoder.ts'
import { createQuerySpans, embedNames } from '../src/engine/portfolioTools.ts'
import { publicViews } from '../src/engine/publicViews.ts'

const keyFor = (action: ModelAction) => JSON.stringify(action, Object.keys(action).sort())

export function createPublicViewRanker(embed: ReturnType<typeof createStaticEncoder>) {
  const views = publicViews.map(({ action, subject, request }) => ({
    action: keyFor(action), subject: embedNames(subject, embed), request: embedNames(request, embed),
  }))
  const exclusions = embedNames(['not', 'without', 'excluding', 'instead of', 'sin', 'no', 'excepto', 'en vez de'], embed)

  return (spans: ReturnType<typeof createQuerySpans>, ranks: ModelRank[], alternatives: ModelRank[]) => {
    const original = ranks[0]
    if (original?.composed || original?.groundedPair || original?.action.kind === 'reject' || (original?.score ?? 0) >= .71) return ranks
    const shortened = new Map(alternatives.slice(0, 8).map(rank => [keyFor(rank.action), rank]))
    if (original) shortened.set(keyFor(original.action), original)
    const backed = views.flatMap(view => {
      const candidate = shortened.get(view.action)
      if (!candidate || candidate.score < .36) return []
      const subject = spans.match(view.subject, .76)
      if (!subject) return []
      const request = spans.match(view.request, .76, subject)
      if (!request || exclusions.some(({ words, vector }) => cosine(embed(spans.before(request, words)), vector) >= .97)) return []
      const evidence = Math.min(subject.score, request.score)
      return [{ candidate, evidence, score: .58 * candidate.score + .42 * evidence }]
    }).sort((a, b) => b.score - a.score)
    const [choice, runnerUp] = backed
    if (!choice || choice.evidence < .81 || keyFor(choice.candidate.action) === (original && keyFor(original.action))) return ranks
    if ((runnerUp && choice.score - runnerUp.score < .025) || (!runnerUp && choice.evidence < .86)) return ranks
    if (original && original.score >= .58 && (choice.candidate.score < original.score - .07 || choice.evidence < .9)) return ranks

    return [{ action: choice.candidate.action, score: Math.max(.46, choice.candidate.score) }, ...ranks]
  }
}
