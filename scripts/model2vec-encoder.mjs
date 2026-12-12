import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { PreTrainedTokenizer } from '@huggingface/transformers'

export async function loadModel2VecEncoder(folder) {
  const [buffer, tokenizerJson] = await Promise.all([
    readFile(join(folder, 'model.safetensors')),
    readFile(join(folder, 'tokenizer.json'), 'utf8').then(JSON.parse),
  ])
  const headerBytes = Number(buffer.readBigUInt64LE(0))
  const header = JSON.parse(buffer.subarray(8, 8 + headerBytes).toString('utf8'))
  const matrix = header.embeddings
  assert.equal(matrix?.dtype, 'F32', 'Expected an F32 Model2Vec embeddings tensor')
  const [rows, dimensions] = matrix.shape
  const [start, end] = matrix.data_offsets
  assert.equal(end - start, rows * dimensions * Float32Array.BYTES_PER_ELEMENT)
  assert.ok(8 + headerBytes + end <= buffer.length, 'Truncated Model2Vec tensor')
  const bytes = buffer.byteOffset + 8 + headerBytes + start
  const weights = new Float32Array(buffer.buffer, bytes, rows * dimensions)
  const tokenizer = new PreTrainedTokenizer(tokenizerJson, {})
  const unknown = tokenizerJson.model.unk_id ?? tokenizer.unk_token_id
  return text => {
    const vector = new Float32Array(dimensions)
    for (const token of tokenizer.encode(text, { add_special_tokens: false })) {
      if (token === unknown || token < 0 || token >= rows) continue
      for (let dimension = 0; dimension < dimensions; dimension++) {
        vector[dimension] += weights[token * dimensions + dimension]
      }
    }
    const length = Math.hypot(...vector)
    return length ? vector.map(value => value / length) : vector
  }
}

const keyFor = action => JSON.stringify(action, Object.keys(action).sort())

export function combineModel2Vec(primary, alternative) {
  const [current] = primary
  const [first, second] = alternative
  if (current?.composed || current?.groundedPair || current?.action.kind === 'reject' || (current?.score ?? 0) >= .66) return primary
  if (!first || first.score < .57 || first.score - (second?.score ?? 0) < .018 || first.action.kind === 'reject') return primary
  if (current?.score >= .46 && !primary.slice(0, 8).some(rank => keyFor(rank.action) === keyFor(first.action))) return primary
  return alternative
}
