const cyan = { r: .025, g: .48, b: .49 }
const violet = { r: .22, g: .10, b: .43 }
const magenta = { r: .52, g: .055, b: .33 }
const stops = [cyan, cyan, violet, magenta, magenta, violet]

export function nebulaPhase(x: number, y: number, now: number) {
  const phase = x / 460 + y / 640 + now / 7000
  return phase - Math.floor(phase)
}

export function nebulaColor(phase: number) {
  const position = phase * stops.length
  const index = Math.floor(position)
  const blend = position - index
  const from = stops[index]
  const to = stops[(index + 1) % stops.length]
  return {
    r: from.r + (to.r - from.r) * blend,
    g: from.g + (to.g - from.g) * blend,
    b: from.b + (to.b - from.b) * blend,
  }
}
