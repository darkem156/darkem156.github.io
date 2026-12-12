import { useState } from 'react'
import { useLanguage, usePortfolio } from '../state/usePortfolioState'
import { experiences, projects, skills } from '../data/portfolioData'
import { normalize } from '../engine/semanticEngine'

const categories = ['AI', 'Frontend', 'Backend', 'Cloud', 'DevOps', 'Database'] as const
type Category = typeof categories[number] | 'All'
const normalizeList = (items: string[]) => items.flatMap(item => [item, ...item.split('/')].map(normalize))

export default function Skills() {
  const { t, language } = useLanguage()
  const { result, navigation } = usePortfolio()
  const es = language === 'es'
  const sectionVisit = navigation?.module === 'skills' ? navigation : undefined
  const [category, setCategory] = useState<{ key: Category; visit: typeof sectionVisit }>({ key: 'All', visit: sectionVisit })
  const filter = category.visit === sectionVisit ? category.key : 'All'
  const [choice, setChoice] = useState<{ name: string; result: typeof result } | null>(null)
  const requested = result?.technologies ?? []
  const requestedRank = (name: string) => {
    const index = requested.indexOf(name)
    return index < 0 ? requested.length : index
  }
  const visibleSkills = skills
    .filter(skill => filter === 'All' || skill.category === filter || requested.includes(skill.name))
    .sort((a, b) => requestedRank(a.name) - requestedRank(b.name))
  const selected = visibleSkills.find(skill => skill.name === (choice?.result === result ? choice.name : requested[0])) ?? visibleSkills[0]
  const linkedProjects = selected ? projects.filter(project => normalizeList(project.technologies).some(tech => normalizeList([selected.name]).includes(tech))) : []
  const linkedJobs = selected ? experiences.filter(job => normalizeList(job.technologies).some(tech => normalizeList([selected.name]).includes(tech))) : []

  return <section id="skills" className="editorial-section tool-index" aria-labelledby="tool-title">
    <header className="editorial-header" data-arrival>
      <h2 id="tool-title">{es ? 'Tecnologías' : 'Technologies'}</h2>
      <p>{es ? 'Selecciona una tecnología para ver en qué proyectos o puestos aparece.' : 'Select a technology to see which projects or roles list it.'}</p>
    </header>
    <div className="tool-ledger" data-arrival>
      <div>
        <div className="line-tabs" role="group" aria-label={es ? 'Categorías de tecnologías' : 'Technology categories'}>
          {(['All', ...categories] as const).map(category => <button key={category} type="button" aria-pressed={filter === category}
            onClick={() => setCategory({ key: category, visit: sectionVisit })}>{category === 'All' ? t('projects.filter.all') : t(`skills.categories.${category.toLowerCase()}`)}</button>)}
        </div>
        <ul className="tool-list">
          {visibleSkills.map(skill => <li key={skill.name}><button type="button" className="skill-chip" data-match={requested.includes(skill.name)}
            aria-pressed={selected?.name === skill.name} onClick={() => setChoice({ name: skill.name, result })}>{skill.name}</button></li>)}
        </ul>
      </div>
      {selected && <div key={selected.name} className="tool-usage">
        <span className="type-mono">{t(`skills.categories.${selected.category.toLowerCase()}`)}</span>
        <h3>{selected.name}</h3>
        {linkedProjects.length + linkedJobs.length > 0 ? <div className="usage-network">
          {linkedProjects.length > 0 && <div className="usage-branch">
            <h4>{t('nav.projects')}</h4>
            <ul className="usage-links">{linkedProjects.map(project => <li key={project.id}><a href={`#case-${project.id}`}>{project.name}</a></li>)}</ul>
          </div>}
          {linkedJobs.length > 0 && <div className="usage-branch">
            <h4>{t('nav.experience')}</h4>
            <ul className="usage-links">{linkedJobs.map(job => <li key={job.id}><a href={`#work-${job.id}`}>{job.company}</a></li>)}</ul>
          </div>}
        </div> : <p>{es ? 'Sin un caso asociado en este portafolio.' : 'No linked case in this portfolio.'}</p>}
      </div>}
    </div>
  </section>
}
