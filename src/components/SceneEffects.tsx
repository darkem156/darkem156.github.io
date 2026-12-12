import { useEffect, useRef } from 'react'

export default function SceneEffects() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const node = ref.current
    if (!node) return

    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const cursor = node.querySelector<HTMLElement>('.scene-cursor')
    const progress = node.querySelector<HTMLElement>('.scene-progress')
    const dock = document.querySelector('.command-dock')
    const heroTerminal = document.querySelector('.hero-terminal form')
    const consoleBar = document.querySelector('.workspace-bar')
    const abort = new AbortController()
    const options = { passive: true, signal: abort.signal }
    let frame = 0
    let moving = false
    let x = 0
    let y = 0
    let lastX = 0
    let lastY = 0
    const readingLines = new Set<HTMLElement>()

    function update() {
      const max = document.documentElement.scrollHeight - window.innerHeight
      progress?.style.setProperty('--progress', String(max > 0 ? window.scrollY / max : 0))
      if (dock && heroTerminal) {
        const { top, bottom } = heroTerminal.getBoundingClientRect()
        dock.toggleAttribute('data-hero-terminal-visible', bottom > 72 && top < innerHeight)
      }
      if (dock && consoleBar) {
        const bar = consoleBar.getBoundingClientRect()
        dock.toggleAttribute('data-console-visible', bar.height > 0 && bar.top >= 0 && bar.bottom <= innerHeight)
      }
      if (cursor && moving) {
        lastX += (x - lastX) * .25
        lastY += (y - lastY) * .25
        cursor.style.transform = `translate3d(${lastX}px,${lastY}px,0)`
      }
      for (const line of readingLines) {
        if (!line.isConnected) { readingLines.delete(line); continue }
        const bounds = line.getBoundingClientRect()
        const progress = Math.max(0, Math.min(1, (innerHeight * .48 - bounds.top) / Math.max(1, bounds.height)))
        line.style.setProperty('--reading', reduced.matches ? '1' : String(progress))
      }
      frame = moving && Math.abs(x - lastX) + Math.abs(y - lastY) > .6 ? requestAnimationFrame(update) : 0
    }

    function queue() {
      if (!frame) frame = requestAnimationFrame(update)
    }

    window.addEventListener('scroll', queue, options)
    window.addEventListener('resize', queue, options)
    window.addEventListener('pointermove', event => {
      if (!cursor || reduced.matches || event.pointerType === 'touch') return
      if (!moving) { lastX = event.clientX; lastY = event.clientY }
      x = event.clientX
      y = event.clientY
      moving = true
      cursor.dataset.visible = 'true'
      queue()
    }, options)
    window.addEventListener('keydown', event => {
      if (event.key === 'Alt' && cursor) cursor.dataset.commandReady = 'true'
    }, options)
    window.addEventListener('keyup', event => {
      if (event.key === 'Alt' && cursor) delete cursor.dataset.commandReady
    }, options)
    window.addEventListener('blur', () => {
      if (cursor) delete cursor.dataset.commandReady
    }, options)
    document.addEventListener('pointerleave', () => {
      moving = false
      if (cursor) cursor.dataset.visible = 'false'
    }, options)

    const observer = new ResizeObserver(queue)
    observer.observe(document.body)
    if (consoleBar) observer.observe(consoleBar)
    const watched = new WeakSet<Element>()
    const reveals = new IntersectionObserver(entries => {
      for (const { isIntersecting, target } of entries) {
        if (!target.isConnected) {
          reveals.unobserve(target)
          continue
        }
        const element = target as HTMLElement
        element.dataset.near = String(isIntersecting)
        if (isIntersecting) element.dataset.arrived = 'true'
        if (!element.hasAttribute('data-reading-line')) continue
        if (isIntersecting) readingLines.add(element)
        else readingLines.delete(element)
      }
      queue()
    }, { threshold: .08 })
    function watch() {
      document.querySelectorAll('[data-arrival], [data-reading-line], [data-ambient-region]').forEach(element => {
        if (watched.has(element)) return
        watched.add(element)
        reveals.observe(element)
      })
    }
    const modules = document.querySelector('.intent-workspace')
    const changes = new MutationObserver(watch)
    if (modules) changes.observe(modules, { childList: true, subtree: true })
    reduced.addEventListener('change', queue, options)
    watch()
    queue()

    return () => { abort.abort(); observer.disconnect(); reveals.disconnect(); changes.disconnect(); cancelAnimationFrame(frame) }
  }, [])

  return <div ref={ref} aria-hidden="true"><div className="scene-cursor"><span>Alt</span></div><div className="scene-progress" /></div>
}
