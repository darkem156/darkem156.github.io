import { useState } from 'react'
import { useLanguage, usePortfolio } from '../state/usePortfolioState'
import { contactLinks } from '../data/portfolioData'
import ContactClock from './ContactClock'
import PortfolioPhotos from './PortfolioPhotos'
import './contact.css'

const email = contactLinks.email.replace('mailto:', '')
const availabilityDate = '2026-12-14'
const availabilityStarts = Date.parse(`${availabilityDate}T00:00:00-05:00`)

export default function Contact({ ambientPaused }: { ambientPaused: boolean }) {
  const { t, language } = useLanguage()
  const es = language === 'es'
  const startDate = new Intl.DateTimeFormat(es ? 'es-MX' : 'en-US', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Cancun',
  }).format(availabilityStarts)
  const [available] = useState(() => Date.now() >= availabilityStarts)
  const { workspace, navigation } = usePortfolio()
  const destination = navigation?.destination
  const channel = destination?.startsWith('contact-') ? destination.slice('contact-'.length) : workspace?.contactChannel
  const [copyStatus, setCopyStatus] = useState<'copied' | 'manual'>()

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(email)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('manual')
    }
  }

  return <section id="contact" className="editorial-section contact-sheet" aria-labelledby="contact-title" data-arrival>
    <div className="contact-main">
      <header className="editorial-header contact-heading">
        <h2 id="contact-title">{es ? 'Hablemos.' : 'Let’s talk.'}</h2>
        <p>{es ? 'Busco un puesto full stack donde pueda construir producto y aplicar IA a problemas concretos. Cuéntame qué está construyendo tu equipo.' : 'I’m looking for a full-stack role where I can build products and apply AI to concrete problems. Tell me what your team is building.'}</p>
        <ul className="contact-availability" aria-label={es ? 'Disponibilidad laboral' : 'Job availability'}>
          <li>{es ? 'Solo remoto' : 'Remote only'}</li>
          <li>{available
            ? (es ? 'Disponible para empezar' : 'Available to start')
            : <>{es ? 'Disponible desde el' : 'Available from'} <time dateTime={availabilityDate}>{startDate}</time></>}</li>
        </ul>
      </header>
      <div className="contact-address" data-channel-active={channel === 'email'}>
        <a id="contact-email" href={contactLinks.email}>
          <span>
            <strong>{es ? 'Enviar correo' : 'Send an email'}</strong>
            <span className="contact-email-text">{email}</span>
          </span>
          <span className="contact-arrow" aria-hidden="true">↗</span>
        </a>
        <div className="contact-copy">
          <button type="button" className="text-control" onClick={copyEmail}>
            <span className="contact-copy-icon" aria-hidden="true" />{es ? 'Copiar correo' : 'Copy email'}
          </button>
          <p role="status">{copyStatus === 'copied' ? (es ? 'Correo copiado' : 'Email copied')
            : copyStatus === 'manual' ? (es ? 'Puedes seleccionar y copiar la dirección.' : 'You can select and copy the address.') : ''}</p>
        </div>
      </div>
    </div>
    <aside className="contact-side" aria-label={es ? 'Perfiles y ubicación' : 'Profiles and location'}>
      <PortfolioPhotos anchor="contact" language={language} />
      <nav aria-label={es ? 'Perfiles profesionales' : 'Professional profiles'} className="contact-profiles">
        <a id="contact-linkedin" data-channel-active={channel === 'linkedin'} href={contactLinks.linkedin}>
          <span><strong>{t('contact.linkedin')}</strong><small>{es ? 'Trayectoria profesional' : 'Professional background'}</small></span>
          <span className="contact-arrow" aria-hidden="true">↗</span>
        </a>
        <a id="contact-github" data-channel-active={channel === 'github'} href={contactLinks.github}>
          <span><strong>{t('contact.github')}</strong><small>{es ? 'Repositorios y código' : 'Repositories and code'}</small></span>
          <span className="contact-arrow" aria-hidden="true">↗</span>
        </a>
        <a href={`${import.meta.env.BASE_URL}emmanuel-chan-cv-${language}.pdf`} download>
          <span><strong>{es ? 'Descargar CV' : 'Download résumé'}</strong><small>PDF</small></span>
          <span className="contact-arrow" aria-hidden="true">↓</span>
        </a>
      </nav>
      <ContactClock language={language} paused={ambientPaused} />
    </aside>
  </section>
}
