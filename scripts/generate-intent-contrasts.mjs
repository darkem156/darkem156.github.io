import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { streamChat } from './chat-sse.mjs'

const { values } = parseArgs({ options: {
  endpoint: { type: 'string' }, out: { type: 'string' },
  concurrency: { type: 'string', default: '4' },
} })
assert.ok(values.endpoint && values.out, 'Use --endpoint and --out')
const concurrency = Number(values.concurrency)
assert.ok(Number.isInteger(concurrency) && concurrency >= 1 && concurrency <= 6, 'Concurrency must be between 1 and 6')

const labels = JSON.parse(await readFile(new URL('../benchmark/labels.json', import.meta.url), 'utf8'))
const train = (await readFile(new URL('../benchmark/train.jsonl', import.meta.url), 'utf8'))
  .trim().split('\n').map(line => JSON.parse(line))

const distinctions = [
  ['usage', 'favorites'], ['usage', 'strength'], ['favorites', 'skills'],
  ['featured', 'projects'], ['challenge', 'featured'], ['production-story', 'production-filter'],
  ['backend', 'frontend'], ['backend', 'cloud'], ['cloud', 'routing-demo'],
  ['contact', 'experience'], ['english', 'contact'], ['skills', 'projects'],
  ['graph', 'lab'], ['lab', 'portfolio'], ['lab', 'retrieval-demo'],
  ['urbania', 'urbi-evidence'], ['kenduit', 'checkout-evidence'], ['legal', 'retrieval-demo'],
  ['react', 'frontend'], ['rag', 'ai'], ['rag', 'retrieval-demo'],
  ['delivery-demo', 'checkout-evidence'], ['delivery-demo', 'routing-demo'],
  ['compare-python', 'python'], ['compare-pair', 'parallel'], ['parallel-stack', 'tour'],
  ['context-next', 'context-second'], ['context-compare', 'compare-pair'],
  ['projects', 'reject'], ['contact', 'reject'], ['production-story', 'reject'],
  ['portfolio', 'reject'], ['python', 'reject'], ['context-next', 'reject'],
]

const pair = {
  type: 'object', additionalProperties: false, required: ['a', 'b'],
  properties: { a: { type: 'string' }, b: { type: 'string' } },
}
const batch = { type: 'array', items: pair, minItems: 8, maxItems: 10 }
const format = {
  type: 'json_schema', json_schema: { name: 'contrasts', strict: true, schema: {
    type: 'object', additionalProperties: false, required: ['es', 'en'],
    properties: { es: batch, en: batch },
  } },
}
const instruction = [
  'Create minimal contrast pairs of visitor queries for a bilingual developer portfolio.',
  'In each pair, a needs action A and b needs action B. Both should be plausible inputs for the same web page.',
  'Share a subject or a setting when possible but make the actionable request unambiguously different.',
  'Use eight distinct phrasings per language. Vary the subject, use speaker fragments and full sentences, and try negation or a brief preamble when natural.',
  'Treat any required prior context as already visible. For unsupported examples, ask for something the portfolio cannot show or do. Do not include other application operations besides the two provided.',
  'The supplied examples are training context. Do not copy them. Limit each query to 150 characters.',
].join(' ')

const output = resolve(values.out)
await mkdir(output, { recursive: true })
let next = 0
async function worker() {
  while (next < distinctions.length) {
    const [a, b] = distinctions[next++]
    const destination = resolve(output, `${a}--${b}.json`)
    try { await readFile(destination); continue } catch (error) { if (error.code !== 'ENOENT') throw error }
    const examples = label => train.filter(row => row.label === label).slice(0, 4).map(row => row.query)
    const response = await streamChat(values.endpoint, {
      temperature: .65, max_tokens: 1950,
      chat_template_kwargs: { enable_thinking: false }, response_format: format,
      messages: [
        { role: 'system', content: instruction },
        { role: 'user', content: JSON.stringify({
          A: { label: a, description: labels[a].description, examples: examples(a) },
          B: { label: b, description: labels[b].description, examples: examples(b) },
        }) },
      ],
    })
    const parsed = JSON.parse(response.content)
    const rows = []
    for (const language of ['es', 'en']) {
      assert.ok(Array.isArray(parsed[language]), `Missing language in ${a} / ${b}`)
      for (const item of parsed[language]) {
        if (typeof item?.a !== 'string' || typeof item.b !== 'string') continue
        const first = item.a.trim()
        const second = item.b.trim()
        if (first.length < 5 || second.length < 5 || first.length > 150 || second.length > 150) continue
        if (first.toLowerCase() === second.toLowerCase()) continue
        rows.push({ query: first, label: a, language }, { query: second, label: b, language })
      }
    }
    assert.ok(rows.length >= 24, `Too few valid training rows in ${a} / ${b}`)
    await writeFile(destination, JSON.stringify({ model: response.model, fingerprint: response.fingerprint, rows }, null, 2) + '\n')
    console.error(`${a} / ${b} · ${rows.length}`)
  }
}

await Promise.all(Array.from({ length: concurrency }, worker))
