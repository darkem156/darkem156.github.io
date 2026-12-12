import { useEffect, useRef } from 'react'
import { backgroundPixelRatio } from './backgroundResolution'

const lanes = 28
const frameInterval = 1000 / 24

function contour(x: number, lane: number, time: number, height: number) {
  return height * (.15 + lane * .028 +
    .19 * Math.sin(x * 4.8 + lane * .071 + time * .24) +
    .067 * Math.sin(x * 10.4 - lane * .125 - time * .4))
}

export default function WorkspaceAtmosphere({ paused }: { paused: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const setPaused = useRef<(paused: boolean) => void>(() => {})

  useEffect(() => {
    const canvas = ref.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let visible = false
    let stopped = false
    let frame = 0
    let last = 0
    let time = 0
    let width = 0
    let height = 0
    let ink: CanvasGradient

    function draw() {
      if (!context || !width || !height) return
      context.clearRect(0, 0, width, height)
      context.strokeStyle = ink
      for (let lane = 0; lane < lanes; lane++) {
        context.globalAlpha = lane % 5 === 0 ? 1 : .54
        context.lineWidth = lane % 5 === 0 ? 1.15 : .65
        context.beginPath()
        for (let step = 0; step <= 72; step++) {
          const x = step / 72
          const y = contour(x, lane, time, height)
          if (step === 0) context.moveTo(0, y)
          else context.lineTo(x * width, y)
        }
        context.stroke()
      }
      for (let index = 0; index < 8; index++) {
        const x = (time * (.04 + (index % 3) * .007) + index * .173) % 1
        const opacity = .6 * Math.min(1, Math.abs(x - .5) * 4)
        context.globalAlpha = opacity
        context.strokeStyle = index % 2 ? '#c9afff' : '#83e7dd'
        context.lineWidth = 1.3
        context.beginPath()
        for (let step = 0; step <= 7; step++) {
          const point = x - step * .002
          const y = contour(point, (index * 7 + 3) % lanes, time, height)
          if (step === 0) context.moveTo(point * width, y)
          else context.lineTo(point * width, y)
        }
        context.stroke()
      }
      context.globalAlpha = 1
    }

    function tick(now: number) {
      if (now - last >= frameInterval) {
        time += Math.min(85, now - last) / 1000
        last = now
        draw()
      }
      frame = requestAnimationFrame(tick)
    }

    function sync() {
      cancelAnimationFrame(frame)
      if (canvas) canvas.dataset.motion = 'paused'
      if (!visible || stopped || reduced.matches || document.hidden) return
      last = performance.now()
      if (canvas) canvas.dataset.motion = 'running'
      frame = requestAnimationFrame(tick)
    }

    const sizing = new ResizeObserver(([entry]) => {
      if (!context || !canvas) return
      width = entry.contentRect.width
      height = entry.contentRect.height
      const ratio = backgroundPixelRatio(width, height)
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      ink = context.createLinearGradient(0, 0, Math.max(1, width), 0)
      ink.addColorStop(0, '#ac83eb78')
      ink.addColorStop(.22, '#a783dd40')
      ink.addColorStop(.52, '#ab9ad31b')
      ink.addColorStop(.79, '#7298ce41')
      ink.addColorStop(1, '#85bce075')
      draw()
    })
    const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync() })
    sizing.observe(canvas)
    visibility.observe(canvas)
    document.addEventListener('visibilitychange', sync)
    reduced.addEventListener('change', sync)
    setPaused.current = value => { stopped = value; sync() }
    return () => {
      sizing.disconnect()
      visibility.disconnect()
      document.removeEventListener('visibilitychange', sync)
      reduced.removeEventListener('change', sync)
      cancelAnimationFrame(frame)
    }
  }, [])

  useEffect(() => { setPaused.current(paused) }, [paused])

  return <div className="workspace-atmosphere" aria-hidden="true"><canvas ref={ref} /></div>
}
