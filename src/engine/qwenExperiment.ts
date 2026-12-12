import type { ModelAction } from './modelCorpus'
import type { ModelRank } from './modelClient'

type Trial = { totalMs: number; shortlistMs: number; inferenceMs: number; tokens: number; action: string }
const weights = { q4f16: 469_331_968, q4: 550_764_544, q3_k_s: 440_750_336 }
type DType = keyof typeof weights
type Phase = 'idle' | 'loading' | 'ready' | 'running' | 'error'
type State = {
  phase: Phase
  weightBytes: number
  weightTarget: number
  device?: 'webgpu' | 'wasm'
  dtype?: DType
  weightReadMs?: number
  loadMs?: number
  maxBufferSize?: number
  file?: string
  error?: string
  trials: Trial[]
}

type WorkerReply = {
  id?: number
  type: 'progress' | 'device' | 'ready' | 'choice' | 'error'
  event?: { status: string; file: string; loaded?: number }
  maxBufferSize?: number
  device?: 'webgpu' | 'wasm'
  dtype?: DType
  loadMs?: number
  chosen?: number
  tokens?: number
  inferenceMs?: number
  message?: string
}

const storageKey = 'portfolio-qwen-active'
const empty = (): State => ({ phase: 'idle', weightBytes: 0, weightTarget: weights.q4f16, trials: [] })
const listeners = new Set<() => void>()
const pending = new Map<number, { resolve(value: WorkerReply): void; reject(error: Error): void }>()
let state = empty()
let worker: Worker | undefined
let counter = 0
let loadStarted = 0

export function previousQwenPhase() {
  try { return sessionStorage.getItem(storageKey) } catch { return null }
}

function update(next: Partial<State>) {
  state = { ...state, ...next }
  if (next.phase) {
    try {
      if (next.phase === 'loading' || next.phase === 'running') sessionStorage.setItem(storageKey, next.phase)
      else sessionStorage.removeItem(storageKey)
    } catch { /* The experiment can run with storage disabled. */ }
  }
  for (const listener of listeners) listener()
}

export function subscribeQwen(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
export function getQwenState() { return state }
export function usingQwen() { return state.phase === 'ready' || state.phase === 'running' }

function release(error: Error) {
  worker?.terminate()
  worker = undefined
  for (const job of pending.values()) job.reject(error)
  pending.clear()
}

export function stopQwen() {
  release(new Error('Qwen experiment stopped'))
  update({ phase: 'idle', file: undefined })
}

function send(request: { prompt?: string; choices?: number; forceCpu?: boolean }, timeoutMs: number) {
  const id = ++counter
  const instance = worker
  if (!instance) return Promise.reject(new Error('Qwen is unavailable'))
  return new Promise<WorkerReply>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      const error = new Error('Qwen timed out')
      release(error)
      update({ phase: 'error', error: error.message })
    }, timeoutMs)
    pending.set(id, {
      resolve(value) { clearTimeout(timer); resolve(value) },
      reject(error) { clearTimeout(timer); reject(error) },
    })
    instance.postMessage({ id, ...request })
  })
}

export async function startQwen(forceCpu = false) {
  if (worker) return
  state = empty()
  loadStarted = performance.now()
  update({ phase: 'loading' })
  try {
    const instance = new Worker(new URL('./qwenWorker.ts', import.meta.url), { type: 'module' })
    worker = instance
    instance.onmessage = ({ data }: MessageEvent<WorkerReply>) => {
      if (worker !== instance) return
      const progress = data.event
      if (data.type === 'progress' && progress && /\.(onnx_data|gguf)$/.test(progress.file)) {
        if (progress.status === 'progress' && typeof progress.loaded === 'number') {
          update({ file: progress.file, weightBytes: progress.loaded })
        } else if (progress.status === 'done') {
          update({ file: undefined, weightBytes: state.weightTarget, weightReadMs: performance.now() - loadStarted })
        }
      }
      if (data.type === 'device' && data.dtype) update({ maxBufferSize: data.maxBufferSize, device: data.device, dtype: data.dtype, weightTarget: weights[data.dtype] })
      if (data.id === undefined) return
      const job = pending.get(data.id)
      pending.delete(data.id)
      if (data.type === 'error') job?.reject(new Error(data.message ?? 'Qwen failed'))
      else job?.resolve(data)
    }
    instance.onerror = event => {
      const error = new Error(event.message || 'Qwen worker stopped')
      release(error)
      update({ phase: 'error', error: error.message })
    }
    const result = await send({ forceCpu }, 300_000)
    if (worker === instance) update({ phase: 'ready', loadMs: result.loadMs, weightBytes: state.weightTarget })
  } catch (error) {
    if (getQwenState().phase === 'idle') return
    release(error instanceof Error ? error : new Error(String(error)))
    update({ phase: 'error', error: error instanceof Error ? error.message : String(error) })
  }
}

function nameAction(action: ModelAction) {
  return Object.values(action).flat().join(' ').slice(0, 100)
}

export async function rankWithQwen(query: string, shortlist: () => Promise<ModelRank[]>): Promise<ModelRank[]> {
  if (state.phase !== 'ready') throw new Error('Qwen is busy')
  const instance = worker
  const started = performance.now()
  update({ phase: 'running' })
  try {
    const ranks = await shortlist()
    if (worker !== instance) throw new Error('Qwen experiment stopped')
    const reject: ModelAction = ranks.find(rank => rank.action.kind === 'reject')?.action ?? { kind: 'reject' }
    const candidates = [reject, ...ranks.filter(rank => rank.action.kind !== 'reject').slice(0, 6).map(rank => rank.action)]
    const shortlistMs = performance.now() - started
    const prompt = `Request: ${query}\n${candidates.map((action, index) => `${index}. ${nameAction(action)}`).join('\n')}`
    const response = await send({ prompt, choices: candidates.length }, 90_000)
    const selected = candidates[response.chosen ?? -1] ?? reject
    update({
      phase: 'ready', error: undefined,
      trials: [...state.trials.slice(-29), {
        totalMs: performance.now() - started, shortlistMs,
        inferenceMs: response.inferenceMs ?? 0, tokens: response.tokens ?? 0, action: nameAction(selected),
      }],
    })
    return [{ action: selected, score: 1 }]
  } catch (error) {
    if (worker === instance) {
      release(error instanceof Error ? error : new Error(String(error)))
      update({ phase: 'error', error: error instanceof Error ? error.message : String(error) })
    }
    throw error
  }
}
