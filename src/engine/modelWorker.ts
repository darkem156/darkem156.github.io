import { createPortfolioRanker } from './portfolioRanker'
import { createHostedRouter } from './hybridRouting'
import { createStaticEncoder } from './staticEncoder'
import retrievalIndex from './retrievalIndex.json'

const worker = self as unknown as {
  postMessage: (value: unknown) => void
  onmessage: ((event: MessageEvent<{ id: number; query?: string }>) => void) | null
}
let ranker: ReturnType<typeof loadRanker> | undefined

async function loadRanker() {
  const response = await fetch(new URL('./staticEmbeddings.bin', import.meta.url))
  if (!response.ok) throw new Error('The embedding model could not be loaded')
  const bytes = await response.arrayBuffer()
  const rank = createPortfolioRanker(bytes, retrievalIndex as Parameters<typeof createPortfolioRanker>[1])
  const route = createHostedRouter(createStaticEncoder(bytes))
  return (query: string) => {
    const ranks = rank(query)
    const hostedRoute = route(query, ranks)
    if (!hostedRoute) return ranks
    const [first, ...rest] = ranks
    return [{ ...(first ?? { action: { kind: 'reject' as const }, score: 0 }), hostedRoute, hostedCandidates: rank.hostedShortlist(query) }, ...rest]
  }
}

worker.onmessage = async ({ data: { id, query } }) => {
  const loading = ranker ??= loadRanker()
  try {
    const rank = await loading
    worker.postMessage({ type: 'result', id, ranks: query === undefined ? [] : rank(query) })
  } catch {
    if (ranker === loading) ranker = undefined
    worker.postMessage({ type: 'error', id })
  }
}
