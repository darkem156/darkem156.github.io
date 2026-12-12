// Ambient canvases use CSS coordinates. Limit backing pixels on wide or high-DPI screens.
export function backgroundPixelRatio(width: number, height: number) {
  const area = Math.max(1, width * height)
  return Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(3_000_000 / area))
}
