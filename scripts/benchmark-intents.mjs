import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import capabilityExamples from '../src/engine/capabilityExamples.json' with { type: 'json' }
import { modelExamples } from '../src/engine/modelCorpus.ts'
import { planFromModel } from '../src/engine/modelPlanner.ts'
import { createHybridDecisionHead } from '../src/engine/decisionHead.ts'
import { createStaticEncoder } from '../src/engine/staticEncoder.ts'
import { assessIntentEffect } from './intent-effect.mjs'
import { getPlan, getContext, signature } from './intent-evaluation.mjs'
import { streamChat } from './chat-sse.mjs'
import { createModelRanker, createRankerFromEncoder, preferSupportedRanks } from '../src/engine/modelRanker.ts'
import { createPortfolioRanker } from '../src/engine/portfolioRanker.ts'
import { createPublicViewRanker } from './public-view-ranker.ts'
import { createOrderedSegmentRanker } from './ordered-segment-ranker.ts'
import { createEmbeddingAgreement } from '../src/engine/embeddingAgreement.ts'
import { createEmployerResidual } from '../src/engine/employerResidual.ts'
import { createFamilyRetrieval } from './family-retrieval.ts'
import { focusQuery } from '../src/engine/queryFocus.ts'
import { createQuerySpans } from '../src/engine/portfolioTools.ts'

const { values: options } = parseArgs({ options: {
  split: { type: 'string', default: 'test' },
  'qwen-url': { type: 'string' },
  'examples-dir': { type: 'string' },
  'retrieval-index': { type: 'string' },
  weights: { type: 'string' },
  projection: { type: 'string' },
  'chat-url': { type: 'string' },
  'decision-results': { type: 'string' },
  'decision-head': { type: 'boolean', default: false },
  'numeric-labels': { type: 'boolean', default: false },
  'candidate-recall': { type: 'boolean', default: false },
  'public-view-reranking': { type: 'boolean', default: false },
  'ordered-segments': { type: 'boolean', default: false },
  'employer-residual': { type: 'boolean', default: false },
  'without-employer-residual': { type: 'boolean', default: false },
  'embedding-agreement': { type: 'boolean', default: false },
  'agreement-examples': { type: 'string' },
  'without-embedding-agreement': { type: 'boolean', default: false },
  'model2vec-dir': { type: 'string' },
  'family-projection': { type: 'string' },
  'without-capability-scope': { type: 'boolean', default: false },
  'without-clause-scope': { type: 'boolean', default: false },
  'validate-only': { type: 'boolean', default: false },
  out: { type: 'string' },
  limit: { type: 'string' },
} })
const evaluationSplits = ['dev', 'test', 'verification', 'contrast', 'recruiter', 'holdout', 'scope', 'acceptance', 'visitor', 'natural', 'ordered', 'mixed', 'situations', 'generalization', 'boundary', 'indirect', 'requested-view', 'visitor-goals', 'capability', 'job-visit', 'recruiter-paths', 'portfolio-navigation', 'interview-flow', 'interaction-routes', 'simple-queries', 'quick-queries', 'career-facts', 'public-profile', 'recruiter-first-look', 'recruiter-free-text', 'interview-practice', 'evidence-retrieval', 'public-evidence-boundaries', 'visitor-bilingual-check', 'employer-case-contrast', 'role-and-evidence', 'recruiter-unseen', 'recruiter-live-check', 'portfolio-visitor-reserved', 'evidence-destinations']
assert.ok(evaluationSplits.includes(options.split), `Use ${evaluationSplits.join(', ')} as the evaluation split.`)
assert.ok(!(options['qwen-url'] && options['chat-url']), 'Use one Qwen endpoint per run.')
const qwenEnabled = Boolean(options['qwen-url'] || options['chat-url'])
const limit = options.limit ? Number(options.limit) : Infinity
assert.ok(limit === Infinity || Number.isSafeInteger(limit) && limit > 0, 'Limit must be a positive integer.')

