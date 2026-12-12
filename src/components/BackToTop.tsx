import { useState, useEffect } from 'react'
import { useLanguage, usePortfolio } from '../state/usePortfolioState'

export default function BackToTop() {
  const [visible, setVisible] = useState(false)
  const { language } = useLanguage()
  const { openSection } = usePortfolio()

  useEffect(() => {
    const handleScroll = () => {
      setVisible(window.scrollY > 400)
    }

    handleScroll()
    window.addEventListener('scroll', handleScroll, { passive: true })
    window.addEventListener('resize', handleScroll)
    return () => {
      window.removeEventListener('scroll', handleScroll)
      window.removeEventListener('resize', handleScroll)
    }
  }, [])

  return (
    <button
      type="button"
      className="back-to-top"
      data-visible={visible}
      onClick={() => {
        document.querySelector<HTMLElement>('.masthead-logo')?.focus({ preventScroll: true })
        openSection('hero')
      }}
      tabIndex={visible ? 0 : -1}
      aria-hidden={!visible}
      aria-label={language === 'es' ? 'Volver al inicio' : 'Back to top'}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M12 5v14M5 12l7-7 7 7" />
      </svg>
    </button>
  )
}
