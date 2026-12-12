import type { HostedAnswer as Answer } from '../engine/hybridContract'
import { useLanguage } from '../state/usePortfolioState'

export default function HostedAnswer({ answer }: { answer: Answer }) {
  const { language } = useLanguage()
  return <>
    <p role="status">{answer.text}</p>
    <details>
      <summary>{language === 'es' ? 'Fuentes del portafolio' : 'Portfolio sources'}</summary>
      {answer.sources.map(source => <p key={source.text}><strong>{source.title}</strong><br />{source.text}</p>)}
    </details>
  </>
}
