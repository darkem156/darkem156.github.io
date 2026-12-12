import { experiences, projects, skills } from '../data/portfolioData.ts'
import type { Project } from '../data/types.ts'

export type Topic = 'ai' | 'backend' | 'cloud' | 'frontend'
type Section = 'search' | 'projects' | 'experience' | 'skills' | 'architecture' | 'contact'

export const topicLabels: Record<Topic, { en: string; es: string }> = {
  ai: { en: 'Applied AI', es: 'IA aplicada' },
  backend: { en: 'Backend & APIs', es: 'Backend y APIs' },
  cloud: { en: 'Cloud & DevOps', es: 'Cloud y DevOps' },
  frontend: { en: 'Frontend', es: 'Frontend' },
}

const categoryTopics: Record<string, Topic> = { AI: 'ai', Backend: 'backend', Cloud: 'cloud', Frontend: 'frontend', DevOps: 'cloud', Database: 'backend' }
const projectMetadata: Record<string, { topics: Topic[]; experienceId?: string; aliases: string[] }> = {
  'urbaniaplaneacion-saas': { topics: ['ai', 'backend', 'frontend', 'cloud'], experienceId: 'urbaniaplaneacion', aliases: ['document automation', 'automatización documental', 'expedientes', 'regulatory assistant', 'asistente normativo', 'file tracking', 'project tracking'] },
  'kenduit-platform': { topics: ['backend', 'cloud', 'frontend'], experienceId: 'kenduit', aliases: ['deployment automation', 'automatización de despliegues', 'pipelines', 'producción', 'production', 'international clients', 'clientes internacionales'] },
  'ai-legal-research': { topics: ['ai', 'backend'], aliases: ['research', 'investigación jurídica', 'leyes', 'legislation', 'regulaciones', 'mexican regulations', 'normativa mexicana', 'modelos locales', 'local models', 'offline inference'] },
  'portfolio-intent-driven': { topics: ['frontend', 'ai'], aliases: ['semantic search', 'búsqueda semántica', 'explainable ranking', 'ranking explicable', 'local search', 'búsqueda local'] },
  ocuscan: { topics: ['ai'], aliases: ['visión por computadora', 'ocular imaging', 'imágenes oculares', 'fondo de ojo', 'retinal images'] },
  'transfemoral-prosthesis': { topics: [], aliases: ['transfemoral prosthesis', 'above-knee prosthesis', 'prótesis de pierna'] },
  'robotic-arm': { topics: ['ai'], aliases: ['robótica', 'robotics', 'robot arm', 'visión por computadora', 'seguimiento de lápices', 'pen tracking'] },
}

export function projectTopics(project: Project): Topic[] {
  return projectMetadata[project.id]?.topics ?? project.category.flatMap(category => categoryTopics[category] ?? [])
}

const concepts: Record<Topic, string[]> = {
  ai: ['ai', 'ia', 'inteligencia artificial', 'artificial intelligence', 'applied ai', 'ia aplicada', 'machine learning', 'aprendizaje automático', 'aprendizaje de máquina', 'llm', 'llms', 'rag', 'llama.cpp', 'embeddings', 'modelos locales', 'local models', 'language model', 'modelos de lenguaje', 'inferencia', 'inference', 'asistente', 'assistant'],
  backend: ['backend', 'back-end', 'api', 'apis', 'rest', 'base de datos', 'bases de datos', 'database', 'databases', 'servidor', 'server', 'django', 'laravel', 'node.js', 'sql', 'postgresql', 'mysql'],
  cloud: ['cloud', 'nube', 'devops', 'infraestructura', 'infrastructure', 'aws', 'google cloud', 'docker', 'linux', 'digitalocean', 'kubernetes', 'ci/cd', 'despliegue', 'despliegues', 'deployment', 'deployments', 'automatización de despliegues', 'github actions'],
  frontend: ['frontend', 'front-end', 'interfaz', 'interface', 'interfaces', 'ui', 'accesibilidad', 'accessibility', 'react', 'typescript', 'javascript', 'css', 'vue', 'responsive'],
}