const corpusDirectory = new URL('../benchmark/', import.meta.url)
const labels = JSON.parse(await readFile(new URL('labels.json', corpusDirectory), 'utf8'))
const sources = Object.fromEntries(await Promise.all(['train', ...evaluationSplits].map(async split => {
  const source = await readFile(new URL(`${split}.jsonl`, corpusDirectory), 'utf8')
  return [split, source]
})))
const partitions = Object.fromEntries(Object.entries(sources).map(([split, source]) => [
  split, source.trim().split('\n').map(line => JSON.parse(line)),
]))
const retrievalIndex = JSON.parse(await readFile(options['retrieval-index'] ?? new URL('../src/engine/retrievalIndex.json', import.meta.url), 'utf8'))
const diagnosticGroups = [
  ...retrievalIndex.groups,
  ...(retrievalIndex.augmentation?.groups ?? []),
  ...(retrievalIndex.recovery?.groups ?? []),
  ...(retrievalIndex.sectionDetails?.groups ?? []),
]
const retrievalExamples = [...modelExamples, ...diagnosticGroups.flatMap(({ action, texts }) => texts.map(text => ({ text, action })))]
const baselineText = new Set([
  ...modelExamples.map(example => normalized(example.text)),
  ...Object.values(capabilityExamples).flat(2).map(normalized),
  ...diagnosticGroups.flatMap(group => group.texts.map(normalized)),
])
const ids = new Set()
const texts = new Set()
const families = new Map()

for (const [split, rows] of Object.entries(partitions)) {
  for (const row of rows) {
    const text = normalized(row.query)
    assert.ok(labels[row.label], `Unknown label: ${row.label}`)
    assert.ok(!row.context || labels[row.context], `Unknown context: ${row.context}`)
    assert.ok(!ids.has(row.id) && !texts.has(text), `Duplicate query: ${row.id}`)
    assert.ok(!families.has(row.family) || families.get(row.family) === split, `Family leakage: ${row.family}`)
    if (split !== 'train') assert.ok(!baselineText.has(text), `Production example in holdout: ${row.id}`)
    ids.add(row.id)
    texts.add(text)
    families.set(row.family, split)
  }
}

