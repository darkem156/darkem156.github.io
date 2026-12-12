import { useEffect, useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { arrangeModules } from '../engine/intentPlanner'
import type { PageSection } from '../engine/intentPlanner'
import { usePortfolio } from '../state/usePortfolioState'
import WorkspaceConsole from './WorkspaceConsole'
import WorkspaceAtmosphere from './WorkspaceAtmosphere'

function documentTop(element: HTMLElement) {
  let top = element.offsetTop
  let parent = element.offsetParent as HTMLElement | null
  while (parent) {
    top += parent.offsetTop + parent.clientTop
    parent = parent.offsetParent as HTMLElement | null
  }
  return top
}

export default function IntentWorkspace({ modules, ambientPaused }: { modules: Record<PageSection, ReactNode>; ambientPaused: boolean }) {
  const { workspace, navigation, commitNavigation } = usePortfolio()
  const ref = useRef<HTMLDivElement>(null)
  const lastView = useRef<typeof workspace>(null)
  const adapted = Boolean(workspace)

  useLayoutEffect(() => {
    const scene = ref.current?.closest<HTMLElement>('.portfolio-scene')
    const header = scene?.querySelector<HTMLElement>('.site-masthead')
    const consoleBar = ref.current?.querySelector<HTMLElement>('.workspace-bar')
    if (!scene || !header || !consoleBar) return

    const measure = () => {
      scene.style.setProperty('--masthead-height', `${header.offsetHeight}px`)
      scene.style.setProperty('--console-height', `${consoleBar.offsetHeight}px`)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(header)
    observer.observe(consoleBar)
    return () => observer.disconnect()
  }, [adapted])

  useLayoutEffect(() => {
    if (workspace?.layout !== 'split' || !navigation?.view || workspace === navigation.view
      || workspace.query !== navigation.view.query || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const panels = ref.current?.querySelectorAll<HTMLElement>('.workspace-module[data-route-index]')
    if (!panels || panels.length !== 2) return
    const [first, second] = [...panels].map(panel => panel.getBoundingClientRect())
    const x = Math.sign(second.left - first.left) * 55
    const y = x === 0 ? 18 : 0
    const animations = [...panels].map((panel, index) => {
      const direction = index === 0 ? 1 : -1
      return panel.animate([
        { opacity: .64, translate: `${direction * x}px ${direction * y}px` },
        { opacity: 1, translate: '0 0' },
      ], { duration: 420, easing: 'cubic-bezier(.16, 1, .3, 1)' })
    })
    return () => animations.forEach(animation => animation.cancel())
  }, [workspace, navigation])

  useEffect(() => {
    if (!navigation) return
    let arrival: IntersectionObserver | undefined
    const animations: Animation[] = []
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(navigation.destination)
      if (!target) return
      const view = navigation.view ?? null
      const changesView = Boolean(view && view !== lastView.current)
      lastView.current = view
      const focusTarget = target.querySelector<HTMLElement>('h1, h2, h3, h4') ?? target
      // Keep keyboard navigation on the route picker. Submitting text hands focus to the result,
      // which also dismisses the software keyboard before moving the page.
      if (!document.activeElement?.matches('#workspace-section')) {
        focusTarget.setAttribute('tabindex', '-1')
        focusTarget.dataset.intentFocus = 'true'
        focusTarget.focus({ preventScroll: true })
      }
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
      commitNavigation(navigation)
      const inset = navigation.module === 'hero' ? 0 : parseFloat(getComputedStyle(target).scrollMarginTop)
      const maxScroll = document.documentElement.scrollHeight - document.documentElement.clientHeight
      const top = Math.max(0, Math.min(maxScroll, documentTop(target) - inset))
      window.scrollTo({ top, behavior: reduced ? 'instant' : 'smooth' })
      if (reduced || navigation.module === 'hero') return
      if (!changesView) {
        animations.push(focusTarget.animate([{ opacity: .7, translate: '0 8px' }, { opacity: 1, translate: '0 0' }], { duration: 360 }))
        return
      }

      // Animate once the rearranged content actually enters the viewport.
      const parallel = view?.layout === 'split' && matchMedia('(min-width: 1050px)').matches
      const entering = parallel
        ? [...(ref.current?.querySelectorAll<HTMLElement>('.workspace-module[data-route-index]') ?? [])]
        : [target]
      arrival = new IntersectionObserver(entries => {
        for (const { isIntersecting, target: panel } of entries) {
          if (!isIntersecting) continue
          arrival?.unobserve(panel)
          const slide = parallel ? (panel === entering[0] ? '-42px' : '42px') : '0px'
          animations.push(panel.animate([
            { opacity: .5, translate: `${slide} ${parallel ? 10 : 40}px` },
            { opacity: 1, translate: '0 0' },
          ], { duration: 600, easing: 'cubic-bezier(.16, 1, .3, 1)' }))
        }
      }, { rootMargin: `-${Math.min(Math.max(0, inset - 8), innerHeight * .56)}px 0px -15% 0px` })
      entering.forEach(panel => arrival?.observe(panel))
    })
    return () => {
      cancelAnimationFrame(frame)
      arrival?.disconnect()
      animations.forEach(animation => animation.cancel())
    }
  }, [navigation, commitNavigation])

  return <div ref={ref} className="intent-workspace" data-adapted={adapted} data-layout={workspace?.layout}>
    <WorkspaceAtmosphere paused={ambientPaused} />
    <WorkspaceConsole />
    {arrangeModules(workspace?.route).map(module => {
      const index = workspace?.route.indexOf(module) ?? -1
      return <div key={module} data-portfolio-module={module} data-route-index={index >= 0 ? index : undefined} className="workspace-module" data-ambient-region>
        {modules[module]}
      </div>
    })}
  </div>
}
