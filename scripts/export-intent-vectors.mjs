import { readFile, writeFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { modelExamples } from '../src/engine/modelCorpus.ts'
import { createStaticEncoder } from '../src/engine/staticEncoder.ts'

const { values: options, positionals: [output, suppliedIndex] } = parseArgs({
  allowPositionals: true,
  options: { family: { type: 'boolean', default: false } },
})
if (!output) throw new Error('Pass the path for the training vectors')
const data = await readFile(new URL('../src/engine/staticEmbeddings.bin', import.meta.url))
const embed = createStaticEncoder(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength))
const index = JSON.parse(await readFile(suppliedIndex ?? new URL('../src/engine/retrievalIndex.json', import.meta.url), 'utf8'))
const groups = [...index.groups, ...(index.augmentation?.groups ?? [])]
const examples = [...modelExamples, ...groups.flatMap(({ action, texts }) => texts.map(text => ({ text, action })))]
const seen = new Set()
const vectors = []
for (const { text, action } of examples) {
  const key = text.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  if (seen.has(key)) continue
  seen.add(key)
  const values = Array.from(embed(text))
  const label = options.family ? (action.kind === 'strongest' ? 'profile' : action.kind)
    : JSON.stringify(action, Object.keys(action).sort())
  if (values.some(Boolean)) vectors.push({ text, label, values })
}
await writeFile(output, JSON.stringify(vectors) + '\n')