function normalized(text) {
  return text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

const datasetSha256 = createHash('sha256').update(sources[options.split]).digest('hex')
const rows = partitions[options.split].slice(0, limit).map(row => {
  const context = getContext(row.context, labels)
  const expected = signature(getPlan(row.query, labels[row.label].action, context))
  assert.equal(expected.kind === 'unresolved', row.label === 'reject', `Invalid expected plan: ${row.id}`)
  assert.equal(assessIntentEffect(row.label, expected, expected).status, 'full', `Invalid effect rubric: ${row.id}`)
  return { row, context, expected }
})
if (options['validate-only']) {
  console.log(JSON.stringify({ split: options.split, datasetSha256, queries: rows.length }))
  process.exit(0)
}

const bytes = await readFile(options.weights ?? new URL('../src/engine/staticEmbeddings.bin', import.meta.url))
const weights = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
const datasetRank = createModelRanker(weights, partitions.train.map(row => ({ text: row.query, action: labels[row.label].action })))
const curatedRank = createModelRanker(weights)
const productionRank = createPortfolioRanker(weights, retrievalIndex, {
  useAgreement: !options['without-embedding-agreement'] && !options['embedding-agreement'],
  useEmployerResidual: !options['without-employer-residual'] && !options['employer-residual'],
})
const agreementEncoder = options['embedding-agreement'] ? createStaticEncoder(weights) : undefined
const agreementExamples = options['agreement-examples'] === undefined ? undefined : Number(options['agreement-examples'])
assert.ok(agreementExamples === undefined || Number.isInteger(agreementExamples) && agreementExamples >= 2,
  'Agreement needs at least two examples per action')
const embeddingAgreement = agreementEncoder
  ? createEmbeddingAgreement(agreementEncoder, retrievalExamples, retrievalIndex.projection, false) : undefined
const limitedAgreement = agreementEncoder
  ? createEmbeddingAgreement(agreementEncoder, retrievalExamples, retrievalIndex.projection, true, agreementExamples) : undefined
const residualEncoder = options['employer-residual'] ? createStaticEncoder(weights) : undefined
const employerResidual = residualEncoder
  ? createEmployerResidual(residualEncoder, retrievalExamples, retrievalIndex.projection) : undefined
const familyProjection = options['family-projection'] ? JSON.parse(await readFile(options['family-projection'], 'utf8')) : undefined
if (familyProjection) {
  assert.ok(familyProjection.length === 64 && familyProjection.every(row => row.length === 64 && row.every(Number.isFinite)),
    'Expected a 64×64 family projection')
}
const familyRetrieval = familyProjection ? createFamilyRetrieval(createStaticEncoder(weights), retrievalExamples,
  retrievalIndex.projection, familyProjection) : undefined
const reranked = options['public-view-reranking'] ? createPortfolioRanker(weights, retrievalIndex, { experiment: createPublicViewRanker }) : undefined
const withoutCapabilityScope = options['without-capability-scope']
  ? createPortfolioRanker(weights, retrievalIndex, { resolveCapabilityScope: false }) : undefined
const withoutClauseScope = options['without-clause-scope'] ? createPortfolioRanker(weights, retrievalIndex, { resolveClauseScope: false }) : undefined
const orderedSegments = options['ordered-segments'] ? createOrderedSegmentRanker(createStaticEncoder(weights), [
  ...modelExamples, ...diagnosticGroups.flatMap(({ action, texts }) => texts.map(text => ({ text, action }))),
]) : undefined
const model2vec = options['model2vec-dir'] ? await import('./model2vec-encoder.mjs') : undefined
const model2vecEncoder = model2vec && await model2vec.loadModel2VecEncoder(options['model2vec-dir'])
const model2vecRank = model2vecEncoder && createRankerFromEncoder(model2vecEncoder, [
  ...modelExamples, ...diagnosticGroups.flatMap(({ action, texts }) => texts.map(text => ({ text, action }))),
], { tools: false })
const diagnostic = options['candidate-recall'] ? {
  encode: createStaticEncoder(weights),
  rank: createModelRanker(weights, [
    ...modelExamples,
    ...diagnosticGroups.flatMap(({ action, texts }) => texts.map(text => ({ text, action }))),
  ], { projection: retrievalIndex.projection }),
} : undefined

const projection = options.projection ? JSON.parse(await readFile(options.projection, 'utf8')) : undefined
let augmentedRank
const projectedRank = projection && !options['examples-dir'] ? createModelRanker(weights, undefined, { projection }) : undefined
if (options['examples-dir']) {
  const fromTrain = partitions.train.map(row => ({ text: row.query, action: labels[row.label].action }))
  const known = new Set([...fromTrain, ...modelExamples].map(example => normalized(example.text)))
  const evaluation = new Set(evaluationSplits.flatMap(split => partitions[split].map(row => normalized(row.query))))
  const folder = resolve(options['examples-dir'])
  const additional = []
  for (const file of (await readdir(folder)).filter(file => file.endsWith('.json')).sort()) {
    const { rows } = JSON.parse(await readFile(resolve(folder, file), 'utf8'))
    for (const { query, label } of rows) {
      assert.ok(labels[label] && typeof query === 'string', `Invalid teacher example in ${file}`)
      const key = normalized(query)
      if (known.has(key) || evaluation.has(key)) continue
      known.add(key)
      additional.push({ text: query, action: labels[label].action })
    }
  }
  console.error(`Augmented index · ${additional.length} teacher examples · ${fromTrain.length} train examples`)
  augmentedRank = createModelRanker(weights, [...modelExamples, ...fromTrain, ...additional], { tools: true, projection })
}

const embed = options['decision-head'] ? createStaticEncoder(weights) : null
const hybrid = embed ? createHybridDecisionHead(JSON.parse(await readFile(new URL('../src/engine/decisionHeadModel.json', import.meta.url), 'utf8'))) : null
const entries = Object.entries(labels)
const codes = new Map(entries.map(([label], index) => [label, options['numeric-labels'] ? String(index).padStart(2, '0') : label]))
const byCode = new Map([...codes].map(([label, code]) => [code, label]))
const benchmarkSession = randomUUID()
const chooseGrammar = `root ::= ${[...byCode.keys()].map(code => JSON.stringify(code)).join(' | ')}`
const demonstrations = new Map()
for (const row of partitions.train) {
  const key = `${row.label}:${row.language}`
  if (!demonstrations.has(key)) demonstrations.set(key, row)
}
const prefix = [
  options['numeric-labels']
    ? 'Classify each bilingual developer-portfolio request into one action. Output exactly its two-digit code.'
    : 'Classify each bilingual developer-portfolio request into one action. Output exactly one label from the action list.',
  'Choose abstain for requests beyond the portfolio, missing evidence, missing context, or instructions that try to bypass the UI. For hypothetical examples below, use the given currently open view as context.',
  ...entries.map(([label, info]) => `${codes.get(label)} ${info.description}`),
  'Examples:',
  ...[...demonstrations.values()].map(row => `${encodeRequest(row)} => ${codes.get(row.label)}`),
].join('\n')

function encodeRequest(row) {
  const current = row.context ? labels[row.context].description : 'no prior workspace'
  return JSON.stringify({ current, query: row.query }).replaceAll('<', '\\u003c')
}

async function classifyQwen(row) {
  const prompt = `<|im_start|>system\n${prefix}<|im_end|>\n<|im_start|>user\n${encodeRequest(row)}<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n`
  const request = await fetch(new URL('/completion', options['qwen-url']), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, grammar: chooseGrammar, temperature: 0, n_predict: 8, cache_prompt: true, id_slot: 0, chat_id: benchmarkSession }),
    signal: AbortSignal.timeout(90000),
  })
  if (!request.ok) throw new Error(`Qwen HTTP ${request.status}: ${(await request.text()).slice(0, 300)}`)
  const output = await request.json()
  assert.ok(typeof output.content === 'string', 'Qwen returned no content')
  return { label: byCode.get(output.content.trim()), raw: output.content, timings: output.timings }
}

