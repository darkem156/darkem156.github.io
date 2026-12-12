export async function streamChat(url, payload, signal = AbortSignal.timeout(90000)) {
  const started = performance.now()
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify({ ...payload, stream: true }),
    signal,
  })
  if (!response.ok) throw new Error(`Chat HTTP ${response.status}: ${(await response.text()).slice(0, 300)}`)
  if (!response.headers.get('Content-Type')?.includes('text/event-stream') || !response.body) {
    throw new Error('Expected a chat completion streamed as SSE')
  }

  let pending = ''
  let event = []
  let content = ''
  let firstContentMs
  let reasoningChunks = 0
  let finishReason
  let model
  let fingerprint
  let done = false

  function flushEvent() {
    const data = event.join('\n')
    event = []
    if (!data) return
    if (data === '[DONE]') {
      done = true
      return
    }
    const chunk = JSON.parse(data)
    if (chunk.error) throw new Error(chunk.error.message ?? 'The chat stream returned an error')
    model ??= chunk.model
    fingerprint ??= chunk.system_fingerprint
    const choice = chunk.choices?.find(item => item.index === 0)
    const delta = choice?.delta
    if (typeof delta?.content === 'string' && delta.content) {
      firstContentMs ??= performance.now() - started
      content += delta.content
    }
    if (delta?.reasoning_content) reasoningChunks++
    finishReason = choice?.finish_reason ?? finishReason
  }

  function readLine(line) {
    if (!line) flushEvent()
    else if (line.startsWith('data:')) event.push(line.slice(5).replace(/^ /, ''))
  }

  for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
    pending += chunk
    let end
    while (!done && (end = pending.indexOf('\n')) !== -1) {
      readLine(pending.slice(0, end).replace(/\r$/, ''))
      pending = pending.slice(end + 1)
    }
    if (done) break
  }
  if (!done) {
    readLine(pending.replace(/\r$/, ''))
    flushEvent()
  }
  if (!finishReason) throw new Error('Chat stream ended without a finish reason')
  return { content, model, fingerprint, finishReason, reasoningChunks, firstContentMs, totalMs: performance.now() - started }
}
