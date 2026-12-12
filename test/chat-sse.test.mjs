import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { streamChat } from '../scripts/chat-sse.mjs'

test('reads SSE across chunk boundaries and separates visible output from reasoning', async t => {
  const stream = [
    ': keep-alive\r\n\r\n',
    'data: {"model":"qwen4","system_fingerprint":"probe","choices":[{"index":0,"delta":{"reasoning_content":"hidden"}}]}\r\n\r\n',
    'data: {"choices":[{"index":0,"delta":{"content":"caché"}}]}\r\n\r\n',
    'data: {"choices":[{"index":0,"delta":{"content":" lista"},"finish_reason":"stop"}]}\r\n\r\n',
    'data: [DONE]\r\n\r\n',
  ].join('')
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(new ReadableStream({
    start(controller) {
      const bytes = new TextEncoder().encode(stream)
      for (const byte of bytes) controller.enqueue(Uint8Array.of(byte))
      controller.close()
    },
  }), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8' } }))

  const payload = { messages: [{ role: 'user', content: 'Test' }] }
  const result = await streamChat('http://example.test/v1/chat/completions', payload)
  assert.equal(result.content, 'caché lista')
  assert.equal(result.reasoningChunks, 1)
  assert.equal(result.finishReason, 'stop')
  assert.equal(result.model, 'qwen4')
  assert.equal(result.fingerprint, 'probe')
  assert.ok(Number.isFinite(result.firstContentMs))
  assert.deepEqual(JSON.parse(fetch.mock.calls[0].arguments[1].body), { ...payload, stream: true })
})

test('rejects a truncated stream without a finish reason', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response(
    'data: {"choices":[{"index":0,"delta":{"content":"unfinished"}}]}\n\n',
    { headers: { 'Content-Type': 'text/event-stream' } },
  ))

  await assert.rejects(streamChat('http://example.test/v1/chat/completions', {}), /without a finish reason/)
})

test('a partial SSE reference preserves the complete local benchmark and exits with failure', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'portfolio-benchmark-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  let requests = 0
  const server = createServer((_, response) => {
    if (++requests > 1) {
      response.writeHead(502)
      response.end('Bad Gateway')
      return
    }
    response.writeHead(200, { 'Content-Type': 'text/event-stream' })
    const chunk = { choices: [{ index: 0, delta: { content: '{"label":"usage"}' }, finish_reason: 'stop' }] }
    response.end(`data: ${JSON.stringify(chunk)}\n\ndata: [DONE]\n\n`)
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  const out = join(directory, 'report.json')
  const script = fileURLToPath(new URL('../scripts/benchmark-intents.mjs', import.meta.url))
  const endpoint = `http://127.0.0.1:${server.address().port}/v1/chat/completions`
  const error = await new Promise(resolve => execFile(process.execPath,
    [script, '--split', 'holdout', '--limit', '3', '--chat-url', endpoint, '--out', out], resolve))

  assert.equal(error?.code, 1)
  const { summary, qwenReference, report } = JSON.parse(await readFile(out, 'utf8'))
  assert.equal(summary.production.effect.total, 3)
  assert.equal(summary.qwen, undefined)
  assert.equal(qwenReference.completed, 1)
  assert.equal(qwenReference.expected, 3)
  assert.equal(qwenReference.failure.row, report[1].id)
  assert.match(qwenReference.failure.message, /HTTP 502/)
  assert.ok(report[0].predictions.qwen)
  assert.equal(report[2].predictions.qwen, undefined)
  assert.equal(requests, 2)
})