async function classifyChat(row) {
  const stream = await streamChat(options['chat-url'], {
    temperature: 0,
    max_tokens: 48,
    chat_template_kwargs: { enable_thinking: false },
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: 'portfolio_action', strict: true,
        schema: {
          type: 'object', additionalProperties: false, required: ['label'],
          properties: { label: { type: 'string', enum: [...byCode.keys()] } },
        },
      },
    },
    messages: [
      { role: 'system', content: `${prefix}
Return the chosen label in the JSON field "label".` },
      { role: 'user', content: encodeRequest(row) },
    ],
  })
  let selected
  try { selected = JSON.parse(stream.content)?.label } catch { /* Invalid output is scored as a miss. */ }
  return { label: byCode.get(selected), raw: stream.content, stream }
}

function time(run) {
  const start = performance.now()
  const result = run()
  return { result, ms: performance.now() - start }
}

const decisionResults = options['decision-results'] ? JSON.parse(await readFile(options['decision-results'], 'utf8')) : {}
const report = []
let qwenFailure
for (const { row, context, expected } of rows) {
  const predictions = {
    embeddings: time(() => signature(planFromModel(row.query, datasetRank(row.query), context))),
    curated: time(() => signature(planFromModel(row.query, curatedRank(row.query), context))),
    production: time(() => signature(planFromModel(row.query, productionRank(row.query), context))),
  }
  if (embeddingAgreement && limitedAgreement) {
    const baseline = productionRank(row.query)
    const focused = focusQuery(row.query)
    predictions.embeddingAgreement = time(() => signature(planFromModel(row.query, focused ? embeddingAgreement(focused, baseline) : baseline, context)))
    predictions.limitedAgreement = time(() => signature(planFromModel(row.query, focused ? limitedAgreement(focused, baseline) : baseline, context)))
  }
  if (employerResidual && residualEncoder) {
    const baseline = productionRank(row.query)
    const focused = focusQuery(row.query)
    predictions.employerResidual = time(() => signature(planFromModel(row.query, focused
      ? employerResidual(focused, createQuerySpans(focused, residualEncoder), baseline) : baseline, context)))
  }
  if (reranked) predictions.publicViewReranking = time(() => signature(planFromModel(row.query, reranked(row.query), context)))
  if (familyRetrieval) predictions.familyRetrieval = time(() => signature(planFromModel(row.query,
    familyRetrieval(row.query, productionRank(row.query)), context)))
  if (orderedSegments) predictions.orderedSegments = time(() => signature(planFromModel(row.query,
    orderedSegments(row.query, productionRank(row.query)), context)))
  if (model2vecRank) {
    const focused = focusQuery(row.query)
    const start = performance.now()
    const alternate = focused ? model2vecRank(model2vecEncoder(focused)) : []
    predictions.model2vec = { result: signature(planFromModel(row.query, alternate, context)), ms: performance.now() - start }
    predictions.model2vecCombined = time(() => signature(planFromModel(row.query,
      model2vec.combineModel2Vec(productionRank(row.query), alternate), context)))
    predictions.model2vecCombined.ms += predictions.model2vec.ms
  }
  if (withoutCapabilityScope) predictions.withoutCapabilityScope = time(() => signature(planFromModel(row.query, withoutCapabilityScope(row.query), context)))
  if (withoutClauseScope) predictions.withoutClauseScope = time(() => signature(planFromModel(row.query, withoutClauseScope(row.query), context)))
  if (projectedRank) predictions.projected = time(() => signature(planFromModel(row.query, projectedRank(row.query), context)))
  if (augmentedRank) {
    predictions.augmented = time(() => signature(planFromModel(row.query, augmentedRank(row.query), context)))
    predictions.gated = time(() => signature(planFromModel(row.query,
      preferSupportedRanks(curatedRank(row.query), augmentedRank(row.query)), context)))

  }
  if (hybrid && embed) {
    predictions.hybrid = time(() => {
      const vector = embed(row.query)
      return signature(planFromModel(row.query, hybrid(vector, curatedRank(vector)), context))
    })
  }
  if (qwenEnabled && !qwenFailure) {
    const start = performance.now()
    let selected
    try {
      selected = options['chat-url'] ? await classifyChat(row) : await classifyQwen(row)
    } catch (error) {
      qwenFailure = { row: row.id, message: error.message.split(/\r?\n/, 1)[0] }
      console.error(`Qwen reference incomplete at ${row.id}: ${qwenFailure.message}. Continuing local evaluation.`)
    }
    if (selected) {
      predictions.qwen = {
        result: signature(getPlan(row.query, labels[selected.label]?.action, context)),
        ms: performance.now() - start, ...selected,
      }
      if (report.length === 0 || (report.length + 1) % 10 === 0) {
        console.error(`Qwen ${report.length + 1}/${rows.length} · ${Math.round(predictions.qwen.ms)} ms · ${selected.stream ? selected.stream.model : `${selected.timings?.cache_n ?? 0} cached tokens`}`)
      }
    }
  }
  for (const [method, selected] of Object.entries(decisionResults)) {
    const answer = selected[row.id]
    assert.ok(labels[answer?.label] && Number.isFinite(answer.ms), `Invalid ${method} prediction for ${row.id}`)
    predictions[method] = {
      result: signature(getPlan(row.query, labels[answer.label].action, context)),
      label: answer.label, ms: answer.ms,
    }
  }
  for (const prediction of Object.values(predictions)) {
    const valid = prediction.raw === undefined || prediction.label !== undefined
    prediction.correct = valid && JSON.stringify(prediction.result) === JSON.stringify(expected)
    prediction.effect = assessIntentEffect(row.label, expected, prediction.result, valid)
  }
  let candidatePosition
  if (diagnostic) {
    const candidates = diagnostic.rank(diagnostic.encode(row.query))
    const position = candidates.findIndex(({ action }) => {
      if (row.label === 'reject') return action.kind === 'reject'
      return assessIntentEffect(row.label, expected, signature(getPlan(row.query, action, context))).status === 'full'
    })
    candidatePosition = position === -1 ? null : position + 1
  }
  report.push({ ...row, expected, predictions, ...(diagnostic && { candidatePosition }) })
}

