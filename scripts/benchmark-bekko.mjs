import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { createModelRanker } from '../src/engine/modelRanker.ts'

const { values: options } = parseArgs({ options: {
  'runtime-dir': { type: 'string' }, 'model-dir': { type: 'string' }, out: { type: 'string' },
} })
assert.ok(options['runtime-dir'] && options['model-dir'] && options.out, 'Provide --runtime-dir, --model-dir and --out.')
const runtime = file => pathToFileURL(resolve(options['runtime-dir'], 'src', file))
const { loadModel } = await import(runtime('node.js'))
const { renderDecision } = await import(runtime('decision.js'))

const labels = JSON.parse(readFileSync('benchmark/labels.json','utf8'))
const rows = readFileSync('benchmark/test.jsonl','utf8').trim().split('\n').map(JSON.parse)
const actionToLabel = new Map(Object.entries(labels).map(([label,item])=>[JSON.stringify(item.action),label]))
const all = Object.entries(labels).map(([id,item])=>({id,description:item.description}))
const bytes = readFileSync('src/engine/staticEmbeddings.bin')
const rank = createModelRanker(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
const model = await loadModel(resolve(options['model-dir']))
const output = { bekko: {}, bekkoShortlist: {} }
try {
  for (const [i,row] of rows.entries()) {
    const state = { request:row.query, current_view:row.context ? labels[row.context].description : 'No workspace is open.' }
    const instruction = 'Choose the portfolio action that best fulfils the visitor request. Reject out-of-scope questions, missing context or non-public facts. The request can be in English or Spanish.'
    const shortlistStart = performance.now()
    const candidates = new Set(ranksToLabels(rank(row.query)).slice(0,8))
    candidates.add('reject')
    const shortlistMs = performance.now() - shortlistStart
    for (const [variant, options] of [['bekko',all],['bekkoShortlist',all.filter(x=>candidates.has(x.id))]]) {
      const start = performance.now()
      const outcome = await model.predict(renderDecision({task:'choice',instruction,state,criteria:options}))
      output[variant][row.id] = { label:outcome.selected_id, ms:performance.now()-start+(variant==='bekkoShortlist'?shortlistMs:0) }
    }
    if ((i+1)%20 === 0) console.error(i+1, '/', rows.length)
  }
  writeFileSync(options.out,JSON.stringify(output,null,2)+'\n')
} finally { await model.release() }

function ranksToLabels(ranks) {
  return [...new Set(ranks.map(({action}) => action.kind==='strongest' ? 'strength'
    : action.kind==='reject' ? 'reject'
    : actionToLabel.get(JSON.stringify(action))).filter(Boolean))]
}
