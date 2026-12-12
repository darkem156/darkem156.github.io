import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { env, pipeline } from '@huggingface/transformers'
import { modelExamples } from '../src/engine/modelCorpus.ts'
import { createPortfolioRanker } from '../src/engine/portfolioRanker.ts'
import { createRankerFromEncoder } from '../src/engine/modelRanker.ts'
import { planFromModel } from '../src/engine/modelPlanner.ts'
import { cosine, createStaticEncoder } from '../src/engine/staticEncoder.ts'
import { getContext, signature } from './intent-evaluation.mjs'
import { assessIntentEffect } from './intent-effect.mjs'

const { values } = parseArgs({ options: {
  'model-dir': { type: 'string' }, out: { type: 'string' }, vectors: { type: 'string' },
  'cached-vectors': { type: 'string' }, split: { type: 'string', default: 'dev' },
  'candidate-recall': { type: 'boolean', default: false },
} })
if (!values['model-dir'] || !/^[a-z][a-z-]*$/.test(values.split) || values.split === 'train') {
  throw new Error('Supply --model-dir and the name of an evaluation split.')
}
const modelDir = resolve(values['model-dir'])
const data = name => new URL(`../benchmark/${name}`, import.meta.url)
const source = name => new URL(`../src/engine/${name}`, import.meta.url)
const [labelsRaw, rowsRaw, indexRaw, bytes] = await Promise.all([
  readFile(data('labels.json'), 'utf8'),
  readFile(data(`${values.split}.jsonl`), 'utf8'),
  readFile(source('retrievalIndex.json'), 'utf8'),
  readFile(source('staticEmbeddings.bin')),
])
const labels = JSON.parse(labelsRaw)
const rows = rowsRaw.trim().split('\n').map(row => JSON.parse(row))
const index = JSON.parse(indexRaw)
const local = createPortfolioRanker(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), index)
const examples = [
  ...modelExamples,
  ...[...index.groups, ...(index.sectionDetails?.groups ?? [])].flatMap(({ action, texts }) => texts.map(text => ({ action, text }))),
]
const staticEncode = values['candidate-recall']
  ? createStaticEncoder(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)) : undefined
const staticCandidates = staticEncode ? createRankerFromEncoder(staticEncode, examples, {
  projection: index.projection, tools: false,
}) : undefined

env.allowRemoteModels = false
const extractor = await pipeline('feature-extraction', modelDir, {
  dtype: 'q8', device: 'cpu', local_files_only: true,
  session_options: { intraOpNumThreads: 4, interOpNumThreads: 1 },
})
async function embed(texts) {
  const vectors = []
  for (let index = 0; index < texts.length; index += 32) {
    const result = await extractor(texts.slice(index, index + 32).map(text => `query: ${text}`),
      { pooling: 'mean', normalize: true })
    vectors.push(...result.tolist().map(vector => Float32Array.from(vector)))
    if (index > 0 && index % 256 === 0) console.error(`Embedded ${index} / ${texts.length}`)
  }
  return vectors
}
const groups = new Map()
const cached = values['cached-vectors'] ? JSON.parse(await readFile(values['cached-vectors'], 'utf8')) : []
const cachedByText = new Map(cached.map(({ text, vector }) => [text, Float32Array.from(vector)]))
const missing = [...new Set(examples.map(example => example.text))].filter(text => !cachedByText.has(text))
const missingVectors = await embed(missing)
missing.forEach((text, index) => cachedByText.set(text, missingVectors[index]))
const vectors = examples.map(example => cachedByText.get(example.text))
if (values.vectors) {
  await writeFile(values.vectors, JSON.stringify(examples.map(({ text }, index) => ({ text, vector: Array.from(vectors[index]) }))) + '\n')
}
for (const [index, { action }] of examples.entries()) {
  const key = JSON.stringify(action)
  const group = groups.get(key) ?? { action, vectors: [] }
  group.vectors.push(vectors[index])
  groups.set(key, group)
}
const queries = await embed(rows.map(row => row.query))
const report = rows.map((row, index) => {
  const context = getContext(row.context, labels)
  const expected = signature(planFromModel(row.query, [{ action: labels[row.label].action, score: 1 }], context))
  const localRanks = local(row.query)
  const contextual = [...groups.values()].map(({ action, vectors }) => {
    const [a, b = a, c = b] = vectors.map(vector => cosine(vector, queries[index])).sort((left, right) => right - left)
    return { action, score: .8 * a + .1 * b + .1 * c }
  }).sort((left, right) => right.score - left.score)
  const evaluate = ranks => {
    const actual = signature(planFromModel(row.query, ranks, context))
    return { actual, grade: assessIntentEffect(row.label, expected, actual) }
  }
  const [current] = localRanks
  const [lead, second] = contextual
  const protectedLocal = current?.composed || current?.groundedPair || current?.action.kind === 'reject' || (current?.score ?? 0) >= .63
  const supportedContextual = lead?.score >= .82 && lead.score - (second?.score ?? 0) >= .018 && lead.action.kind !== 'reject'
  const combined = !protectedLocal && supportedContextual ? contextual : localRanks
  function candidatePosition(ranks) {
    const position = ranks.findIndex(({ action }) => row.label === 'reject' ? action.kind === 'reject'
      : evaluate([{ action, score: 1 }]).grade.status === 'full')
    return position >= 0 ? position + 1 : null
  }
  return { ...row, expected, local: evaluate(localRanks), contextual: evaluate(contextual), combined: evaluate(combined),
    candidates: contextual.slice(0, 6),
    ...(staticCandidates && staticEncode ? { recall: { static: candidatePosition(staticCandidates(staticEncode(row.query))), contextual: candidatePosition(contextual) } } : {}) }
})
const counts = method => ({
  full: report.filter(row => row[method].grade.status === 'full').length,
  partial: report.filter(row => row[method].grade.status === 'partial').length,
  wrong: report.filter(row => row[method].grade.status === 'wrong').length,
  abstention: report.filter(row => row.label === 'reject' && row[method].grade.status === 'full').length,
})
const summary = { local: counts('local'), contextual: counts('contextual'), combined: counts('combined'), total: rows.length }
if (staticCandidates) {
  summary.recall = Object.fromEntries(['static', 'contextual'].map(method => [method,
    Object.fromEntries([1, 3, 12].map(limit => [limit, report.filter(row => row.recall[method] && row.recall[method] <= limit).length])),
  ]))
}
console.log(JSON.stringify(summary))
if (values.out) await writeFile(values.out, JSON.stringify({ summary, report }, null, 2) + '\n')
await extractor.dispose()
