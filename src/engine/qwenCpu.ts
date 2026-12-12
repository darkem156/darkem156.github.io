import { Wllama } from '@wllama/wllama'
import wasm from '@wllama/wllama/esm/wasm/wllama.wasm?url'
import compatWasm from '@wllama/wllama-compat/wasm/wllama.wasm?url'

const modelUrl = 'https://huggingface.co/unsloth/Qwen3.5-0.8B-GGUF/resolve/6ab461498e2023f6e3c1baea90a8f0fe38ab64d0/Qwen3.5-0.8B-Q3_K_S.gguf'

export async function loadCpuQwen(instruction: string, onProgress: (loaded: number, total: number) => void) {
  const model = new Wllama({ default: wasm }, { parallelDownloads: 1, suppressNativeLog: true })
  model.setCompat({ wasm: compatWasm })
  await model.loadModelFromUrl(modelUrl, {
    n_gpu_layers: 0, n_threads: 1, n_ctx: 256, n_batch: 64, n_ubatch: 64, rpc_workers: 0,
    reasoning: false,
    progressCallback: ({ loaded, total }) => onProgress(loaded, total),
  })

  return async (prompt: string, choices: number) => {
    const safePrompt = prompt.replace(/<\|/g, '‹|')
    const input = `<|im_start|>system\n${instruction}<|im_end|>\n<|im_start|>user\n${safePrompt}<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n`
    const result = await model.createCompletion({
      prompt: input,
      max_tokens: 1,
      temperature: 0,
      grammar: `root ::= [0-${choices - 1}]`,
    })
    const text = result.choices[0]?.text.trim()
    return { chosen: text && /^\d$/.test(text) ? Number(text) : -1, tokens: result.usage?.prompt_tokens ?? 0 }
  }
}
