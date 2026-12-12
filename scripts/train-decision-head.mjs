import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { createStaticEncoder } from '../src/engine/staticEncoder.ts'
import { createModelRanker } from '../src/engine/modelRanker.ts'
import { createDecisionHead, decisionActionKey } from '../src/engine/decisionHead.ts'
import { modelExamples } from '../src/engine/modelCorpus.ts'
import { getContext, getPlan, signature } from './intent-evaluation.mjs'

const { values } = parseArgs({ options: { 'predictions-dir': {type:'string'} } })
const data = name => new URL(`../benchmark/${name}`, import.meta.url)
const labels = JSON.parse(await readFile(data('labels.json'), 'utf8'))
const readRows = async name => (await readFile(data(`${name}.jsonl`), 'utf8')).trim().split('\n').map(JSON.parse)
const [train, dev] = await Promise.all(['train','dev'].map(readRows))
const bytes = await readFile(new URL('../src/engine/staticEmbeddings.bin', import.meta.url))
const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
const embed = createStaticEncoder(buffer)
const rank = createModelRanker(buffer)
const classes = Object.entries(labels).map(([label, { action }]) => ({ label, action }))
const indices = new Map(classes.map(({ action }, index) => [decisionActionKey(action), index]))
const dimension = embed('').length + 1
const feature = embedding => [...embedding, 1]
const training = train.map(row => ({ text: row.query, index: indices.get(decisionActionKey(labels[row.label].action)) }))
const corpus = modelExamples
  .map(({ text, action }) => ({ text, index: indices.get(decisionActionKey(action)) }))
  .filter(({ index }) => index !== undefined)

function fit(examples, ridge, classBalance) {
  const counts = classes.map(() => 0)
  for (const { index } of examples) counts[index]++
  const width = dimension + classes.length
  const system = Array.from({ length: dimension }, () => new Float64Array(width))
  for (const { text, index } of examples) {
    const x = feature(embed(text))
    const weight = counts[index] ** -classBalance
    for (let i = 0; i < dimension; i++) {
      for (let j = 0; j < dimension; j++) system[i][j] += weight * x[i] * x[j]
      system[i][dimension + index] += weight * x[i]
    }
  }
  for (let i = 0; i < dimension; i++) system[i][i] += ridge

  // Regularized normal equations are positive definite so each pivot is nonzero.
  for (let i = 0; i < dimension; i++) {
    const pivot = system[i][i]
    assert.ok(pivot > 0)
    for (let j = i; j < width; j++) system[i][j] /= pivot
    for (let row = 0; row < dimension; row++) {
      if (row === i) continue
      const multiplier = system[row][i]
      for (let col = i; col < width; col++) system[row][col] -= multiplier * system[i][col]
    }
  }
  return classes.map((category, i) => ({
    ...category, weights: system.map(row => Number(row[dimension + i].toFixed(6))),
  }))
}

function fixtures(rows) {
  return rows.map(row => {
    const context = getContext(row.context, labels)
    return {
      ...row, context, vector: embed(row.query), ranks: rank(row.query),
      expected: JSON.stringify(signature(getPlan(row.query, labels[row.label].action, context))),
    }
  })
}

const validation = fixtures(dev)
let best
for (const [source, examples] of [['train', training], ['train+corpus', [...training, ...corpus]]]) {
  for (const balance of [0, .5]) {
    for (const ridge of [.02, .15, .6, 2]) {
      const fitted = fit(examples, ridge, balance)
      for (const nearestWeight of [0, .25, .5, .75, 1]) {
        for (const minMargin of [0, .15, .35]) {
          const model = { classes: fitted, nearestWeight, minMargin }
          const classify = createDecisionHead(model)
          let correct = 0
          let abstained = 0
          for (const row of validation) {
            const selected = classify(row.vector, row.ranks)
            if (JSON.stringify(signature(getPlan(row.query, selected.action, row.context))) === row.expected) {
              correct++
              if (row.label === 'reject') abstained++
            }
          }
          if (!best || correct > best.correct || (correct === best.correct && abstained > best.abstained)) {
            best = { ...model, config: { source, balance, ridge }, correct, abstained }
          }
        }
      }
    }
  }
}
assert.ok(best)
const { config, correct, abstained, ...model } = best
await writeFile(new URL('../src/engine/decisionHeadModel.json', import.meta.url), JSON.stringify(model) + '\n')
console.log({ config, nearestWeight: model.nearestWeight, minMargin: model.minMargin, correct, abstained, total: dev.length })

if (values['predictions-dir']) {
  await mkdir(values['predictions-dir'], { recursive: true })
  const classify = createDecisionHead(model)
  for (const split of ['dev','test']) {
    const predictions = Object.fromEntries((await readRows(split)).map(row => {
      const started = performance.now()
      const selected = classify(embed(row.query), rank(row.query))
      return [row.id, { label: selected.label, ms: performance.now() - started }]
    }))
    await writeFile(`${values['predictions-dir']}/${split}.json`, JSON.stringify({ decisionHead: predictions }))
  }
}