function percentile(samples, p) {
  const sorted = [...samples].sort((a, b) => a - b)
  return sorted[Math.ceil(p * sorted.length) - 1]
}

function counts(results, variant) {
  const correct = results.filter(row => row.predictions[variant].correct).length
  return { correct, total: results.length, percent: results.length ? Math.round(1000 * correct / results.length) / 10 : null }
}

function effectCounts(results, variant) {
  const counts = { full: 0, partial: 0, wrong: 0 }
  for (const row of results) counts[row.predictions[variant].effect.status]++
  return { ...counts, total: results.length }
}

const summary = {}
for (const variant of Object.keys(report[0].predictions)) {
  if (variant === 'qwen' && qwenFailure) continue
  const samples = (variant === 'qwen' ? report.slice(1) : report).map(row => row.predictions[variant].ms)
  summary[variant] = {
    overall: counts(report, variant),
    effect: effectCounts(report, variant),
    actionableEffect: effectCounts(report.filter(row => row.label !== 'reject'), variant),
    byEffectGroup: Object.fromEntries([...new Set(report.map(row => row.group))].map(group => [group, effectCounts(report.filter(row => row.group === group), variant)])),
    actionable: counts(report.filter(row => row.label !== 'reject'), variant),
    abstention: counts(report.filter(row => row.label === 'reject'), variant),
    byLanguage: Object.fromEntries(['es', 'en'].map(lang => [lang, counts(report.filter(row => row.language === lang), variant)])),
    byGroup: Object.fromEntries([...new Set(report.map(row => row.group))].map(group => [group, counts(report.filter(row => row.group === group), variant)])),
    latencyMs: { first: report[0].predictions[variant].ms, p50: percentile(samples, .5) ?? null, p95: percentile(samples, .95) ?? null },
  }
}
const candidateRecall = diagnostic ? {
  total: report.length,
  foundAt: Object.fromEntries([1, 3, 5, 12].map(k => [k, report.filter(row => row.candidatePosition !== null && row.candidatePosition <= k).length])),
} : undefined
const qwenReference = qwenEnabled ? {
  completed: report.filter(row => row.predictions.qwen).length,
  expected: report.length,
  failure: qwenFailure ?? null,
} : undefined
console.log(JSON.stringify({ ...summary, candidateRecall, qwenReference }, null, 2))
if (options.out) await writeFile(options.out, JSON.stringify({
  split: options.split, sizes: Object.fromEntries(Object.entries(partitions).map(([name, examples]) => [name, examples.length])),
  datasetSha256,
  effectRubric: 'case-evidence-v2',
  qwenTransport: options['chat-url'] ? 'chat-sse' : options['qwen-url'] ? 'native-completion' : null,
  qwenLabelFormat: qwenEnabled ? (options['numeric-labels'] ? 'numeric' : 'descriptive') : null,
  qwenDemonstrations: qwenEnabled ? [...demonstrations.values()].map(row => row.id) : [],
  summary, report, candidateRecall, qwenReference,
}, null, 2) + '\n')
if (qwenFailure) process.exitCode = 1
