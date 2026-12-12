import { lazy, Suspense, useState } from 'react'
import FluidBackground from './components/FluidBackground'
import InteractiveStarfield from './components/InteractiveStarfield'
import SceneEffects from './components/SceneEffects'
import CursorCommand from './components/CursorCommand'
import IntentWorkspace from './components/IntentWorkspace'
import Hero from './components/Hero'
import SearchBar from './components/SearchBar'
import Navigation from './components/Navigation'
import Experience from './components/Experience'
import Projects from './components/Projects'
import Skills from './components/Skills'
import Contact from './components/Contact'
import BackToTop from './components/BackToTop'
import { consoleCase } from './engine/publicNavigation'
import { useLanguage, usePortfolio } from './state/usePortfolioState'
import './scene.css'
import './editorial.css'
import './interaction.css'
import './ambient.css'

const QwenExperimentPanel = import.meta.env.DEV ? lazy(() => import('./components/QwenExperimentPanel')) : null

export default function App() {
  const { language } = useLanguage()
  const { result, openSection } = usePortfolio()
  const ambientPaused = false // pause control removed — prefers-reduced-motion is honored automatically
  const [qwenLab] = useState(() => import.meta.env.DEV && new URLSearchParams(window.location.search).get('qwen') === '1')

  return (
    <div className="portfolio-scene" data-ambient={ambientPaused ? 'paused' : 'running'} data-topic={result?.topics[0]}>
      <SceneEffects />
      <FluidBackground paused={ambientPaused} />
      <InteractiveStarfield paused={ambientPaused} />
      <div className="portfolio-content">
        <a className="skip-link" href="#main">{language === 'es' ? 'Saltar al contenido' : 'Skip to content'}</a>
        <Navigation />
        <main id="main" tabIndex={-1}>
          <Hero ambientPaused={ambientPaused} />
          <IntentWorkspace ambientPaused={ambientPaused} modules={{
            search: <SearchBar />, experience: <Experience />, projects: <Projects />,
            skills: <Skills />, contact: <Contact ambientPaused={ambientPaused} />,
          }} />
        </main>
        <footer className="scene-footer">
          <span>Emmanuel Chan Cohuo</span>
          <a href={`#${consoleCase.destination}`}>{language === 'es' ? 'Cómo construí este sitio' : 'How I built this site'}</a>
          <a href="#hero" onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            openSection('hero')
          }}>{language === 'es' ? 'Volver al inicio' : 'Back to top'} <span aria-hidden="true">↑</span></a>
        </footer>
        <BackToTop />
        <CursorCommand />
        {qwenLab && QwenExperimentPanel && <Suspense fallback={null}><QwenExperimentPanel /></Suspense>}
      </div>
    </div>
  )
}
