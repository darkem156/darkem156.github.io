import { education, experiences, projects } from '../data/portfolioData'
import { projectEvidence } from '../data/projectEvidence'
import { profileAnswers } from '../data/profileAnswers'
import { experimentLabels } from '../engine/experiments'
import type { IntentChoice } from '../engine/intentPlanner'
import type { ModelAction, UnavailableScope } from '../engine/modelCorpus'
import { useLanguage, usePortfolio } from '../state/usePortfolioState'
import type { HostedAnswer as Answer } from '../engine/hybridContract'
import HostedAnswer from './HostedAnswer'

const scopeFeedback: Record<UnavailableScope, { es: string; en: string }> = {
  technology: { es: 'Esa tecnología no figura en los proyectos publicados.', en: 'That technology isn’t listed in the published projects.' },
  evidence: { es: 'Esa consulta pide datos fuera del portafolio.', en: 'Those details are outside the portfolio.' },
  operation: { es: 'Desde aquí puedes explorar los casos publicados.', en: 'You can explore the published cases here.' },
  scheduling: { es: 'Para coordinar la entrevista, puedes escribirme desde Contacto.', en: 'You can reach me through Contact to arrange the interview.' },
  communication: { es: 'En Contacto puedes copiar mi correo.', en: 'You can copy my email address from Contact.' },
  context: { es: 'Puedes abrir la lista para elegir otro caso.', en: 'Open the project list to pick another case.' },
}

export default function CommandGuide({ tone, scope, availableTechnology, choices, hostedAnswer, onPick }: {
  tone: 'casual' | 'neutral'
  scope?: UnavailableScope
  availableTechnology?: string
  choices?: IntentChoice[]
  hostedAnswer?: Answer
  onPick: () => void
}) {
  const { language, t } = useLanguage()
  const { executeAction, workspace } = usePortfolio()
  const es = language === 'es'
  const urbaniaOpen = workspace?.projectId === 'urbaniaplaneacion-saas'
  const suggestion = urbaniaOpen
    ? { question: 'challenge', label: es ? 'Ver el reto con llama.cpp' : 'See the llama.cpp challenge' } as const
    : { question: 'featuredProject', label: es ? 'Conocer Urbania' : 'Explore Urbania' } as const

  function open(action: ModelAction, label: string) {
    if (executeAction(action, label)) onPick()
  }

  if (availableTechnology) {
    const label = es ? `Ver el proyecto con ${availableTechnology}` : `See the project using ${availableTechnology}`
    return <div className="command-guide" data-tone="neutral">
      <p role="status">{es ? `Solo tengo un caso con ${availableTechnology} para mostrarte.`
        : `I have one case using ${availableTechnology} to show you.`}</p>
      <div className="command-guide-actions">
        <button type="button" onClick={() => open({ kind: 'technology', name: availableTechnology }, label)}>
          {label} <span aria-hidden="true">↗</span>
        </button>
      </div>
    </div>
  }

  function caption(action: IntentChoice) {
    switch (action.kind) {
      case 'section':
        if (action.channel) return t(`contact.${action.channel}`)
        if (action.careerEntry === 'education') return education.institution
        if (action.careerEntry === 'competitions') return 'InnovaTecNM'
        if (action.careerEntry) return experiences.find(role => role.id === action.careerEntry)?.company
        return t(`nav.${action.module}`)
      case 'project': {
        const evidence = projectEvidence[action.id]
        const sample = evidence?.samples?.find(item => item.id === action.sample)
        const highlight = evidence?.highlight?.id === action.highlight ? evidence?.highlight : undefined
        return sample?.title[language] ?? highlight?.label[language] ?? projects.find(project => project.id === action.id)?.name
      }
      case 'profile': return profileAnswers[action.question].title[language]
      case 'demo': return experimentLabels[action.experiment][language]
    }
  }

  const related = choices?.flatMap(action => {
    const name = caption(action)
    return name ? [{ action, name }] : []
  })
  if (related?.length) return <div className="command-guide" data-tone="neutral">
    {hostedAnswer ? <HostedAnswer answer={hostedAnswer} /> : <p role="status">{scope ? scopeFeedback[scope][language] : es ? '¿Buscabas algo de esto?' : 'Were you looking for one of these?'}</p>}
    <div className="command-guide-actions">
      {related.map(({ action, name }) => <button key={JSON.stringify(action)} type="button" onClick={() => open(action, name)}>
        {name} <span aria-hidden="true">↗</span>
      </button>)}
    </div>
  </div>

  return <div className="command-guide" data-tone={tone}>
    {hostedAnswer ? <HostedAnswer answer={hostedAnswer} /> : <p role="status">{tone === 'casual'
      ? (es ? 'Jaja, esa te la debo. ¿Te enseño algo en lo que he trabajado?' : 'Ha, you got me. Want to see something I’ve worked on?')
      : (es ? 'Esa te la debo. Si quieres, te enseño un caso o puedes probar una demo.' : 'I don’t have an answer for that one. Want to see a case study or try a demo?')}</p>}
    <div className="command-guide-actions">
      <button type="button" onClick={() => open({ kind: 'profile', question: suggestion.question }, suggestion.label)}>
        {suggestion.label} <span aria-hidden="true">↗</span>
      </button>
      <button type="button" onClick={() => open({ kind: 'demo', experiment: 'retrieval' }, es ? 'Probar la demo de RAG' : 'Try the RAG demo')}>
        {es ? 'Probar la demo de RAG' : 'Try the RAG demo'} <span aria-hidden="true">↗</span>
      </button>
    </div>
  </div>
}
