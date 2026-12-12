import { normalize } from './semanticEngine.ts'

export type Experiment = 'retrieval' | 'delivery' | 'routing'
type Locale = 'es' | 'en'
type Copy = Record<Locale, string>

export const experimentLabels: Record<Experiment, Copy> = {
  retrieval: { es: 'Ver cómo Urbi cita fuentes', en: 'See how Urbi cites sources' },
  delivery: { es: 'Ver el reintento de pago', en: 'See the payment retry' },
  routing: { es: 'Ver el trabajo de infraestructura de KENDUIT', en: 'See the KENDUIT infrastructure work' },
}

export const experimentCommands: Record<Experiment, Copy> = {
  retrieval: { es: 'Abre la demo de RAG', en: 'Open the RAG demo' },
  delivery: { es: 'Abre la demo de API idempotente', en: 'Open the idempotent API demo' },
  routing: { es: 'Abre la demo de balanceo', en: 'Open the load balancing demo' },
}

// Existing demo commands and shared URLs now point to the related project evidence.
export const experimentEvidence = {
  retrieval: { projectId: 'urbaniaplaneacion-saas', highlight: 'urbi-retrieval', anchor: 'evidence-urbi-retrieval' },
  delivery: { projectId: 'kenduit-platform', workSample: 'payment-confirmation', anchor: 'evidence-kenduit-platform-payment-confirmation' },
  routing: { projectId: 'kenduit-platform', workSample: 'deployment', anchor: 'evidence-kenduit-platform-deployment' },
} as const satisfies Record<Experiment, {
  projectId: string
  highlight?: string
  workSample?: 'payment-confirmation' | 'deployment'
  anchor: `evidence-${string}`
}>

export function experimentFromQuery(query: string): Experiment | undefined {
  const phrase = normalize(query).split(/\b(?:luego|despues|a continuacion|then|followed by)\b/)
    .find(clause => /\b(?:demo|laboratorio|simulacion|simula|simulate|experiment|lab)\b/.test(clause))
  if (!phrase) return undefined
  if (/\b(?:rag|recuperacion|retrieval)\b/.test(phrase)) return 'retrieval'
  if (/\b(?:api|webhook|idempotente|idempotencia|idempotent|idempotency)\b/.test(phrase)) return 'delivery'
  if (/\b(?:balanceo|routing|balance|balancing|cloud|infraestructura|infrastructure|replicas)\b/.test(phrase)) return 'routing'
}

export const deliveries = [
  { id: 'evt-a4', invoice: 'A', amount: 100 },
  { id: 'evt-b7', invoice: 'B', amount: 65 },
  { id: 'evt-a4', invoice: 'A', amount: 100 },
] as const

export function processDeliveries(count: number, deduplicate: boolean) {
  const seen = new Set<string>()
  let total = 0
  const log = deliveries.slice(0, count).map(event => {
    const duplicate = seen.has(event.id)
    const applied = !duplicate || !deduplicate
    if (applied) total += event.amount
    seen.add(event.id)
    return { ...event, duplicate, applied }
  })
  return { log, total, prevented: log.filter(event => !event.applied).length }
}
