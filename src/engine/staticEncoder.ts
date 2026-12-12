export function createStaticEncoder(bytes: ArrayBuffer) {
  const data = new DataView(bytes)
  const dimensions = data.getUint32(0, true)
  const rows = data.getUint32(4, true)
  const vocabularySize = data.getUint32(8, true)
  const scaleOffset = 12 + vocabularySize
  const weightsOffset = scaleOffset + rows * 4
  if (dimensions === 0 || weightsOffset + rows * dimensions !== bytes.byteLength) {
    throw new Error('Invalid embedding model')
  }
  const tokens = new TextDecoder().decode(new Uint8Array(bytes, 12, vocabularySize)).split('\n')
  const vocabulary = new Map(tokens.map((token, index) => [token, index]))
  const scales = Float32Array.from({ length: rows }, (_, row) => data.getFloat32(scaleOffset + row * 4, true))
  const weights = new Int8Array(bytes, weightsOffset)

  function wordpieces(word: string) {
    const ids: number[] = []
    for (let start = 0; start < word.length;) {
      let end = word.length
      while (end > start && !vocabulary.has((start ? '##' : '') + word.slice(start, end))) end--
      if (end === start) return []
      ids.push(vocabulary.get((start ? '##' : '') + word.slice(start, end))!)
      start = end
    }
    return ids
  }

  return (text: string) => {
    const vector = new Float32Array(dimensions)
    const words = text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').match(/[\p{L}\p{N}]+|[^\p{L}\p{N}\s]/gu) ?? []
    for (const word of words) {
      if (word.length > 50) continue
      for (const row of wordpieces(word)) {
        const scale = scales[row]
        for (let index = 0; index < dimensions; index++) {
          vector[index] += weights[row * dimensions + index] * scale
        }
      }
    }
    const norm = Math.hypot(...vector)
    return norm > 0 ? vector.map(value => value / norm) : vector
  }
}

export function cosine(left: Float32Array, right: Float32Array) {
  let sum = 0
  for (let index = 0; index < left.length; index++) sum += left[index] * right[index]
  return sum
}
