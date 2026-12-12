import { useEffect, useRef, useState } from 'react'
import { defaultOrder } from '../engine/intentPlanner'
import { useLanguage, usePortfolio } from '../state/usePortfolioState'

const links = defaultOrder
const sections = ['hero', ...links] as const
const languages = { en: 'English', es: 'Español' } as const

export default function Navigation() {
  const { language, setLanguage, t } = useLanguage()
  const { openSection, navigation } = usePortfolio()
  const activeModule = navigation?.module
  const [open, setOpen] = useState(false)
  const [section, setSection] = useState<(typeof sections)[number]>('hero')
  const header = useRef<HTMLElement>(null)
  const menuButton = useRef<HTMLButtonElement>(null)
  const es = language === 'es'

  useEffect(() => {
    const consoleBar = document.querySelector<HTMLElement>('.workspace-bar')
    let frame = 0
    const measure = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        const root = document.documentElement
        const distance = root.scrollHeight - root.clientHeight
        const atEnd = distance > 0 && window.scrollY >= distance - 2
        const bar = consoleBar?.getBoundingClientRect()
        const mastheadBottom = header.current?.getBoundingClientRect().bottom ?? 0
        const stickyBottom = bar && bar.height && bar.top <= mastheadBottom + 4 ? bar.bottom : mastheadBottom
        const line = atEnd ? root.clientHeight - 1 : Math.max(stickyBottom + 24, Math.min(180, root.clientHeight * .28))
        let closest: (typeof sections)[number] = 'hero'
        let closestTop = -Infinity
        for (const id of sections) {
          const bounds = document.getElementById(id)?.getBoundingClientRect()
          if (!bounds) continue
          const top = Math.round(bounds.top)
          if (top <= line && (top > closestTop || (top === closestTop && id === activeModule))) {
            closest = id
            closestTop = top
          }
        }
        setSection(closest)
      })
    }
    const observer = new ResizeObserver(measure)
    observer.observe(document.body)
    if (consoleBar) observer.observe(consoleBar)
    measure()
    window.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
      cancelAnimationFrame(frame)
    }
  }, [activeModule])

  useEffect(() => {
    if (!open) return
    function dismissOutside(event: Event) {
      if (!header.current?.contains(event.target as Node)) setOpen(false)
    }
    function dismissOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      setOpen(false)
      menuButton.current?.focus()
    }
    document.addEventListener('pointerdown', dismissOutside)
    document.addEventListener('focusin', dismissOutside)
    document.addEventListener('keydown', dismissOnEscape)
    return () => {
      document.removeEventListener('pointerdown', dismissOutside)
      document.removeEventListener('focusin', dismissOutside)
      document.removeEventListener('keydown', dismissOnEscape)
    }
  }, [open])

  return <header ref={header} className="site-masthead">
    <nav aria-label={es ? 'Navegación principal' : 'Main navigation'}>
      <a href="#hero" className="masthead-logo" aria-label={es ? 'Emmanuel Chan Cohuo, inicio' : 'Emmanuel Chan Cohuo, home'}
        onClick={event => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
          event.preventDefault()
          setOpen(false)
          openSection('hero')
        }}>ECC<span>.</span></a>
      <button ref={menuButton} type="button" className="mobile-menu-btn" aria-expanded={open}
        aria-controls="masthead-links" onClick={() => setOpen(!open)}>
        <span className="masthead-menu-mark" aria-hidden="true" />{es ? 'Menú' : 'Menu'}
      </button>
      <div className="masthead-links" id="masthead-links" data-open={open}>
        {links.map(id => <a href={`#${id}`} key={id} aria-current={section === id ? 'location' : undefined}
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            setOpen(false)
            openSection(id)
          }}>{t(`nav.${id}`)}</a>)}
      </div>
      <div className="masthead-actions">
        <div className="language-switch" role="group" aria-label={es ? 'Idioma' : 'Language'}>
          {(['en', 'es'] as const).map(option => <button key={option} type="button" lang={option}
            aria-label={languages[option]} aria-pressed={option === language}
            onClick={() => { setLanguage(option); setOpen(false) }}>{option.toUpperCase()}</button>)}
        </div>
      </div>
    </nav>
  </header>
}
