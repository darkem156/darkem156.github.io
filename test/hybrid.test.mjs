import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import worker from '../server/portfolioWorker.mjs'
import { resolveHostedCommand } from '../src/engine/hybridClient.ts'
import { createHostedRouter } from '../src/engine/hybridRouting.ts'
import { planFromModel } from '../src/engine/modelPlanner.ts'
import { createPortfolioRanker } from '../src/engine/portfolioRanker.ts'
import { createStaticEncoder } from '../src/engine/staticEncoder.ts'

const endpoint = 'https://portfolio.example/api/portfolio-ai'
const context = { workspace: null, result: null }
const decode = (query, ranks) => planFromModel(query, ranks, context)

test('embeddings route direct requests locally and policy explanations to hosted synthesis', async () => {
  const input = await readFile(new URL('../src/engine/staticEmbeddings.bin', import.meta.url))
  const bytes = input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength)
  const index = JSON.parse(await readFile(new URL('../src/engine/retrievalIndex.json', import.meta.url)))
  const rank = createPortfolioRanker(bytes, index)
  const route = createHostedRouter(createStaticEncoder(bytes))
  for (const query of [
    'Abre Urbania', '¿Qué tecnologías usas más?', 'Open the KENDUIT checkout', 'Compare Urbania and KENDUIT',
    '¿Qué comiste hoy?', 'What tools do you use the most at work?', 'Where is the case study for this website?',
    'Deploy a copy of my application to the server you use for this site.',
  ]) {
    assert.equal(route(query, rank(query)), undefined, query)
  }
  for (const query of [
    'Explain the trade-offs between the search used in Urbi and this portfolio',
    'Para una vacante con React y APIs, ¿qué parte de tu experiencia es la mejor evidencia y por qué?',
    'Compare how Urbania and the legal prototype use retrieval, and explain what you would change for a new client',
    '¿Cómo evaluarías la precisión y velocidad de Urbi si tuvieras que presentarlo en una entrevista?',
  ]) {
    assert.equal(route(query, rank(query)), 'synthesis', query)
  }
})

test('a direct request makes no network call and a hosted answer can select only an offered view and sources', async t => {
  const query = '¿Qué aprendiste al comparar las decisiones de Urbania y del prototipo jurídico?'
  const local = { action: { kind: 'profile', question: 'architectureDecision' }, score: .66 }
  const alternate = { action: { kind: 'profile', question: 'measuredImpact' }, score: .62 }
  const localPlan = decode(query, [local, alternate])
  const args = { endpoint, query, localPlan, decode, language: 'es', active: null, signal: new AbortController().signal }
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ choice: 2, references: [1, 2], answer: 'Dos decisiones con evidencia publicada.' }))
  assert.equal(await resolveHostedCommand({ ...args, ranks: [local, alternate] }), localPlan)
  assert.equal(fetch.mock.callCount(), 0)
  const hosted = await resolveHostedCommand({ ...args, ranks: [{ ...local, hostedRoute: 'synthesis' }, alternate] })
  assert.equal(hosted.workspace.highlight, 'slot-cache')
  assert.equal(hosted.workspace.hostedAnswer.text, 'Dos decisiones con evidencia publicada.')
  assert.equal(hosted.workspace.hostedAnswer.sources.length, 2)
  fetch.mock.mockImplementation(async () => Response.json({ choice: 0, references: [], answer: '' }))
  assert.equal(await resolveHostedCommand({ ...args, ranks: [{ ...local, hostedRoute: 'synthesis' }, alternate] }), localPlan)
  fetch.mock.mockImplementation(async () => Response.json({ choice: 900, references: [], answer: '' }))
  assert.equal(await resolveHostedCommand({ ...args, ranks: [{ ...local, hostedRoute: 'review' }, alternate] }), localPlan)
  fetch.mock.mockImplementation(async () => new Response(null, { status: 429 }))
  assert.equal(await resolveHostedCommand({ ...args, ranks: [{ ...local, hostedRoute: 'review' }, alternate] }), localPlan)
})

test('the gateway reserves budget for each provider attempt and fails closed when the allowance runs out', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 429 }))
  const request = () => new Request(endpoint, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://portfolio.example' },
    body: JSON.stringify({ query: 'Why this design?', language: 'en', mode: 'review', context: '', candidates: ['Urbi'], sources: [] }),
  })
  let calls = 0, alternate = 0
  const env = {
    GROQ_API_KEY: 'test-only',
    PORTFOLIO_BUDGET: { getByName: () => ({
      fetch: async () => new Response(null, { status: ++calls <= 2 ? 204 : 429 }),
    }) },
    AI: { run: async () => { alternate++; return { response: '{"choice":1,"references":[],"answer":""}' } } },
  }
  const response = await worker.fetch(request(), env)
  assert.equal(response.status, 200)
  assert.equal((await response.json()).choice, 1)
  assert.equal(calls, 2)
  assert.equal(fetch.mock.callCount(), 1)
  assert.equal(alternate, 1)
  assert.equal((await worker.fetch(request(), env)).status, 429)
  assert.equal(fetch.mock.callCount(), 1)
})
