import { MAX_COMMAND_LENGTH } from './hybridContract'
import { rankWithQwen, usingQwen } from './qwenExperiment'
import type { ModelAction } from './modelCorpus'
import type { HostedRoute } from './hybridRouting'

export type ModelRank = {
  action: ModelAction; score: number; groundedPair?: boolean; composed?: boolean
  hostedRoute?: HostedRoute; hostedCandidates?: ModelRank[]
}
type Pending = { resolve: (ranks: ModelRank[]) => void; reject: (error: Error) => void }
let worker: Worker | undefined
let nextId = 0
let ready = false
const pending = new Map<number, Pending>()
const cached = new Map<string, Promise<ModelRank[]>>()

function startWorker() {
  const instance = new Worker(new URL('./modelWorker.ts', import.meta.url), { type: 'module' })
  instance.onmessage = ({ data }) => {
    const job = pending.get(data.id)
    pending.delete(data.id)
    if (data.type === 'result') {
      ready = true
      job?.resolve(data.ranks)
    } else job?.reject(new Error('The local model could not be loaded'))
  }
  instance.onerror = () => {
    pending.forEach(job => job.reject(new Error('The model worker stopped')))
    pending.clear()
    instance.terminate()
    worker = undefined
    ready = false
  }
  return instance
}

export function modelIsReady() { return ready || (import.meta.env.DEV && usingQwen()) }

export function rankWithModel(query: string) {
  return import.meta.env.DEV && usingQwen() ? rankWithQwen(query, () => rankWithEmbeddings(query)) : rankWithEmbeddings(query)
}

export function warmModel() {
  if (!worker && !(import.meta.env.DEV && usingQwen())) void requestRanks().catch(() => { /* Submission can retry. */ })
}

function requestRanks(query?: string) {
  return new Promise<ModelRank[]>((resolve, reject) => {
    const id = ++nextId
    const instance = worker ??= startWorker()
    pending.set(id, { resolve, reject })
    instance.postMessage({ id, query })
  })
}

function rankWithEmbeddings(input: string) {
  const query = input.trim().slice(0, MAX_COMMAND_LENGTH)
  const existing = cached.get(query)
  if (existing) return existing
  const promise = requestRanks(query).catch(error => { cached.delete(query); throw error })
  cached.set(query, promise)
  if (cached.size > 32) cached.delete(cached.keys().next().value!)
  return promise
}
