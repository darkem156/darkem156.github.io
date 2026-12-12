import examples from './capabilityExamples.json' with { type: 'json' }
import type { UnavailableScope } from './modelCorpus'
import type { createQuerySpans } from './portfolioTools'
import { cosine } from './staticEncoder.ts'
import type { createStaticEncoder } from './staticEncoder'

type LimitedCapability = Exclude<UnavailableScope, 'technology'>

const payrollObjects = [
  ['talón del sueldo', 'descripción del puesto'],
  ['recibo de salario', 'recibo de una compra'],
  ['nómina del empleado', 'funciones del empleado'],
  ['nómina mensual', 'responsabilidades mensuales'],
  ['comprobante salarial', 'comprobante de un pedido'],
  ['acuerdo salarial privado', 'acuerdo de trabajo público'],
  ['condiciones de sueldo', 'condiciones de trabajo'],
  ['payroll statement', 'project report'],
  ['employee pay slip', 'customer payment receipt'],
  ['paycheck deductions', 'billing adjustments'],
  ['employment compensation terms', 'employment role details'],
]

export function createCapabilityScope(encode: ReturnType<typeof createStaticEncoder>) {
  const objects = payrollObjects.map(([unavailable, available]) => ({
    unavailable: encode(unavailable), available: encode(available),
  }))
  const collections = Object.entries(examples).map(([scope, pairs]) => ({
    scope: scope as LimitedCapability,
    pairs: pairs.map(([unavailable, available]) => ({ unavailable: encode(unavailable), available: encode(available) })),
  }))

  return (query: string, spans: ReturnType<typeof createQuerySpans>, tentativeContact = false,
    strongEvidenceOnly = false): LimitedCapability | undefined => {
    const vector = encode(query)
    let match: { scope: LimitedCapability; similarity: number } | undefined

    for (const { scope, pairs } of collections) {
      if (strongEvidenceOnly && scope !== 'evidence') continue
      let strongest = 0
      let second = 0
      let publicAction = 0
      let near = { relevance: 0, difference: 0 }
      let runnerUp = near
      for (const pair of pairs) {
        const similarity = cosine(vector, pair.unavailable)
        if (similarity >= strongest) {
          second = strongest
          strongest = similarity
        } else if (similarity > second) {
          second = similarity
        }
        const available = cosine(vector, pair.available)
        publicAction = Math.max(publicAction, available)
        if (tentativeContact) {
          const evidence = { relevance: Math.max(similarity, available), difference: similarity - available }
          if (evidence.relevance >= near.relevance) {
            runnerUp = near
            near = evidence
          } else if (evidence.relevance > runnerUp.relevance) runnerUp = evidence
        }
      }

      // Two nearby examples must support abstention, and the closest public
      // alternative must be further away. Topic similarity alone is insufficient.
      const wellSupported = strongEvidenceOnly
        ? strongest >= .61 && second >= .54 && strongest - publicAction >= .11
        : strongest >= .54 && second >= .44 && strongest - publicAction >= .06
      // A weak Contact suggestion often shares the topic with a delegated
      // operation. Check both sides of its two closest example pairs.
      const delegated = tentativeContact && scope === 'communication' && strongest >= .53 && strongest >= publicAction
        && near.difference > 0 && runnerUp.difference > 0 && near.difference + runnerUp.difference >= .16
      if ((wellSupported || delegated) && (!match || strongest > match.similarity)) {
        match = { scope, similarity: strongest }
      }
    }

    if (match) return match.scope

    // The name of an employer can dominate the full sentence. Look for the
    // requested artifact in a short span and contrast it with public evidence.
    const privateArtifact = [1, 2, 3, 4].some(length => spans.windowVectors(length).some(span =>
      objects.some(({ unavailable, available }) => {
        const similarity = cosine(span, unavailable)
        return similarity >= .74 && similarity - cosine(span, available) >= .22
      }),
    ))
    return privateArtifact ? 'evidence' : undefined
  }
}
