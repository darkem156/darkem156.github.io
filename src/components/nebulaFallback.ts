import { nebulaColor, nebulaPhase } from './nebulaColor'

type Wisp = { x: number; y: number; dx: number; dy: number; born: number; life: number; size: number; turn: number; texture: HTMLCanvasElement }

const textureCount = 18
const palette = Array.from({ length: textureCount }, (_, index) => {
  const { r, g, b } = nebulaColor(index / textureCount)
  return [r, g, b].map(channel => Math.round(channel * 470)).join(', ')
})

export function mountNebulaFallback(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d')
  if (!context) return
  canvas.hidden = false

  const textures = palette.map(color => {
    const sprite = document.createElement('canvas')
    sprite.width = sprite.height = 152
    const ink = sprite.getContext('2d')!
    for (const [x, y, radius] of [[74, 73, 64], [52, 85, 38], [95, 64, 35], [69, 45, 30]]) {
      const cloud = ink.createRadialGradient(x, y, 0, x, y, radius)
      cloud.addColorStop(0, `rgba(${color}, .38)`)
      cloud.addColorStop(.42, `rgba(${color}, .13)`)
      cloud.addColorStop(1, `rgba(${color}, 0)`)
      ink.fillStyle = cloud
      ink.fillRect(x - radius, y - radius, radius * 2, radius * 2)
    }
    return sprite
  })

  const abort = new AbortController()
  const options = { passive: true, signal: abort.signal }
  const wisps: Wisp[] = []
  let point: { x: number; y: number } | undefined
  let frame = 0

  function clear() {
    cancelAnimationFrame(frame)
    frame = 0
    wisps.length = 0
    point = undefined
    context!.clearRect(0, 0, canvas.width, canvas.height)
    canvas.dataset.motion = 'idle'
  }

  function resize() {
    clear()
    canvas.width = innerWidth
    canvas.height = innerHeight
  }

  function draw(now: number) {
    frame = 0
    context!.clearRect(0, 0, canvas.width, canvas.height)
    for (let i = wisps.length - 1; i >= 0; i--) {
      const wisp = wisps[i]
      const age = (now - wisp.born) / wisp.life
      if (age >= 1) {
        wisps.splice(i, 1)
        continue
      }
      const size = wisp.size * (.7 + age * .85)
      context!.save()
      context!.translate(wisp.x + wisp.dx * age + Math.sin(age * 2 + wisp.turn) * 6, wisp.y + wisp.dy * age - age * 34)
      context!.rotate(wisp.turn + age * .45)
      context!.scale(1.35, .81)
      context!.globalAlpha = (1 - age) ** 1.55 * .44
      context!.drawImage(wisp.texture, -size / 2, -size / 2, size, size)
      context!.restore()
    }
    canvas.dataset.motion = wisps.length ? 'running' : 'idle'
    if (wisps.length) frame = requestAnimationFrame(draw)
  }

  function emit(event: PointerEvent, pressed = false) {
    if (document.hidden || !event.isPrimary || event.pointerType === 'touch' && !pressed && !event.buttons) return
    const x = event.clientX
    const y = event.clientY
    const dx = point ? x - point.x : 0
    const dy = point ? y - point.y : 0
    const distance = Math.hypot(dx, dy)
    if (!pressed && point && distance < 7) return
    const count = point ? Math.min(5, Math.max(1, Math.floor(distance / 17))) : 1
    const now = performance.now()
    for (let i = 1; i <= count; i++) {
      const blend = i / count
      const wispX = x - dx * (1 - blend)
      const wispY = y - dy * (1 - blend)
      const colorIndex = Math.floor(nebulaPhase(wispX, wispY, now) * textures.length)
      wisps.push({
        x: wispX, y: wispY,
        dx: Math.max(-35, Math.min(35, dx * .4)), dy: Math.max(-20, Math.min(20, dy * .3)),
        born: now, life: 1200 + Math.random() * 820, size: 115 + Math.random() * 70,
        turn: Math.random() * 5, texture: textures[colorIndex],
      })
    }
    if (wisps.length > 56) wisps.splice(0, wisps.length - 56)
    point = { x, y }
    if (!frame) frame = requestAnimationFrame(draw)
  }

  resize()
  window.addEventListener('resize', resize, options)
  window.addEventListener('pointerdown', event => emit(event, true), options)
  window.addEventListener('pointermove', event => emit(event), options)
  window.addEventListener('pointercancel', () => { point = undefined }, options)
  document.addEventListener('visibilitychange', () => { if (document.hidden) clear() }, options)
  document.addEventListener('pointerleave', () => { point = undefined }, options)
  return () => {
    abort.abort()
    clear()
    canvas.hidden = true
  }
}
