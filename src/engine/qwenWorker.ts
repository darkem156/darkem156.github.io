import { AutoModelForCausalLM, AutoTokenizer, env, LogitsProcessor, LogitsProcessorList } from '@huggingface/transformers'
import type { Tensor } from '@huggingface/transformers'

const modelId = 'onnx-community/Qwen3.5-0.8B-Text-ONNX'
const revision = '25cdf33f386b487a25f3d743e86442517bdb77ff'
const instruction = 'Route portfolio requests. Answer with the number of the best action. Choose 0 if the request is not supported by the options.'
type Classifier = (prompt: string, choices: number) => Promise<{ chosen: number; tokens: number }>
const engine = self as unknown as {
  navigator: { gpu?: { requestAdapter(): Promise<{ features: Set<string>; limits: { maxBufferSize: number } } | null> } }
  onmessage: ((event: MessageEvent<{ id: number; prompt?: string; choices?: number; forceCpu?: boolean }>) => void) | null
  postMessage(value: unknown): void
}

env.allowLocalModels = false
if (env.backends.onnx.wasm) env.backends.onnx.wasm.numThreads = 1

async function loadGpu(dtype: 'q4f16' | 'q4'): Promise<Classifier> {
  const [tokenizer, model] = await Promise.all([
    AutoTokenizer.from_pretrained(modelId, { revision }),
    AutoModelForCausalLM.from_pretrained(modelId, {
      device: 'webgpu', dtype, revision,
      progress_callback: event => {
        if ('file' in event) engine.postMessage({ type: 'progress', event })
      },
    }),
  ])
  return async (prompt, choices) => {
    const templateOptions = { tokenize: false, add_generation_prompt: true, enable_thinking: false } as const
    const chat = tokenizer.apply_chat_template([
      { role: 'system', content: instruction },
      { role: 'user', content: prompt.replace(/<\|/g, '‹|') },
    ], templateOptions)
    const input = tokenizer(chat, { add_special_tokens: false, truncation: true, max_length: 256 })
    const allowed = Array.from({ length: choices }, (_, index) => {
      const ids = tokenizer(String(index), { add_special_tokens: false }).input_ids.data
      if (ids.length !== 1) throw new Error('Expected a single token per choice')
      return Number(ids[0])
    })
    const logits = new LogitsProcessorList()
    logits.push(new OnlyChoices(allowed))
    const generated = await model.generate({
      ...input, max_new_tokens: 1, do_sample: false, logits_processor: logits, return_dict_in_generate: false,
    }) as Tensor
    const chosen = allowed.indexOf(Number(generated.data[generated.data.length - 1]))
    return { chosen, tokens: input.input_ids.dims[1] }
  }
}

let session: Promise<Classifier> | undefined

class OnlyChoices extends LogitsProcessor {
  constructor(private readonly ids: number[]) { super() }

  _call(_inputIds: bigint[][], logits: Tensor) {
    const { data } = logits
    const scores = this.ids.map(id => Number(data[id]))
    if (!(data instanceof Float32Array)) throw new Error('Unexpected classifier tensor type')
    data.fill(-Infinity)
    this.ids.forEach((id, index) => { data[id] = scores[index] })
    return logits
  }
}

engine.onmessage = async ({ data: { id, prompt, choices, forceCpu } }) => {
  try {
    const started = performance.now()
    if (!session) {
      const adapter = forceCpu ? null : await engine.navigator.gpu?.requestAdapter().catch(() => null)
      if (adapter) {
        const dtype = adapter.features.has('shader-f16') ? 'q4f16' : 'q4'
        engine.postMessage({ type: 'device', maxBufferSize: adapter.limits.maxBufferSize, dtype, device: 'webgpu' })
        session = loadGpu(dtype)
      } else {
        engine.postMessage({ type: 'device', dtype: 'q3_k_s', device: 'wasm' })
        session = import('./qwenCpu').then(({ loadCpuQwen }) => loadCpuQwen(instruction, (loaded, total) => {
          const file = 'model.gguf'
          engine.postMessage({ type: 'progress', event: { status: loaded >= total ? 'done' : 'progress', file, loaded } })
        }))
      }
    }
    const classify = await session

    if (prompt === undefined || choices === undefined) {
      engine.postMessage({ id, type: 'ready', loadMs: performance.now() - started })
      return
    }
    const result = await classify(prompt, choices)
    engine.postMessage({ id, type: 'choice', ...result, inferenceMs: performance.now() - started })
  } catch (error) {
    engine.postMessage({ id, type: 'error', message: error instanceof Error ? error.message : String(error) })
  }
}
