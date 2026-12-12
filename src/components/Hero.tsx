import { useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import { useLanguage, usePortfolio } from '../state/usePortfolioState'
import HeroTerminal from './HeroTerminal'

const particleOrbit = Array.from({ length: 32 }, (_, index) => {
  const angle = index * 2.399963
  const radius = 116 + ((index * 81) % 430)
  return { x: 600 + Math.cos(angle) * radius, y: 266 + Math.sin(angle) * radius * .41, size: 1 + index % 3 * .58 }
})

const rings = [
  { x: 536, y: 162, tilt: -13, period: 19, sway: 9, color: '#ffad93' },
  { x: 517, y: 156, tilt: 12, period: 24, sway: -11, color: '#f3d15f' },
  { x: 447, y: 180, tilt: -8, period: 16, sway: 13, dashed: true, color: '#b998ff' },
  { x: 357, y: 145, tilt: -16, period: 22, sway: -15, color: '#ac9dff' },
  { x: 278, y: 125, tilt: 26, period: 18, sway: 14, color: '#c4aef8' },
]

function Orbit({ ring, index }: { ring: typeof rings[number]; index: number }) {
  const duration = 11 + index * 2
  const path = `M ${ring.x} 0 A ${ring.x} ${ring.y} 0 1 1 ${-ring.x} 0 A ${ring.x} ${ring.y} 0 1 1 ${ring.x} 0`
  return <g className="orbit-precession" style={{
    '--orbit-tilt': `${ring.tilt}deg`,
    '--orbit-sway': `${ring.sway}deg`,
    '--orbit-period': `${ring.period}s`,
    '--orbit-phase': `${-index * 3.17}s`,
  } as CSSProperties}>
    <ellipse cx="0" cy="0" rx={ring.x} ry={ring.y} stroke="url(#orbit-ink)" strokeDasharray={ring.dashed ? '3 7' : undefined} />
    <g className="orbit-travellers" fill={ring.color} style={{ color: ring.color }}>
      {[2.7, 1.7, 1.1].map((radius, trail) => <circle key={radius} r={radius} opacity={trail ? .46 - trail * .1 : .95}>
        <animateMotion dur={`${duration}s`} begin={`${-(index * 3.1 + trail * .16)}s`} repeatCount="indefinite" path={path} />
      </circle>)}
    </g>
  </g>
}

export default function Hero({ ambientPaused }: { ambientPaused: boolean }) {
  const orbits = useRef<SVGSVGElement>(null)
  const { t, language } = useLanguage()
  const { openSection } = usePortfolio()
  const es = language === 'es'
  useEffect(() => {
    const svg = orbits.current
    if (!svg) return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let visible = false
    const update = () => {
      const running = visible && !ambientPaused && !document.hidden && !reduced.matches
      svg.dataset.motion = running ? 'running' : 'paused'
      if (running) svg.unpauseAnimations()
      else svg.pauseAnimations()
    }
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update() })
    observer.observe(svg)
    reduced.addEventListener('change', update)
    document.addEventListener('visibilitychange', update)
    update()
    return () => {
      observer.disconnect()
      reduced.removeEventListener('change', update)
      document.removeEventListener('visibilitychange', update)
    }
  }, [ambientPaused])

  return (
    <section id="hero" className="hero-scene" aria-labelledby="hero-title" onPointerMove={event => {
      if (event.pointerType === 'touch') return
      const bounds = event.currentTarget.getBoundingClientRect()
      event.currentTarget.style.setProperty('--parallax-x', `${(event.clientX - bounds.left - bounds.width / 2) * .033}px`)
      event.currentTarget.style.setProperty('--parallax-y', `${(event.clientY - bounds.top - bounds.height / 2) * .035}px`)
    }} onPointerLeave={event => {
      event.currentTarget.style.removeProperty('--parallax-x')
      event.currentTarget.style.removeProperty('--parallax-y')
    }}>
      <div className="hero-copy">
        <h1 id="hero-title"><span>Emmanuel</span> <span>Chan Cohuo</span></h1>
        <p className="hero-intro">{es ? 'Desarrollo full stack e IA aplicada.' : 'Full-stack development and applied AI.'}</p>
        <p className="hero-proof">{es
          ? <>Construí el sistema de Urbania que redujo la preparación de presupuestos <strong>de días a minutos</strong>.</>
          : <>I built Urbania’s system and cut budget preparation <strong>from days to minutes</strong>.</>}</p>
        <div className="hero-actions">
          {(['projects', 'contact'] as const).map(section => <a key={section} href={`#${section}`}
            className={section === 'projects' ? 'hero-primary' : 'hero-secondary'} onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              openSection(section)
            }}>{section === 'projects' ? (es ? 'Ver proyectos' : 'View projects') : t('nav.contact')}</a>)}
          <a className="hero-resume" href={`${import.meta.env.BASE_URL}emmanuel-chan-cv-${language}.pdf`} download>
            {es ? 'Descargar CV' : 'Download résumé'} <span aria-hidden="true">↓</span>
          </a>
        </div>
      </div>
      <HeroTerminal />
      <div className="hero-horizon" aria-hidden="true">

        <svg ref={orbits} viewBox="0 0 1200 540" fill="none" className="orbital-diagram">
          <defs>
            <linearGradient id="orbit-ink" x1="0" x2="1" y1="0" y2="1">
              <stop stopColor="#7776ff" stopOpacity=".05" />
              <stop offset=".37" stopColor="#c9b7ff" stopOpacity=".83" />
              <stop offset=".67" stopColor="#b2c5ff" stopOpacity=".55" />
              <stop offset="1" stopColor="#ffba8e" stopOpacity=".55" />
            </linearGradient>
            </defs>
          <g transform="translate(600 267)">
            {rings.map((ring, index) => <Orbit key={ring.x} ring={ring} index={index} />)}
          </g>
          <path d="M100 267h1000M600 26v482" opacity=".4" stroke="url(#orbit-ink)" strokeDasharray="2 8" />
          <g className="orbit-beacons">
            <circle cx="780" cy="112" r="4" />
            <circle cx="316" cy="386" r="4" />
            <circle cx="1030" cy="332" r="3" />
          </g>
          <g className="orbit-dust">
            {particleOrbit.map(particle => <circle key={particle.x} cx={particle.x} cy={particle.y} r={particle.size} fill={particle.size > 2 ? '#a988ff' : '#a5fff3'} />)}
          </g>
        </svg>
      </div>
    </section>
  )
}