const destinations: Record<Section, string[]> = {
  search: ['explorador', 'explorer', 'mapa de proyectos', 'project map', 'knowledge map', 'grafo', 'graph'],
  projects: ['project', 'projects', 'proyecto', 'proyectos', 'case studies', 'casos de estudio', 'portafolio', 'portfolio', 'trabajos', 'work'],
  experience: ['experience', 'experiencia', 'cv', 'resume', 'currículum', 'trayectoria', 'professional background', 'career', 'education', 'educación'],
  skills: ['skills', 'habilidades', 'stack', 'toolkit', 'tecnologías', 'technologies'],
  architecture: ['architecture', 'arquitectura', 'how does this work', 'how does the site work', 'how does this portfolio work', 'how it works', 'cómo funciona', 'cómo funciona el portafolio', 'cómo funciona la búsqueda', 'motor de búsqueda', 'ranking'],
  contact: ['contact', 'contacto', 'contactarte', 'contactar', 'contáctame', 'email', 'correo', 'linkedin', 'github', 'hire', 'contratar', 'hiring', 'get in touch', 'escribirte', 'colaborar', 'collaborate'],
}

const comparisonTerms = ['compare', 'comparison', 'compara', 'comparar', 'comparación', 'diferencia', 'diferencias', 'versus', 'vs']
const stopwords = new Set('a acerca al algo ante are about and any as can con cual cuáles cuáles cuéntame cuentame de del did do does el en ensename entre es esa ese este esto for has have hay how i in is la las los lo look looking me mi muestra muéstrame muestrame of on or para pero por puedo que qué quiero s see show sobre some su tell the tiene to tu tus un una us usa usan uso using ve ver what where which who with you your'.split(' '))

