import { usePortfolio, useLanguage } from '../state/usePortfolioState'
import { education, experiences, projects } from '../data/portfolioData'
import { experienceCopy } from '../data/experienceCopy'
import { projectEvidence } from '../data/projectEvidence'

export default function Experience() {
  const { state, dispatch, executeAction, workspace } = usePortfolio()
  const { t, language } = useLanguage()
  const es = language === 'es'
  const rank = (id: string) => {
    const index = state.priorityExperience.indexOf(id)
    return index < 0 ? experiences.length : index
  }
  const competitions = projects.flatMap(project => {
    const role = projectEvidence[project.id]?.competitionRole
    return project.recognition && role ? [{ project, award: project.recognition.label[language], role: role[language] }] : []
  })
  const entries = [...experiences].sort((a, b) => rank(a.id) - rank(b.id))

  return <section id="experience" className="editorial-section career" aria-labelledby="career-title">
    <div className="career-main">
      <header className="editorial-header career-heading" data-arrival>
        <h2 id="career-title">{t('experience.title')}</h2>
        <p>{es ? 'De APIs para clientes internacionales a asistentes que consultan normativa local.' : 'From APIs for international clients to assistants that retrieve local regulations.'}</p>
        <nav className="career-index" aria-label={es ? 'Puestos de la trayectoria' : 'Roles in my career'}>
          {entries.map(exp => <a key={exp.id} href={`#work-${exp.id}`}>
            <span>{exp.company}</span>
            <span>{(es ? experienceCopy[exp.id]?.period : exp.period)?.split(' – ')[0]}</span>
          </a>)}
          <a href="#work-education"><span>{es ? 'Formación' : 'Education'}</span></a>
          <a href="#work-competitions"><span>InnovaTecNM</span></a>
        </nav>
        <div className="career-recognition">
          <strong>Datos de Ley</strong>
          <span>{es ? 'Equipo reconocido en el Hackatón 2025 de Quintana Roo' : 'Team recognized at the 2025 Quintana Roo Hackathon'}</span>
        </div>
      </header>
      <div className="work-history" data-reading-line>
        {entries.map(exp => {
          const open = state.expandedExperience === exp.id
          const translated = es ? experienceCopy[exp.id] : undefined
          const details = translated?.details ?? exp.description
          const roleKey = `experience.${exp.id}.role`
          const project = projects.find(item => item.id === exp.projectId)
          return <article className="experience-card" key={exp.id} id={`work-${exp.id}`} data-arrival data-career-focused={open || workspace?.careerEntry === exp.id} data-relevant={state.priorityExperience.includes(exp.id)}>
            <p className="work-date"><span>{translated?.period ?? exp.period}</span><span>{translated?.location ?? exp.location}</span></p>
            <div className="work-entry">
              <h3>{exp.company}</h3>
              <p className="work-role">{t(roleKey) === roleKey ? exp.role : t(roleKey)}</p>
              <p className="work-summary">{details[0]}</p>
              <p className="work-stack">{exp.technologies.slice(0, 5).join(' / ')}</p>
              <div className="work-actions">
                <button type="button" className="text-control" aria-expanded={open} aria-controls={`job-${exp.id}`}
                  onClick={() => dispatch(open ? { type: 'CLOSE_EXPANDED' } : { type: 'EXPAND_EXPERIENCE', experienceId: exp.id })}>
                  {es ? 'Responsabilidades' : 'Responsibilities'} <span aria-hidden="true">{open ? '−' : '+'}</span>
                </button>
                {project && <a className="text-control" href={`#case-${project.id}`} onClick={event => {
                  if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey &&
                    executeAction({ kind: 'project', id: project.id }, project.name)) event.preventDefault()
                }}>{es ? 'Ver proyecto' : 'View project'} <span aria-hidden="true">↗</span></a>}
              </div>
              <div id={`job-${exp.id}`} className="work-details" data-open={open} inert={!open}>
                <ul>{details.slice(1).map(text => <li key={text}>{text}</li>)}</ul>
              </div>
            </div>
          </article>
        })}
        <article className="experience-card" id="work-education" data-arrival data-career-focused={workspace?.careerEntry === 'education'}>
          <p className="work-date"><span>{education.years}</span><span>{education.location}</span></p>
          <div className="work-entry">
            <h3>{education.institution}</h3>
            <p className="work-role">{education.degree[language]}</p>
            <p className="work-summary">{education.status[language]}</p>
          </div>
        </article>
      </div>
    </div>
    <section id="work-competitions" className="career-competitions" aria-labelledby="competitions-title" data-arrival>
      <h3 id="competitions-title">InnovaTecNM</h3>
      <ul>{competitions.map(({ project, award, role }) => <li key={project.id}>
        <p className="competition-award">{award.replace(/^InnovaTecNM /, '')}</p>
        <h4><a href={`#case-${project.id}`}>{project.name} <span aria-hidden="true">↗</span></a></h4>
        <p>{role}</p>
      </li>)}</ul>
    </section>
  </section>
}
