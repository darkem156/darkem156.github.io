import { useEffect, useRef } from 'react'
import { backgroundPixelRatio } from './backgroundResolution'

interface Star {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  opacity: number
  phase: number
}

export default function InteractiveStarfield({ paused }: { paused: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const setPlaying = useRef<((playing: boolean) => void) | null>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const abort = new AbortController()
    const options = { passive: true, signal: abort.signal }
    let width = 0
    let height = 0
    let stars: Star[] = []
    let frame = 0
    let playing = true
    let previousTime = 0
    let previousPointer: { x: number; y: number } | null = null

    function render(now: number) {
      frame = 0
      if (!ctx || document.hidden) return
      const still = motion.matches || !playing
      if (!still && now - previousTime < 1000 / 30) {
        frame = requestAnimationFrame(render)
        return
      }
      const dt = still ? 0 : Math.min((now - previousTime) / 16.67, 2)
      previousTime = now
      ctx.clearRect(0, 0, width, height)
      for (const star of stars) {
        star.x = (star.x + star.vx * dt + width) % width
        star.y = (star.y + star.vy * dt + height) % height
        star.vx = star.vx * .983 + (Math.random() - .5) * .035 * dt
        star.vy = star.vy * .983 + (Math.random() - .5) * .035 * dt
        ctx.fillStyle = star.size > 1 ? '#c9b8ff' : '#9b8bec'
        ctx.globalAlpha = star.opacity * (.76 + .24 * Math.sin(star.phase + (still ? 0 : now / 640)))
        ctx.beginPath()
        ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
      if (!still) frame = requestAnimationFrame(render)
    }

    function resume() {
      cancelAnimationFrame(frame)
      previousTime = performance.now()
      frame = requestAnimationFrame(render)
    }

    function resize() {
      if (!canvas || !ctx) return
      width = Math.max(1, canvas.clientWidth)
      height = Math.max(1, canvas.clientHeight)
      const ratio = backgroundPixelRatio(width, height)
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      const count = Math.min(330, Math.ceil(width * height / 4650))
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * width, y: Math.random() * height,
        vx: 0, vy: 0, size: .35 + Math.random() * 1.35,
        opacity: .24 + Math.random() * .52, phase: Math.random() * 6.28,
      }))
      previousPointer = null
      resume()
    }

    function scatter(event: PointerEvent) {
      if (!playing || motion.matches || event.pointerType === 'touch') return
      const point = { x: event.clientX, y: event.clientY }
      const start = previousPointer ?? point
      previousPointer = point
      const dx = point.x - start.x
      const dy = point.y - start.y
      const lengthSquared = dx * dx + dy * dy || 1
      for (const star of stars) {
        const fraction = Math.max(0, Math.min(1, ((star.x - start.x) * dx + (star.y - start.y) * dy) / lengthSquared))
        const distance = Math.hypot(star.x - start.x - fraction * dx, star.y - start.y - fraction * dy)
        if (distance >= 120) continue
        const force = (1 - distance / 120) * 3.8
        star.vx += (Math.random() - .5) * force
        star.vy += (Math.random() - .5) * force
      }
    }

    window.addEventListener('resize', resize, options)
    window.addEventListener('pointermove', scatter, options)
    document.addEventListener('visibilitychange', resume, options)
    motion.addEventListener('change', resume, options)
    setPlaying.current = value => {
      playing = value
      cancelAnimationFrame(frame)
      if (playing) resume()
    }
    resize()
    return () => { setPlaying.current = null; abort.abort(); cancelAnimationFrame(frame) }
  }, [])

  useEffect(() => { setPlaying.current?.(!paused) }, [paused])

  return <canvas ref={ref} className="starfield" aria-hidden="true" />
}
