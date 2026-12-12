import assert from 'node:assert/strict'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { modelExamples } from '../src/engine/modelCorpus.ts'

const { values } = parseArgs({ options: {
  recovery: { type: 'boolean', default: false },
  'examples-dir': { type: 'string' }, 'base-index': { type: 'string' }, projection: { type: 'string' }, out: { type: 'string' },
} })
assert.ok(values['examples-dir'] && values.projection && values.out, 'Use --examples-dir, --projection and --out')
assert.ok(!values.recovery || values['base-index'], 'A recovery collection needs --base-index')
const read = name => readFile(new URL(`../benchmark/${name}`, import.meta.url), 'utf8')
const parseLines = input => input.trim().split('\n').map(line => JSON.parse(line))
const normalize = text => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const labels = JSON.parse(await read('labels.json'))
const train = parseLines(await read('train.jsonl'))
const evaluationFiles = (await readdir(new URL('../benchmark/', import.meta.url)))
  .filter(name => name.endsWith('.jsonl') && name !== 'train.jsonl')
const held = new Set((await Promise.all(evaluationFiles.map(read))).flatMap(parseLines)
  .flatMap(row => row.turns ?? [row])
  .flatMap(({ query }) => typeof query === 'string' ? [normalize(query)] : []))
const seen = new Set(modelExamples.map(example => normalize(example.text)))
const groups = new Map()

function add({ query, label }) {
  assert.ok(typeof query === 'string' && labels[label], 'Invalid retrieval training example')
  const key = normalize(query)
  if (seen.has(key) || held.has(key) || query.length > 150) return
  seen.add(key)
  if (!groups.has(label)) groups.set(label, { action: labels[label].action, texts: [] })
  groups.get(label).texts.push(query)
}
train.forEach(add)
const folder = resolve(values['examples-dir'])
const source = new Set()
for (const file of (await readdir(folder)).filter(file => file.endsWith('.json')).sort()) {
  const batch = JSON.parse(await readFile(resolve(folder, file), 'utf8'))
  source.add([batch.model, batch.fingerprint].filter(Boolean).join('@'))
  batch.rows.forEach(add)
}
const projection = JSON.parse(await readFile(values.projection, 'utf8'))
assert.ok(Array.isArray(projection) && projection.length === 64
  && projection.every(row => Array.isArray(row) && row.length === 64 && row.every(Number.isFinite)), 'Expected a 64×64 retrieval projection')
const candidate = {
  source: [...source],
  groups: [...groups.values()],
  projection: projection.map(row => row.map(value => Number(value.toFixed(7)))),
}
let index = candidate
if (values['base-index']) {
  const base = JSON.parse(await readFile(values['base-index'], 'utf8'))
  assert.deepEqual(base.projection, candidate.projection, 'The augmented index must use the same projection as its base')
  const target = values.recovery ? 'recovery' : 'augmentation'
  const existing = base[target]
  const indexed = [...base.groups, ...(base.augmentation?.groups ?? []), ...(base.recovery?.groups ?? []), ...(base.sectionDetails?.groups ?? [])]
  const known = new Set(indexed.flatMap(group => group.texts.map(normalize)))
  const additions = candidate.groups.flatMap(({ action, texts }) => {
    const extra = texts.filter(text => !known.has(normalize(text)))
    return extra.length ? [{ action, texts: extra }] : []
  })
  index = {
    ...base,
    [target]: {
      source: [...new Set([...(existing?.source ?? []), ...candidate.source])],
      groups: [...(existing?.groups ?? []), ...additions],
    },
  }
}
await writeFile(values.out, JSON.stringify(index) + '\n')