export function normalize(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

function contains(text: string, term: string) {
  return Boolean(term) && ` ${text} `.includes(` ${term} `)
}

const topicEntries = Object.entries(concepts) as [Topic, string[]][]
const allTechnologies = [...new Set([...skills.map(skill => skill.name), ...projects.flatMap(project => project.technologies)])]
const technologyAliases: Record<string, string[]> = {
  'REST APIs': ['REST API', 'API REST', 'APIs REST'],
  'Vector Embeddings': ['embeddings vectoriales', 'vector embedding', 'embeddings'],
  'Machine Learning': ['aprendizaje automático', 'aprendizaje de máquina'],
  'GitHub Actions': ['CI/CD', 'continuous deployment', 'despliegue continuo'],
  'Information Retrieval': ['recuperación de información'],
}

const technologyKeys = Object.fromEntries(allTechnologies.map(technology => [
  technology, [technology, ...technologyAliases[technology] ?? []].map(normalize),
]))

const genericProjectWords = new Set([...destinations.projects, ...comparisonTerms].flatMap(term => normalize(term).split(' ')))
const projectIndex = projects.map(project => ({
  project,
  name: normalize(project.name),
  aliases: (projectMetadata[project.id]?.aliases ?? []).map(value => ({ value, key: normalize(value) })).sort((a, b) => b.key.length - a.key.length),
  body: normalize(project.description),
}))

export type Signal = { weight: number } & (
  | { kind: 'concept'; value: Topic }
  | { kind: 'name' | 'technology' | 'phrase' | 'term' | 'semantic'; value: string }
)

export interface Match {
  project: Project
  score: number
  signals: Signal[]
}

export interface Exploration {
  query: string
  profile?: Topic
  topics: Topic[]
  keywords: string[]
  technologies: string[]
  matches: Match[]
  experienceIds: string[]
  target?: Section
  comparison: boolean
  semantic?: boolean
}

export function explore(rawQuery: string, profile?: Topic): Exploration {
  const query = rawQuery.trim().slice(0, 160)
  const normalized = normalize(query)
  const has = (term: string) => contains(normalized, normalize(term))
  const compare = comparisonTerms.some(has)
  const relatedTopics = profile ? [profile] : topicEntries.filter(([, terms]) => terms.some(has)).map(([topic]) => topic)
  const keywords = [...new Set(normalized.split(' ').filter(term => term.length > 2 && !stopwords.has(term)))]
  const technologies = allTechnologies.filter(technology => technologyKeys[technology].some(key => contains(normalized, key)))
  const directContact = destinations.contact.some(term => has(term) && (term !== 'github' || !has('github actions')))
  const explicitArchitecture = destinations.architecture.some(has) && relatedTopics.length === 0
  const viewSkills = destinations.skills.some(has)
  const viewExperience = destinations.experience.some(has)
  const genericQuery = keywords.every(word => genericProjectWords.has(word))
  const viewProjects = destinations.projects.some(has) && genericQuery
  const viewSearch = destinations.search.some(has)
  const knownDestination = directContact ? 'contact' : explicitArchitecture ? 'architecture' : viewExperience ? 'experience' : viewSkills ? 'skills' : viewSearch ? 'search' : viewProjects ? 'projects' : undefined

  const matches = projectIndex.map(({ project, name, aliases, body }) => {
    const signals: Signal[] = []
    if (contains(normalized, name)) signals.push({ kind: 'name', value: project.name, weight: 14 })
    for (const technology of project.technologies) {
      if (technologies.includes(technology)) signals.push({ kind: 'technology', value: technology, weight: 7 })
    }
    for (const topic of relatedTopics) {
      const index = projectTopics(project).indexOf(topic)
      if (index >= 0) signals.push({ kind: 'concept', value: topic, weight: 5 - index })
    }
    const matchedPhrase = aliases.find(alias => contains(normalized, alias.key))
    if (matchedPhrase) signals.push({ kind: 'phrase', value: matchedPhrase.value, weight: 5 })
    const consumed = [matchedPhrase?.key ?? '', ...signals.flatMap(signal => signal.kind === 'technology'
      ? technologyKeys[signal.value] : signal.kind === 'name' ? [normalize(signal.value)] : [])]
    for (const word of keywords) {
      if (genericProjectWords.has(word) || consumed.some(term => contains(term, word))) continue
      if (contains(body, word) || contains(name, word) || aliases.some(alias => contains(alias.key, word))) {
        signals.push({ kind: 'term', value: word, weight: 1 })
      }
    }
    signals.sort((a, b) => b.weight - a.weight)
    const score = signals.reduce((total, signal) => total + signal.weight, 0)
    return { project, score, signals }
  }).filter(({ score, signals }) => score > 0
    && (!technologies.length || signals.some(signal => ['name', 'technology', 'phrase'].includes(signal.kind)))
  ).sort((a, b) => b.score - a.score)

  const projectExperience = new Map(matches.map(({ project, score }) => [projectMetadata[project.id]?.experienceId, score]))
  const experienceTopics: Record<string, Topic[]> = {
    kenduit: ['backend', 'cloud', 'frontend'],
    urbaniaplaneacion: ['ai', 'backend', 'frontend', 'cloud'],
    fiverr: ['ai', 'backend', 'cloud'],
  }
  const experienceIds = experiences.map(experience => {
    const linked = projectExperience.get(experience.id) ?? 0
    const exact = experience.technologies.filter(technology => technologies.includes(technology)).length
    const name = has(experience.company) ? 14 : 0
    const topicWeight = !technologies.length || exact || linked ? 2 : 0
    return {
      id: experience.id,
      score: linked + exact * 4 + name + (experienceTopics[experience.id] ?? []).filter(topic => relatedTopics.includes(topic)).length * topicWeight,
    }
  }).filter(item => item.score > 0).sort((a, b) => b.score - a.score).map(item => item.id)

  const comparison = compare && (matches.length >= 2 || (genericQuery && matches.length === 0))
  const target = knownDestination ?? (matches.length || comparison ? 'projects' : technologies.length ? 'skills' : undefined)
  return { query, profile, topics: relatedTopics, keywords, technologies, matches, experienceIds, target, comparison }
}
