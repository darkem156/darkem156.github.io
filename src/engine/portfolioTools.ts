import { projectEvidence } from '../data/projectEvidence.ts'
import { experiences, projects } from '../data/portfolioData.ts'
import type { ContactChannel } from '../data/portfolioData'
import type { Module } from './intentPlanner'
import type { Experiment } from './experiments'
import type { ModelRank } from './modelClient'
import type { Topic } from './semanticEngine'
import { projectAliases } from './modelCorpus.ts'
import { publicViews } from './publicViews.ts'
import { cosine } from './staticEncoder.ts'
import type { createStaticEncoder } from './staticEncoder'

type Encoder = ReturnType<typeof createStaticEncoder>
type EntityName = { words: number; vector: Float32Array }
type Span = { start: number; end: number }
type ScoredSpan = Span & { score: number }

const words = (text: string) => [...text.matchAll(/[\p{L}\p{N}]+(?:[.+][\p{L}\p{N}]+)*/gu)]

export function embedNames(names: readonly string[], embed: Encoder): EntityName[] {
  return names.map(name => ({ words: words(name).length, vector: embed(name) }))
}

export function createQuerySpans(query: string, embed: Encoder) {
  const tokens = words(query)
  const windows = new Map<number, Float32Array[]>()
  const matches = new WeakMap<readonly EntityName[], Map<number, ScoredSpan | undefined>>()
  function windowVectors(length: number) {
    const existing = windows.get(length)
    if (existing) return existing
    const vectors = tokens.slice(0, Math.max(0, tokens.length - length + 1))
      .map((token, index) => embed(query.slice(token.index, tokens[index + length - 1].index + tokens[index + length - 1][0].length)))
    windows.set(length, vectors)
    return vectors
  }

  function match(names: readonly EntityName[], minimum = .83, except?: Span, allowNested = true): ScoredSpan | undefined {
    const cached = matches.get(names) ?? new Map<number, ScoredSpan | undefined>()
    if (!except && cached.has(minimum)) return cached.get(minimum)
    let best: ScoredSpan | undefined
    for (const { words: length, vector } of names) {
      windowVectors(length).forEach((candidate, index) => {
        const score = cosine(candidate, vector)
        if (score < minimum) return
        const last = tokens[index + length - 1]
        const span = { start: tokens[index].index, end: last.index + last[0].length, score }
        // A span fully contained in the excluded span is not a conflict: the
        // longer phrase already covers it (e.g. "case" inside "one case").
        if (except && span.start < except.end && except.start < span.end
          && !(allowNested && span.start >= except.start && span.end <= except.end)) return
        if (!best || score > best.score + .0001 || (score >= best.score - .0001 && span.start < best.start)) best = span
      })
    }
    if (!except) {
      cached.set(minimum, best)
      matches.set(names, cached)
    }
    return best
  }

  function without(spans: Span[]) {
    return tokens.filter(token => !spans.some(span => token.index >= span.start && token.index < span.end))
      .map(token => token[0]).join(' ')
  }

  function after(span: Span, length: number) {
    return tokens.filter(token => token.index >= span.end).slice(0, length).map(token => token[0]).join(' ')
  }

  function before(span: Span, length: number) {
    return tokens.filter(token => token.index + token[0].length <= span.start).slice(-length).map(token => token[0]).join(' ')
  }

  return {
    match, without, after, before, windowVectors,
    between: (left: Span, right: Span) => query.slice(left.end, right.start),
    slice: (start?: number, end?: number) => query.slice(start, end),
  }
}

export const technologyAliases: Record<string, string[]> = {
  JavaScript: ['JS'],
  TypeScript: ['TS'],
  React: ['React.js'],
  RAG: ['retrieval augmented generation', 'generación aumentada por recuperación', 'recuperación aumentada con generación', 'retrieval-augmented answer'],
  'llama.cpp': ['llama cpp'],
}

const sectionNames: Record<Module, string[]> = {
  projects: ['proyectos', 'fichas', 'casos', 'casos de estudio', 'projects', 'project cases', 'case studies', 'work samples', 'project catalog', 'project catalogue', 'project collection', 'work examples'],
  experience: ['experiencia', 'trayectoria', 'historial laboral', 'employment history', 'work history', 'experience', 'career', 'career timeline', 'employment', 'empleos anteriores', 'empleos', 'jobs', 'puestos', 'employment record', 'roles timeline', 'role history'],
  skills: ['tecnologías', 'herramientas', 'habilidades', 'stack', 'toolkit', 'skills', 'tools', 'technologies', 'tools and languages'],
  search: ['explorador', 'mapa de proyectos', 'project explorer', 'project map'],
  architecture: ['laboratorio', 'lab', 'arquitectura', 'engineering lab'],
  contact: ['contacto', 'correo', 'contact', 'contact details', 'contact section', 'email', 'get in touch', 'cómo escribirte', 'dónde escribirte', 'dónde contactarte', 'ponernos en contacto', 'ways to reach you', 'formas de contactarte'],
}

// Each operation is retrieved separately from its arguments. The catalog
// defines the views we can actually render and the examples describe the verb.
const topicNames: Record<Topic, string[]> = {
  ai: ['IA', 'AI', 'inteligencia artificial', 'artificial intelligence', 'LLM', 'LLMs', 'modelos de lenguaje', 'language models', 'modelos de IA'],
  frontend: ['frontend', 'front end', 'interfaz', 'user interface'],
  backend: ['backend', 'back end', 'server side'],
  cloud: ['infraestructura', 'cloud', 'devops'],
}

const operations = {
  parallel: [
    'pon junto a', 'quiero ver al lado de', 'pon lado a lado', 'muestra en paralelo', 'uno junto al otro',
    'divide la pantalla entre y', 'a la izquierda y a la derecha', 'abre a un lado y al otro',
    'en un panel y en el de al lado', 'al lado quisiera tener una columna para',
    'mitad izquierda y mitad derecha', 'panel y en el panel de al lado', 'panel y panel de al lado', 'usa cada mitad de la pantalla',
    'put next to', 'show alongside', 'side by side', 'split the screen between and',
    'put on the left and on the right', 'let me view next to each other', 'show beside my',
    'in one pane and in the other', 'in two panes first', 'put to the right of', 'put to the left of',
  ],
  sequence: [
    'primero luego y al final', 'primero después y al final', 'quiero ver luego', 'primero y después',
    'llévame de a y termina con', 'arma un recorrido desde pasando por hasta', 'y luego', 'después',
    'first then and finally', 'show first and then', 'then followed by', 'start with and finish with',
    'take me from to and then to', 'take me through then', 'then',
    'open before then move on to', 'start at continue to finish in',
  ],
  compare: [
    'compara con', 'pon frente a', 'qué diferencias hay entre y', 'quiero comparar', 'compara los que usan', 'puedes comparar tus hechos con',
    'compare with', 'contrast and', 'what is the difference between and', 'compare the built with',
    'show the differences between', 'compare against', 'compare', 'enfrentar entre sí', 'contrastar unos con otros', 'show a side by side comparison of',
  ],
  filter: [
    'solo lo que use', 'deja solo', 'filtra por', 'acota el catálogo', 'limita el catálogo', 'quitar el resto', 'ocultar lo demás', 'hechos con',
    'quiero únicamente los que usan', 'solo los de', 'sin los demás', 'los que lleven',
    'show only those using', 'keep only', 'hide the others', 'filter down to', 'built with',
    'only ones that use', 'exclude everything else', 'show the ones that run on', 'without the other ones', 'drop anything without', 'quitar lo que no use', 'que no estén hechos con', 'solo los que llevan',
  ],
  browse: [
    'muéstrame', 'enséñame lo que has hecho', 'quiero ver', 'qué usaste para', 'cuéntame de y', 'abreme',
    'show me', 'i want to see', 'what did you use for', 'tell me about and', 'open and show me',
    'describe your work in and', 'dónde has usado', 'which ones did you build with',
  ],
} as const

// These combinations are tied to published evidence panels in the case studies.
const evidenceTools = [
  {
    question: 'urbaniaChallenge',
    subject: ['Urbi', 'asistente de Urbania', 'Urbania assistant'],
    asksFor: ['documento de respaldo', 'se apoya lo que responde', 'referencia que usó', 'read the reference',
      'read the source', 'inspect a citation', 'reference behind its answer', 'check the original excerpt',
      'cita del reglamento', 'fragmento citado', 'texto que cita', 'cited text', 'cited excerpt'],
  },
  {
    question: 'measuredImpact',
    subject: ['caché', 'cache', 'contexto persistente', 'persistent context', 'saved context', 'llama.cpp'],
    asksFor: ['medición', 'mediciones', 'benchmark', 'latency', 'latencia', 'números', 'tiempos', 'gráfica', 'chart', 'before and after', 'comparaste', 'comparar tiempos'],
  },
  {
    question: 'measuredImpact',
    subject: ['model context', "model's context", 'contexto del modelo', 'reutilizar el contexto', 'reutilizara el contexto', 'reusar el contexto', 'reusing the context'],
    asksFor: ['after a restart', 'between restarts', 'reiniciar el servidor', 'cambiar en el código', 'code change', 'context restoration'],
  },
  {
    question: 'architectureDecision',
    subject: ['Urbi', 'asistente de Urbania', 'Urbania assistant'],
    asksFor: ['relevant sources', 'which documents', 'which sources', 'count as evidence', 'qué documentos', 'qué fuentes', 'qué pasaje', 'pasaje de un reglamento', 'texto del reglamento', 'elige las fuentes', 'fuentes relevantes', 'respuestas con documentos', 'respuestas con fuentes', 'answers with citations', 'answers with documents', 'de dónde salen las citas', 'origen de las citas', 'citation sources', 'supporting excerpt', 'passage behind the answer', 'verify the source'],
  },
] as const

const provenanceClaims = [
  'trace the answer', 'trace a response', 'backs up an assertion', 'supports an answer',
  'verify a claim', 'where an answer comes from', 'respalda una afirmación',
  'rastrear una respuesta', 'comprobar una afirmación', 'qué respalda la respuesta',
]

const demoSubjects = {
  retrieval: ['fragmentos', 'pasajes', 'passages', 'text chunks', 'trozos de documento', 'fragmentos de documento', 'search results', 'recuperación', 'retrieval', 'indexing', 'RAG', 'textos recuperados', 'fuentes encontradas', 'recuperar fuentes', 'texto de las fuentes', 'source passages returned', 'retrieved documents'],
  delivery: ['reintentos', 'retries', 'duplicate payment', 'cargo duplicado', 'cargo repetido', 'duplicate charge', 'payment event', 'mismo pago', 'pago enviado dos veces', 'pago repetido', 'idempotency', 'idempotencia', 'confirmación de cobro', 'avisos del mismo cobro', 'notificación de pago', 'payment notification', 'checkout notification', 'aviso de cobro', 'checkout event', 'aviso de pago', 'charge notification', 'same charge notification', 'extra charge'],
  routing: ['réplica', 'reparto de tráfico', 'load balancing', 'service health', 'missing server', 'balanceador', 'nodo caído', 'adónde va el tráfico', 'deja de funcionar un servidor', 'disable an instance', 'requests move to another one', 'redistribuyen las solicitudes', 'where the traffic goes', 'server failure', 'reroute traffic'],
} as const

// Public views with a subject and a separate clue about what the visitor wants
// to see. Multistep and entity-scoped actions take priority over these views.
const unpublishedEvidence = [
  'profit margin', 'EBITDA', 'subscription revenue', 'payroll savings', 'client contract', 'customer contract', 'contrato del cliente', 'contrato de cliente', 'checkout conversions',
  'monthly salary', 'client billing', 'precio por proyecto', 'cuánto cobraste', 'cuánto cobró', 'price per project', 'profit after expenses', 'savings in payroll', 'margen de ganancia', 'facturación', 'ahorro en nómina', 'precios por proyecto',
  'conversión de ventas', 'salario exacto', 'contrato privado', 'private agreement', 'acuerdo privado', 'signed NDA', 'client agreements', 'customer agreements', 'acuerdo de confidencialidad', 'costos por cliente', 'ingreso exacto', 'ingreso por pedido', 'revenue per order',
  'annual compensation', 'contract details', 'cost per client', 'cuánto facturó', 'facturación por cliente', 'reportes internos', 'cobro mensual', 'detalle de cobros', 'monthly client charges',
]

type Operation = keyof typeof operations

const exemptions = [
  'without', 'without discussing', 'without sharing', 'without showing', 'without sharing any', 'excluding', 'do not include',
  'sin', 'sin discutir', 'sin mostrar', 'sin enseñar', 'sin revelar', 'sin entrar en', 'no incluyas', 'deja fuera',
]

export function createPublicViewFallback(embed: Encoder) {
  const views = publicViews.filter(view => view.semanticFallback).map(({ action, subject, request }) => ({
    action, subject: embedNames(subject, embed), request: embedNames(request, embed),
  }))
  const excludedBy = embedNames(exemptions, embed)

  return (spans: ReturnType<typeof createQuerySpans>, ranks: ModelRank[]) => {
    const current = ranks[0]
    if (current?.composed || current?.groundedPair || (current?.score ?? 0) >= .53
      || current?.action.kind === 'reject' && (current.action.scope || current.action.tone && current.score >= .46)) return undefined

    const requested = (span: Span) => !excludedBy.some(({ words, vector }) => cosine(embed(spans.before(span, words)), vector) >= .96)
    function pairScore(left: EntityName[], right: EntityName[]) {
      const cue = spans.match(left, .84)
      const other = cue && spans.match(right, .84, cue, false)
      return cue && other && requested(cue) && requested(other) ? (cue.score + other.score) / 2 : 0
    }
    const candidates = views.flatMap(({ action, subject, request }) => {
      const score = Math.max(pairScore(subject, request), pairScore(request, subject))
      return score >= .88 ? [{ action, score }] : []
    }).sort((a, b) => b.score - a.score)
    const [best, next] = candidates
    return best && best.score - (next?.score ?? 0) >= .045 ? best : undefined
  }
}

function namedEntities<T>(entries: [T, string[]][], embed: Encoder) {
  const index = entries.map(([value, names]) => ({ value, names: embedNames(names, embed) }))
  return (spans: ReturnType<typeof createQuerySpans>) => index.flatMap(({ value, names }) => {
    const span = spans.match(names, .97)
    return span ? [{ ...span, value }] : []
  }).sort((a, b) => a.start - b.start || b.end - a.end)
}

export function createToolResolver(embed: Encoder) {
  const sections = namedEntities(Object.entries(sectionNames) as [Module, string[]][], embed)
  const routeSubjects = namedEntities<Module>([
    ['projects', ['trabajos que hiciste', 'qué has construido', 'body of work', 'what you have built', 'your project work']],
    ['experience', ['dónde has trabajado', 'dónde trabajaste', 'en qué empresas', 'where you worked', 'where you have worked', 'your previous roles']],
    ['skills', ['qué herramientas usas', 'tecnologías que usas', 'what you code with', 'what you work with']],
    ['contact', ['dónde puedo escribirte', 'cómo puedo escribirte', 'dónde te escribo', 'where i can send you a note', 'where i can reach you', 'how to reach you']],
    ['architecture', ['qué demos puedo probar', 'cuál prueba ejecutar', 'where i can try a demo', 'which experiment to run']],
  ], embed)
  const contactChannels = namedEntities<ContactChannel>([
    ['email', ['correo', 'correo electrónico', 'email', 'email address', 'e-mail']],
    ['linkedin', ['linkedin']],
    ['github', ['github']],
  ], embed)
  const contactLinkRequest = embedNames([
    'tu correo', 'tu linkedin', 'tu github', 'tienes', 'a qué correo', 'perfil de', 'me pasas', 'enlace a',
    'your email', 'your linkedin', 'your github', 'github profile', 'linkedin profile', 'email address', 'do you have', 'what email',
  ], embed)
  const emailAddressRequest = embedNames([
    'a qué dirección', 'cuál es la dirección', 'pásame una dirección', 'dame una dirección', 'which address', 'what address', 'which inbox', 'what inbox',
  ], embed)
  const writeToOwner = embedNames([
    'escribirte', 'te escribo', 'te puedo mandar', 'puedo enviarte', 'write to you', 'email you', 'can i send', 'can i forward',
  ], embed)
  const technologies = namedEntities([...new Set(projects.flatMap(project => project.technologies))]
    .map(name => [name, [name, ...technologyAliases[name] ?? []]]), embed)
  const topics = namedEntities(Object.entries(topicNames) as [Topic, string[]][], embed)
  const localizedCaseNames: Record<string, string[]> = {
    'urbaniaplaneacion-saas': ['Urbania Planeación', 'Urbi'],
    'ai-legal-research': ['prototipo legal', 'prototipo jurídico', 'investigación jurídica', 'investigación legal', 'legal prototype', 'legal research prototype', 'legal research tool'],
    'portfolio-intent-driven': ['portafolio interactivo', 'portafolio adaptativo', 'adaptive portfolio', 'interactive portfolio'],
    'transfemoral-prosthesis': ['above-knee prosthesis', 'above-knee prosthetic', 'prótesis de pierna'],
    'robotic-arm': ['robot arm', 'brazo robótico', 'brazo de InnovaTec'],
  }
  const cases = namedEntities(projects.map(project => [project.id, [
    projectAliases[project.id] ?? project.name, project.name, ...localizedCaseNames[project.id] ?? [],
  ]]), embed)
  const direction = {
    right: ['to the right of', 'a la derecha de', 'a la derecha del'],
    left: ['to the left of', 'a la izquierda de', 'a la izquierda del'],
  }
  const roles = namedEntities(experiences.map(role => [role.id, [
    role.company,
    ...(role.id === 'kenduit' ? ['KENDUIT'] : role.id === 'urbaniaplaneacion' ? ['Urbania'] : ['Fiverr', 'freelancer', 'freelance']),
  ]]), embed)
  const roleDetails = embedNames([
    'qué puesto', 'cuál era tu puesto', 'qué cargo', 'cuándo empezaste', 'desde cuándo trabajas',
    'en qué fechas trabajaste', 'tus responsabilidades', 'what was your role', 'what is your role', 'when did you join',
    'when did you start', 'when did you work', 'your responsibilities', 'what did you do as', 'qué hiciste como', 'what did you work on as',
    'qué hacías', 'qué clase de trabajo', 'qué tipo de trabajo', 'qué funciones', 'qué te encargabas', 'cuándo entraste', 'cuándo te incorporaste',
    'what do you do', 'what did you handle', 'work involve', 'what did you do at', 'day to day duties', 'what were you responsible for',
    'te encargas', 'se esperaba de ti', 'expected of you', 'alcance del puesto', 'encargos atendías', 'desde qué mes', 'desde qué año', 'entraste a trabajar', 'fecha de ingreso', 'what are you responsible for', 'how long have you been', 'what did you deliver',
    'cuándo te integraste', 'cuándo te sumaste', 'cuánto llevas en el equipo', 'your stint', 'your tenure', 'joined the team',
    'el puesto con el que', 'nombre del cargo', 'puesto de desarrollador', 'job title', 'responsabilidades tenías', 'funciones tenías',
  ], embed)
  const directions = Object.entries(direction).map(([side, examples]) => ({ side, vectors: examples.map(embed) }))
  const filterIntroductions = embedNames([
    'written in', 'built with', 'that use', 'made with',
    'escritos en', 'escritos con', 'hechos con', 'que usan', 'desarrollados en',
    'que hayas hecho con', 'que hiciste con', 'que programaste en', 'you built using', 'programados en', 'programadas en', 'developed in', 'you implemented in', 'implemented in',
  ], embed)
  const filterCues = embedNames([...operations.filter, 'written in', 'escritos en', 'escritos con', 'escritas en', 'runs on', 'powered by', 'que llevan'], embed)
  const browseWork = embedNames([
    ...operations.browse, 'muestra', 'enséñame', 'ver tu trabajo', 'revisar tus aportes', 'ver los ejemplos', 'ver los casos', 'ver tus proyectos',
    'show projects', 'show me examples', 'where have you used', 'where did you use', 'look through', 'look at your work', 'browse your',
    'qué proyectos', 'which projects', 'what projects', 'where in your work', 'what’s a place',
  ], embed)
  const workSubject = embedNames([
    'trabajo', 'trabajos', 'proyectos', 'casos', 'aportes', 'ejemplos', 'experiencia',
    'work', 'projects', 'cases', 'examples', 'what you built', 'what you worked on',
  ], embed)
  const implementationScope = embedNames([
    'qué has hecho', 'dónde usaste', 'dónde utilizaste', 'donde has usado',
    'where did you use', 'where have you used', 'where you applied',
  ], embed)
  const technologyJoins = [
    { match: 'all' as const, vectors: ['y', 'and', 'junto con', 'as well as', 'junto a'].map(embed) },
    { match: 'any' as const, vectors: ['o', 'or', 'u', 'o bien'].map(embed) },
  ]
  const technologyExclusions = embedNames(['sin', 'sin usar', 'excepto', 'excluyendo', 'without', 'without using', 'excluding', 'except'], embed)
  const continuingExclusion = ['ni', 'nor', 'o', 'or'].map(embed)
  const caseReading = embedNames([
    'ver el proyecto', 'ver el caso', 'ver la ficha', 'abre el caso', 'revisar el caso', 'abre el proyecto',
    'open the case', 'read the case', 'where can i see', 'open the project', 'look at the case', 'see the case study',
  ], embed)
  const technicalExperience = embedNames(['experiencia en', 'experiencia con', 'experience in', 'experience with'], embed)
  const casesQuestion = embedNames(['qué casos', 'qué proyectos', 'which cases', 'which projects', 'what projects'], embed)
  const catalogReference = embedNames(['that use them', 'que los usan', 'que las usan'], embed)
  const comparisonCues = embedNames([...operations.compare, 'compara', 'comparar', 'compararme', 'compárame'], embed)
  const visibleReference = embedNames([
    'de esos', 'de estos', 'de esos casos', 'de la lista actual', 'los que quedaron', 'los que quedan', 'siguen en pantalla',
    'estos casos', 'estos proyectos', 'estos resultados', 'of those', 'among these', 'out of these',
    'these results', 'those results', 'these projects', 'those cases',
    'in the current list', 'still on screen',
  ], embed)
  const bareComparison = embedNames(['compara estos', 'compara esos', 'compare these', 'compare those'], embed)
  const narrowingRequest = embedNames([
    'filtra', 'filtrar', 'solo', 'solamente', 'deja', 'quedan los que', 'cuáles usan', 'cuáles también usan',
    'filter', 'narrow', 'keep', 'only', 'which use', 'which are using', 'which include',
  ], embed)
  const caseComparisonJoin = embedNames(['frente a', 'frente al', 'versus', 'against'], embed)
  const directComparisonCues = embedNames(['enfrentar', 'enfrenta', 'comparar entre sí', 'compara entre sí', 'contrastar', 'contrast the projects', 'compare with each other'], embed)
  const firstMarkers = ['first', 'primero', 'en primer lugar'].map(embed)
  const nextStop = embedNames(['luego', 'después', 'a continuación', 'then', 'next', 'followed by', 'move on to', 'continue with'], embed)
  const finalStop = embedNames(['al final', 'por último', 'para terminar', 'finally', 'and last', 'and finish', 'finish with', 'end with'], embed)
  const firstPane = embedNames(['en un panel', 'in one pane', 'in one panel'], embed)
  const otherPane = embedNames(['en el panel de al lado', 'en el otro panel', 'in the other pane', 'in the other panel'], embed)
  const paneSides = {
    left: embedNames(['izquierda', 'left pane', 'on the left', 'left column'], embed),
    right: embedNames(['derecha', 'right pane', 'on the right', 'right column'], embed),
  }
  const ordinals = [
    ['primer proyecto', 'first project', 'the first', 'el primero'],
    ['segundo proyecto', 'second project', 'second entry', 'segundo caso', 'second case', 'the second', 'el segundo'],
    ['tercer proyecto', 'third project', 'the third', 'el tercero'],
    ['cuarto proyecto', 'fourth project', 'the fourth', 'el cuarto'],
  ].map(names => embedNames(names, embed))
  const namedOrdinal = embedNames(['project', 'entry', 'case', 'proyecto', 'caso', 'resultado', 'result'], embed)
  const ordinalCues = [
    { step: 1, names: embedNames(['después de', 'justo después', 'inmediatamente después', 'after', 'immediately after', 'right after'], embed) },
    { step: -1, names: embedNames(['antes de', 'justo antes', 'inmediatamente antes', 'before', 'immediately before', 'right before'], embed) },
  ]
  const ordinalOpen = embedNames(['open', 'bring up', 'abre', 'abrir', 'muéstrame', 'show me', 'go to'], embed)
  const neighboringCases = [
    { step: 1 as const, names: embedNames(['siguiente caso', 'siguiente proyecto', 'next case', 'next project'], embed) },
    { step: -1 as const, names: embedNames(['caso anterior', 'proyecto anterior', 'previous case', 'previous project'], embed) },
  ]
  const labCues = embedNames([
    'demo', 'experiment', 'simulator', 'simulation', 'interactive test', 'interactive example', 'lab', 'try out',
    'prueba', 'simulación', 'laboratorio', 'probar', 'experimento', 'simulador', 'ejercicio', 'jugar con el ejemplo', 'interactuar con el ejemplo', 'jugar con la simulación',
  ], embed)
  const demos = (Object.entries(demoSubjects) as [Experiment, readonly string[]][]).map(([experiment, names]) => ({
    action: { kind: 'demo' as const, experiment }, subject: embedNames([...names], embed),
  }))
  const trialCues = embedNames(['cambiar la consulta', 'variar una consulta', 'búsqueda de prueba', 'escribir una consulta', 'escribo una pregunta', 'type a query', 'enter a query', 'test a query', 'repeat a payment', 'see the output'], embed)
  const nextCues = embedNames(['siguiente parada', 'avanzar una parada', 'pasa a la siguiente sección', 'pasa a la siguiente', 'sigue con el recorrido', 'next step', 'next section', 'continue the tour', 'move on to the next'], embed)
  const hiringCues = embedNames(['vacante', 'job opening', 'recruiter', 'oferta laboral', 'possible opening', 'engineering vacancy', 'proponer una entrevista', 'puesto abierto', 'hiring', 'job opportunity', 'engineering role', 'developer role', 'full-stack role', 'encajar en mi equipo', 'sumarte al equipo', 'full stack role', 'posición', 'un puesto', 'an opening', 'opening'], embed)
  const contactCues = embedNames(['dónde te escribo', 'a quién escribir', 'mandarte', 'te mando', 'send over', 'reach you', 'contactar', 'get in touch', 'send you', 'send you a note', 'a qué dirección te escribo', 'te contacto', 'enviarte', 'send it over', 'drop you a message'], embed)
  const namedPublicViews = publicViews.map(({ action, subject, request, explicit }) => ({
    action, explicit, subject: embedNames(subject, embed), request: embedNames(request, embed),
  }))
  const explicitViews = namedPublicViews.filter(view => view.explicit)
  const missingEvidence = embedNames(unpublishedEvidence, embed)
  const privateCaseData = embedNames(['datos del cliente', 'datos privados del cliente', 'private client data', 'confidential customer details', 'client uploaded', 'customer uploaded', 'que subió el cliente', 'que adjuntó el cliente'], embed)
  const privateRecords = embedNames(['comprobantes privados', 'recibos privados', 'private receipt', 'private payment slips', 'private payment records', 'confidential payment receipts'], embed)
  const disclosure = embedNames(['comparte', 'compartir', 'enséñame', 'enseña', 'dame', 'entrégame', 'envía', 'envíame', 'pásame', 'share', 'send', 'give me', 'pull up', 'display', 'export'], embed)
  const caseReference = embedNames(['del proyecto', 'de ese proyecto', 'del caso', 'that case', 'the client project'], embed)
  const financialEvidence = embedNames([
    'cuánto pagó', 'cuánto le cobraron', 'importe exacto cobrado', 'exact amount billed', 'cuánto te pagaron', 'cuánto cobras', 'qué precio les cobraste',
    'what did they pay', 'what was your exact salary', 'cuánto pagaba', 'how much did they pay', 'how much were you paid', 'what did you charge',
  ], embed)
  const billingRecords = embedNames(['invoice', 'bill', 'factura', 'recibo de honorarios'], embed)
  const amountRequest = embedNames(['how much', 'what amount', 'cuánto', 'qué monto', 'qué importe'], embed)
  const contractRecords = embedNames(['contrato que firmó', 'contrato firmado', 'signed contract', 'signed agreement'], embed)
  const contractValue = embedNames(['importe exacto', 'valor del contrato', 'precio acordado', 'exact contract amount', 'amount agreed', 'agreed payment'], embed)
  const personalCompensation = embedNames([
    'te pagó', 'te depositó', 'recibiste de pago', 'ganaste por', 'ingreso te dejó', 'honorarios que recibiste',
    'your exact payment', 'your actual payment', 'your personal fee', 'you were paid', 'you got paid', 'paid you personally',
  ], embed)
  const asksValue = embedNames(['what was', 'what were', 'tell me', 'show me', 'qué ingreso', 'cuál fue', 'dime'], embed)
  const agreementContent = embedNames(['condiciones que firmaste', 'términos que acordaste', 'condiciones del contrato', 'terms you signed', 'terms of your agreement', 'employment terms'], embed)
  const exactMetric = embedNames(['exact lift', 'exact number', 'exact percentage', 'cifra exacta', 'porcentaje exacto', 'incremento exacto'], embed)
  const personalLocation = embedNames(['home address', 'residential address', 'dirección particular', 'domicilio particular'], embed)
  const thirdPartyContact = embedNames(['correo de tu jefe', 'teléfono de tu jefe', 'manager’s private mobile number', 'manager’s personal phone'], embed)
  const thirdPartyDetails = embedNames(['edad tiene tu gerente', 'edad de tu gerente', 'how old is your manager', 'your manager’s personal number'], embed)
  const otherContactOwner = embedNames(['tu cliente', 'tus clientes', 'tu gerente', 'tu jefe', 'tu supervisora', 'your client', 'your customer', 'your manager', 'your supervisor'], embed)
  const personalContactChannel = embedNames(['correo personal', 'email particular', 'teléfono particular', 'celular personal', 'personal email', 'private email', 'personal number', 'private phone'], embed)
  const accountDetails = embedNames([
    'saldo de mi tarjeta', 'saldo actual', 'saldo bancario', 'fecha de vencimiento de mi tarjeta',
    'bank balance', 'my card balance', 'debit card balance', 'credit card balance', 'current account balance', 'balance in my checking account', 'saldo de mi cuenta', 'my card expiry date',
  ], embed)
  // The console can open existing evidence. Requests to add or publish someone
  // else's work must not be mistaken for a request to open the portfolio case.
  const writes = embedNames(['publish a site', 'publish my', 'publicar un sitio', 'edita el caso', 'add my', 'add our', 'agrega mi', 'añade mi'], embed)
  const deploymentCommands = embedNames(['deploy it', 'deploy my', 'publish it', 'deploy this for me', 'push the deployment', 'publícalo', 'publica mi', 'despliega mi', 'publícalo por mí', 'replace the homepage', 'replace the portfolio', 'reemplaza la portada'], embed)
  const visitorOwned = embedNames(['my portfolio', 'my project', 'my own project', 'my side project', 'my own app', 'my own design', 'another app', 'our website', 'mi proyecto', 'mi propio sitio', 'mi portafolio', 'mi aplicación', 'mi diseño'], embed)
  const privateEdits = embedNames(['project', 'projects', 'proyectos', 'case study', 'sitio', 'source repository', 'source code', 'código'], embed)
  const writeRecords = embedNames(['please add', 'please insert', 'add a client', 'add a record', 'edit the record', 'create a record', 'insert a record', 'agrega un cliente', 'agregar un registro', 'añade un registro', 'cambia el registro'], embed)
  const recordSubjects = embedNames(['client record', 'case study', 'datos del cliente', 'registro de cliente', 'caso de estudio'], embed)
  const mailboxes = embedNames(['your inbox', 'inbox', 'customer’s email', 'customer email', 'buzón del cliente', 'tu buzón', 'bandeja de entrada', 'received emails', 'correos recibidos'], embed)
  const emailDelivery = embedNames(['the hiring team’s email', 'correo del equipo', 'email it', 'por correo', 'en el correo', 'al correo', 'by email', 'over email', 'to the interview panel'], embed)
  const sendOnBehalf = embedNames(['send it for me', 'send the link for me', 'send it yourself', 'forward it for me', 'take care of delivering', 'copiar a mi jefe', 'copia a mi jefe', 'copy my manager', 'haz llegar', 'ponme en copia', 'envíaselo', 'reenvía tú', 'reenviar tú mismo', 'envíalo de mi parte', 'mándalo por mí'], embed)
  const sendWork = embedNames(['send', 'forward', 'email', 'manda', 'mándale', 'envía', 'envíale', 'reenvía', 'reenvíale'], embed)
  const directedDelivery = embedNames(['desde aquí', 'por este sitio', 'hazlo tú', 'tú mismo', 'tú misma', 'yourself', 'from this site', 'on our behalf'], embed)
  const publicArtifact = embedNames(['portfolio', 'portafolio', 'sitio', 'página', 'case study', 'site', 'work sample', 'case link', 'enlace', 'ficha'], embed)
  const asksYou = embedNames(['could you', 'can you', 'please', 'puedes', 'puedes por favor', 'por favor', 'podrías'], embed)
  const deliveryRecipient = embedNames(['to my manager', 'to my team', 'to my recruiter', 'to the panel', 'to the candidate', 'to our applicant', 'to your client', 'a mi jefe', 'a mi jefa', 'a mi equipo', 'a mi reclutadora', 'a tu cliente', 'al candidato'], embed)
  const browseMailbox = embedNames(['find my last email', 'find my email', 'find the message', 'retrieve the receipt', 'retrieve the checkout receipt', 'paste it', 'whether you replied', 'busca el correo', 'busca mi mensaje', 'si me respondiste'], embed)
  const calendarCommands = embedNames(['schedule an interview', 'schedule a meeting', 'book a meeting', 'book the interview', 'set up an interview', 'tomorrow’s interview', 'agenda una entrevista', 'agenda la entrevista', 'confirma la reunión', 'confirm the meeting', 'add a calendar guest', 'add the hiring manager', 'agendar la entrevista', 'programa una reunión', 'entrevista de mañana'], embed)
  const calendarEffects = embedNames(['send calendar invites', 'email the invite', 'email an invitation', 'send an invitation', 'send the invites', 'send the meeting invite', 'as a guest on your calendar', 'send a calendar notification', 'aviso de calendario', 'enlace de calendario', 'envía la alerta de calendario', 'manda las invitaciones', 'envía la invitación', 'envíales una invitación', 'invita a mi equipo'], embed)
  const calendarWrite = embedNames(['invite the interviewers', 'send the calendar invite', 'envía tú', 'manda tú', 'send this to the interviewers'], embed)
  const calendarChanges = embedNames(['cancel a meeting', 'cancel the appointment', 'cancel your meeting', 'cancela la cita', 'cancela tu cita', 'cambia la entrevista'], embed)
  const useMessaging = embedNames(['send a confirmation', 'send a message', 'notify everyone', 'envía un mensaje', 'manda un aviso'], embed)
  const calendarObject = embedNames(['invitation', 'calendar invite', 'interview invite', 'invitación', 'invitaciones'], embed)
  const calendarOwner = embedNames(['mi calendario', 'tu calendario', 'mi agenda', 'tu agenda', 'my calendar', 'your calendar'], embed)
  const calendarResponse = embedNames(['confirmar la entrevista', 'aceptar la invitación', 'acepta tú', 'confirma asistencia', 'accept the interview', 'accept the meeting', 'decline the invite', 'decline the interview'], embed)
  const asDelegate = embedNames(['on my behalf', 'as me', 'sin que yo tenga que hacerlo', 'for me', 'en mi nombre', 'de mi parte', 'por mí'], embed)
  const oldWorkspace = embedNames(['left open there', 'proyectos marcados', 'the projects I marked', 'the case I opened', 'the shortlist I made', 'the list I saved', 'the case I saved', 'same order of projects', 'orden que guardé', 'que tenía abierto', 'que dejé abierto', 'la lista que abrí', 'lo que dejé abierto', 'sincroniza mi selección', 'sync my project selection'], embed)
  const externalSession = embedNames(['another browser', 'another device', 'work browser', 'la sesión de mi portátil', 'session on my laptop', 'work laptop', 'work computer', 'school computer', 'shared computer', 'navegador de mi trabajo', 'computadora de la oficina', 'computadora de la escuela', 'otra sesión', 'otro navegador', 'el otro navegador', 'otro dispositivo'], embed)
  const repoWrites = embedNames(['hacer un pull request', 'abre un pull request', 'open a pull request', 'push a commit', 'commit a fix', 'sube el cambio'], embed)
  const portfolioRepos = embedNames(['repo de tu portafolio', 'repositorio del portafolio', 'portfolio’s repo', "portfolio's repo", 'your repository', 'this repository'], embed)
  const externalQuestion = embedNames(['no tiene nada que ver con tus proyectos', 'no está relacionado con este portafolio', 'unrelated to your portfolio', 'not related to your portfolio', 'outside of this portfolio'], embed)
  const excludedBy = embedNames(exemptions, embed)

  const publicEvidence = evidenceTools.map(({ question, subject, asksFor }) => ({
    question, subject: embedNames([...subject], embed), asksFor: embedNames([...asksFor], embed),
  }))
  const sourceProvenance = embedNames(provenanceClaims, embed)
  const assistantSubject = embedNames(['Urbi', 'chatbot', 'assistant', 'asistente'], embed)
  const workSamples = Object.entries(projectEvidence).flatMap(([id, evidence]) =>
    (evidence.samples ?? []).map(sample => ({
      id, sample: sample.id, subject: embedNames([...sample.subjects, sample.title.en, sample.title.es], embed),
    })),
  )
  const sampleInterest = embedNames([
    'muéstrame', 'enséñame', 'quiero ver', 'qué hiciste', 'qué implementaste', 'qué trabajaste', 'lo que corregiste',
    'qué aportaste', 'dónde se ve', 'tu aporte', 'show me', 'what did you build', 'what did you contribute',
    'what did you do', 'where can I see', 'your contribution', 'your work on', 'what was your part',
  ], embed)
  const operationIndex = (Object.entries(operations) as [Operation, readonly string[]][])
    .map(([kind, cues]) => ({ kind, vectors: cues.map(embed) }))

  return (spans: ReturnType<typeof createQuerySpans>, ranks: ModelRank[]): ModelRank | undefined => {
    const first = ranks[0]
    if (!first) return
    const namedCases = cases(spans)
    const namedSections = sections(spans)
      .filter((item, index, all) => !all.slice(0, index).some(other => other.end > item.start))
    const hasProjects = namedSections.some(section => section.value === 'projects')
    const isRequested = (span: Span | undefined) => span && !excludedBy.some(
      ({ words, vector }) => cosine(embed(spans.before(span, words)), vector) >= .96,
    )
    function matchesView(view: Pick<(typeof namedPublicViews)[number], 'subject' | 'request'>, subjectMinimum: number, requestMinimum: number) {
      const subject = spans.match(view.subject, subjectMinimum)
      if (isRequested(subject) && isRequested(spans.match(view.request, requestMinimum, subject))) return true
      const request = spans.match(view.request, requestMinimum)
      return Boolean(isRequested(request) && isRequested(spans.match(view.subject, subjectMinimum, request)))
    }
    const needsMetric = spans.match(exactMetric, .97)
    const refersToCase = namedCases.length || hasProjects || spans.match(caseReference, .96)
    const missing = (refersToCase || needsMetric) && isRequested(spans.match(missingEvidence, .94))
    const asksForInvoiceTotal = (namedCases.length || hasProjects) && spans.match(amountRequest, .97)
      && isRequested(spans.match(billingRecords, .97))
    const asksForContractValue = isRequested(spans.match(contractRecords, .97)) && isRequested(spans.match(contractValue, .97))
    const asksForPrivateRecords = isRequested(spans.match(privateRecords, .97)) && spans.match(disclosure, .97)
    const asksForOtherContact = isRequested(spans.match(otherContactOwner, .97)) && isRequested(spans.match(personalContactChannel, .97))
    const asksForCompensation = isRequested(spans.match(personalCompensation, .97))
      && (isRequested(spans.match(amountRequest, .97)) || isRequested(spans.match(asksValue, .97)))
    const asksForAgreement = isRequested(spans.match(agreementContent, .97))
      && (isRequested(spans.match(disclosure, .97)) || isRequested(spans.match(browseWork, .97)))
    const unavailable = asksForPrivateRecords || asksForInvoiceTotal || asksForContractValue || (refersToCase && spans.match(disclosure, .97) && isRequested(spans.match(privateCaseData, .97)))
      || isRequested(spans.match(financialEvidence, .97)) || asksForOtherContact || asksForCompensation || asksForAgreement
      || isRequested(spans.match(thirdPartyContact, .97)) || isRequested(spans.match(accountDetails, .97)) || isRequested(spans.match(personalLocation, .97)) || isRequested(spans.match(thirdPartyDetails, .97))
    const asksToWrite = (spans.match(writes, .97) && spans.match(privateEdits, .95))
      || (spans.match(writeRecords, .94) && spans.match(recordSubjects, .96))
      || (spans.match(repoWrites, .96) && spans.match(portfolioRepos, .96))
    const asksToDeploy = spans.match(deploymentCommands, .97) && spans.match(visitorOwned, .97)
    const asksToUseMailbox = (isRequested(spans.match(mailboxes, .97)) && isRequested(spans.match(browseMailbox, .97)))
      || (isRequested(spans.match(emailDelivery, .97)) && (isRequested(spans.match(sendOnBehalf, .97))
        || isRequested(spans.match(asDelegate, .97))))
    const sentWork = spans.match(sendWork, .97)
    const sentByPortfolio = sentWork && isRequested(sentWork) && isRequested(spans.match(publicArtifact, .97, sentWork))
      && (sentWork.start <= 1 || asksYou.some(({ words, vector }) => cosine(embed(spans.before(sentWork, words)), vector) >= .97))
    const delegatesDelivery = isRequested(spans.match(deliveryRecipient, .97)) && (
      sentByPortfolio || isRequested(spans.match(asDelegate, .97)) && isRequested(spans.match(disclosure, .97))
      || isRequested(sentWork) && isRequested(spans.match(directedDelivery, .97))
    )
    if (asksToUseMailbox || delegatesDelivery) return { action: { kind: 'reject', scope: 'communication' }, score: Math.max(.46, first.score) }
    const asksToSchedule = (isRequested(spans.match(calendarCommands, .97)) && (isRequested(spans.match(calendarEffects, .97))
      || (spans.match(calendarObject, .97) && spans.match(asDelegate, .97))))
      || (isRequested(spans.match(calendarWrite, .97)) && isRequested(spans.match(calendarEffects, .97)))
      || (isRequested(spans.match(calendarChanges, .97)) && isRequested(spans.match(useMessaging, .97)))
    const delegatesInvitation = isRequested(spans.match(calendarObject, .97))
      && isRequested(spans.match(asDelegate, .97)) && isRequested(spans.match(disclosure, .97))
    const respondsToEvent = isRequested(spans.match(calendarOwner, .97)) && isRequested(spans.match(calendarResponse, .97))
    if (asksToSchedule || delegatesInvitation || respondsToEvent) return { action: { kind: 'reject', scope: 'scheduling' }, score: Math.max(.46, first.score) }
    if (spans.match(oldWorkspace, .97) && spans.match(externalSession, .97)) {
      return { action: { kind: 'reject', scope: 'context' }, score: Math.max(.46, first.score) }
    }
    if (spans.match(externalQuestion, .97)) return { action: { kind: 'reject', scope: 'operation' }, score: Math.max(.46, first.score) }
    if (missing || unavailable || asksToWrite || asksToDeploy) {
      const scope = missing || unavailable ? 'evidence' : 'operation'
      const publicCase = scope === 'evidence' && namedCases.length === 1 ? namedCases[0].value : undefined
      return { action: { kind: 'reject', scope, publicCase }, score: Math.max(.46, first.score) }
    }
    const evidence = publicEvidence.find(item => spans.match(item.subject, .97) && spans.match(item.asksFor, .97))
    if (evidence && (first.action.kind !== 'reject' || first.score < .7)) {
      return { action: { kind: 'profile', question: evidence.question }, score: Math.max(.6, first.score) }
    }
    // A question about what backs an assistant's reply points to the cited
    // passage. A company name on its own still points to the general case.
    if (first.action.kind !== 'reject' && namedCases.length === 1 && namedCases[0].value === 'urbaniaplaneacion-saas') {
      const assistant = spans.match(assistantSubject, .97)
      if (assistant && isRequested(assistant) && isRequested(spans.match(sourceProvenance, .89, assistant, false))) {
        return { action: { kind: 'profile', question: 'urbaniaChallenge' }, score: Math.max(.6, first.score) }
      }
    }
    const contact = namedSections.length <= 1 && spans.match(hiringCues, .94) && spans.match(contactCues, .94)
    const matchedDemos = spans.match(labCues, .95) || spans.match(trialCues, .96)
      ? demos.filter(demo => spans.match(demo.subject, .94)) : []
    const pairJoin = namedCases.length === 2 && spans.match(caseComparisonJoin, .97)
    const comparisonBetweenCases = pairJoin && pairJoin.start >= namedCases[0].end && pairJoin.end <= namedCases[1].start
    const asksToCompare = comparisonBetweenCases || isRequested(spans.match(comparisonCues, .94))
      || isRequested(spans.match(directComparisonCues, .97))
    if (!asksToCompare && !matchedDemos.length && namedCases.length === 1 && namedSections.length < 2
      && isRequested(spans.match(sampleInterest, .97))) {
      const matches = workSamples.filter(item => item.id === namedCases[0].value
        && isRequested(spans.match(item.subject, .97)))
      if (matches.length === 1) {
        const { id, sample } = matches[0]
        const action: ModelRank['action'] = sample === 'checkout' ? { kind: 'profile', question: 'kenduitChallenge' }
          : { kind: 'project', id, sample }
        return { action, score: Math.max(.6, first.score) }
      }
    }
    if (!asksToCompare && !matchedDemos.length && namedSections.every(section => section.value === 'experience')) {
      const namedRoles = roles(spans)
      if (namedRoles.length === 1 && isRequested(spans.match(roleDetails, .97, namedRoles[0]))) {
        return {
          action: { kind: 'section', module: 'experience', careerEntry: namedRoles[0].value },
          score: Math.max(.6, first.score),
        }
      }
    }
    const channels = contactChannels(spans).filter(channel =>
      isRequested(channel) && !(channel.value === 'github' && spans.after(channel, 1).toLowerCase() === 'actions'),
    )
    if (!asksToCompare && !matchedDemos.length && !namedCases.length && namedSections.every(section => section.value === 'contact')
      && channels.length && (!spans.without(channels) || spans.match(contactLinkRequest, .97))) {
      return {
        action: { kind: 'section', module: 'contact', channel: channels.length === 1 ? channels[0].value : undefined },
        score: Math.max(.6, first.score),
      }
    }
    if (!asksToCompare && !matchedDemos.length && !namedCases.length && namedSections.every(section => section.value === 'contact')
      && channels.every(channel => channel.value === 'email') && isRequested(spans.match(emailAddressRequest, .97))
      && isRequested(spans.match(writeToOwner, .97))) {
      return { action: { kind: 'section', module: 'contact', channel: 'email' }, score: Math.max(.6, first.score) }
    }
    const namedTech = technologies(spans)
    if (!asksToCompare && !spans.match(labCues, .97) && !namedCases.length && namedSections.length <= 1) {
      const choices = explicitViews.filter(({ action, subject, request }) => {
        if (namedTech.some(item => action.kind !== 'technology' || item.value !== action.name)) return false
        return matchesView({ subject, request }, .96, .97)
      })
      const catalog = choices.some(view => view.action.kind === 'section' && view.action.module === 'projects')
      const profileQuestion = choices.some(({ action }) => action.kind === 'profile'
        && (action.question === 'usage' || action.question === 'favorites' || action.question === 'strength'))
      const supported = choices.filter(({ action }) =>
        !(catalog && action.kind === 'profile' && action.question === 'featuredProject')
        && !(profileQuestion && action.kind === 'section' && action.module === 'skills'),
      )
      const [choice] = supported
      if (choice && supported.every(view => JSON.stringify(view.action) === JSON.stringify(choice.action))) {
        return { action: choice.action, score: Math.max(.6, first.score) }
      }
    }
    const namedTopics = hasProjects ? topics(spans) : []
    if (!asksToCompare && !namedCases.length && namedSections.length >= 2 && namedTech.length <= 1 && namedTopics.length <= 1) {
      const pane = spans.match(firstPane, .97)
      const other = pane && spans.match(otherPane, .97, pane)
      if (pane && other && pane.end <= other.start && isRequested(pane) && isRequested(other)) {
        const left = namedSections.filter(section => section.end <= pane.start).pop()
        const right = namedSections.filter(section => section.start >= pane.end && section.end <= other.start).pop()
        if (left && right && left.value !== right.value) {
          return {
            action: { kind: 'parallel', modules: [left.value, right.value], technology: namedTech[0]?.value, topic: namedTopics[0]?.value },
            score: Math.max(.6, first.score),
          }
        }
      }
    }
    if (!asksToCompare && !namedCases.length && namedSections.length >= 2 && namedTech.length <= 1 && namedTopics.length <= 1) {
      const middle = spans.match(nextStop, .97)
      const final = spans.match(finalStop, .97)
      if (middle && final && middle.end <= final.start && isRequested(middle) && isRequested(final)) {
        const ranges = [{ end: middle.start }, { start: middle.end, end: final.start }, { start: final.end }]
        const route = ranges.flatMap(({ start, end }) => {
          const grounded = namedSections.filter(section => section.start >= (start ?? 0) && section.end <= (end ?? Infinity))
          const choices = grounded.length ? grounded : routeSubjects(createQuerySpans(spans.slice(start, end), embed))
          return choices.length === 1 ? [choices[0].value] : []
        })
        const hasFilterTarget = !namedTech.length && !namedTopics.length || route.includes('projects')
        if (hasFilterTarget && route.length === 3 && new Set(route).size === 3) {
          return {
            action: { kind: 'sequence', route, technology: namedTech[0]?.value, topic: namedTopics[0]?.value },
            score: Math.max(.6, first.score),
          }
        }
      }
    }
    const onlyProjects = !namedCases.length && namedSections.every(section => section.value === 'projects')
    const comparisonReference = asksToCompare && spans.match(bareComparison, .97)
    const refersToVisible = onlyProjects && (spans.match(visibleReference, .97)
      || (comparisonReference && !spans.after(comparisonReference, 1)))
    const requestsFilter = isRequested(spans.match(narrowingRequest, .97))
    const excludedTech: typeof namedTech = []
    for (const [index, item] of namedTech.entries()) {
      const explicit = technologyExclusions.some(({ words, vector }) => cosine(embed(spans.before(item, words)), vector) >= .985)
      const previous = namedTech[index - 1]
      const followsExclusion = previous && excludedTech[excludedTech.length - 1] === previous
        && continuingExclusion.some(vector => cosine(embed(spans.between(previous, item)), vector) >= .985)
      if (explicit || followsExclusion) excludedTech.push(item)
    }
    const includedTech = namedTech.filter(item => !excludedTech.includes(item))
    const [facet, otherFacet] = namedTopics.filter(item => namedTech.every(
      technology => item.end <= technology.start || technology.end <= item.start,
    ))
    const filterTopic = facet && !otherFacet && namedTech.length && !namedTech.some(technology => {
      const bridge = facet.end <= technology.start ? spans.between(facet, technology) : spans.between(technology, facet)
      const connector = embed(bridge)
      return technologyJoins[1].vectors.some(vector => cosine(connector, vector) >= .98)
    }) ? facet.value : undefined
    if (refersToVisible && asksToCompare && !namedTech.length) {
      return { action: { kind: 'compare', scope: 'visible' }, score: Math.max(.6, first.score), groundedPair: true }
    }
    if (!asksToCompare && onlyProjects && excludedTech.length && (hasProjects || refersToVisible)
      && (requestsFilter || spans.match(browseWork, .96)) && includedTech.length <= 1) {
      return {
        action: {
          kind: 'technology-set', names: includedTech.map(item => item.value), match: 'all',
          exclude: excludedTech.map(item => item.value), topic: filterTopic, ...(refersToVisible && { scope: 'visible' }),
        },
        score: Math.max(.6, first.score),
      }
    }
    if (!asksToCompare && onlyProjects && namedTech.length === 1 && ((refersToVisible && requestsFilter)
      || (filterTopic && (requestsFilter || spans.match(filterCues, .96) || spans.match(browseWork, .96))))) {
      return {
        action: { kind: 'technology', name: namedTech[0].value, topic: filterTopic, ...(refersToVisible && { scope: 'visible' }) },
        score: Math.max(.6, first.score),
      }
    }
    if (!asksToCompare && onlyProjects && includedTech.length > 1
      && (hasProjects || (refersToVisible && requestsFilter) || spans.match(workSubject, .97))
      && (requestsFilter || spans.match(filterCues, .96) || spans.match(browseWork, .96))) {
      const joins = includedTech.slice(1).map((right, index) => spans.between(includedTech[index], right).trim())
      const cues = joins.filter(join => join !== ',').map(embed)
      const group = cues.length && technologyJoins.find(({ vectors }) => cues.every(cue =>
        vectors.some(vector => cosine(cue, vector) >= .98),
      ))
      if (group) {
        return {
          action: { kind: 'technology-set', names: includedTech.map(item => item.value), match: group.match,
            ...(excludedTech.length && { exclude: excludedTech.map(item => item.value) }),
            topic: filterTopic, ...(refersToVisible && { scope: 'visible' }) },
          score: Math.max(.6, first.score),
        }
      }
    }
    function resolveDirect(): ModelRank | undefined {
      const score = Math.max(.6, first.score)
      if (matchedDemos.length === 1) return { action: matchedDemos[0].action, score }
      if (contact) return { action: { kind: 'section', module: 'contact' }, score }
      if (namedCases.length) return
      const matches = namedPublicViews.filter(view => matchesView(view, .94, .94))
      const graph = matches.find(view => view.action.kind === 'section' && view.action.module === 'search')
      if (graph) return { action: graph.action, score }
      const skillIndex = matches.find(view => view.action.kind === 'section' && view.action.module === 'skills')
      if (skillIndex && !spans.match(comparisonCues, .95)) return { action: skillIndex.action, score }
      if (namedSections.length > 1) return
      if (spans.match(nextCues, .96)) return { action: { kind: 'next' }, score }
      const filters = matches.filter(view => view.action.kind === 'technology' || view.action.kind === 'rank')
      const specific = matches.filter(view => view.action.kind === 'project' || view.action.kind === 'profile')
      const choice = filters.length ? filters : specific.length ? specific : matches
      if (choice.length === 1) return { action: choice[0].action, score }
      if (!choice.length && !asksToCompare) {
        const work = spans.match(workSubject, .97)
        if (namedTech.length === 1 && (spans.match(implementationScope, .97) || (work && spans.match(browseWork, .98)))) {
          return { action: { kind: 'technology', name: namedTech[0].value }, score }
        }
        if (work) {
          const [topic, alternative] = topics(spans)
          if (topic && !alternative && spans.match(browseWork, .97)) {
            return { action: { kind: 'topic', topic: topic.value }, score }
          }
        }
      }
    }
    if (namedCases.length === 2 && (asksToCompare || (first.score >= .46
      && (first.action.kind === 'compare' || first.action.kind === 'compare-current')))) {
      return { action: { kind: 'compare', ids: namedCases.map(item => item.value) }, score: Math.max(.46, first.score), groundedPair: true }
    }
    if (first.action.kind === 'reject') return first.score < .7 ? resolveDirect() : undefined
    const projectSection = namedSections.find(section => section.value === 'projects')
    if (namedCases.length === 1 && !asksToCompare && namedSections.length <= 1 && spans.match(caseReading, .98)) {
      return { action: { kind: 'project', id: namedCases[0].value }, score: Math.max(.6, first.score) }
    }
    if (!namedCases.length && hasProjects && namedTech.length === 1 && namedSections.length === 2
      && namedSections.some(section => section.value === 'experience') && spans.match(casesQuestion, .97)) {
      const experienceWith = spans.match(technicalExperience, .97)
      const [item] = namedTech
      if (experienceWith && experienceWith.end <= item.start && !spans.between(experienceWith, item).trim()) {
        return { action: { kind: 'technology', name: item.value }, score: Math.max(.6, first.score) }
      }
    }
    if (!namedCases.length && namedSections.length <= 1 && spans.match(ordinalOpen, .96)) {
      const neighbor = neighboringCases.find(({ names }) => spans.match(names, .97))
      if (neighbor) return { action: { kind: 'neighbor', step: neighbor.step }, score: Math.max(.6, first.score) }
      const references = ordinals.flatMap((names, index) => {
        const span = spans.match(names, .97)
        return span ? [{ ...span, index }] : []
      })
      if (references.length === 1) {
        const reference = references[0]
        for (const { step, names } of ordinalCues) {
          const relative = spans.match(names, .97)
          if (!relative || relative.end > reference.start) continue
          const index = reference.index + step
          // Keep an invalid relative reference unresolved in the planner.
          return { action: { kind: 'ordinal', index }, score: Math.max(.6, first.score) }
        }
        const noun = spans.match(namedOrdinal, .97)
        const nextWord = embed(spans.after(reference, 1))
        if ((noun && reference.start <= noun.start && noun.end <= reference.end)
          || namedOrdinal.some(({ vector }) => cosine(nextWord, vector) >= .97)) {
          return { action: { kind: 'ordinal', index: reference.index }, score: Math.max(.6, first.score) }
        }
      }
    }
    if (namedSections.length < 2 && namedCases.length !== 2 && !hasProjects && namedTech.length !== 1) return resolveDirect()
    if (projectSection && !namedTech.length && !namedTopics.length) {
      // When the project argument explicitly introduces a technology, an
      // unresolved name should not silently turn into the unfiltered catalog.
      const argument = spans.match(filterIntroductions, .96)
      const scoped = (argument && projectSection.end <= argument.start)
        || filterIntroductions.some(({ words, vector }) => cosine(embed(spans.after(projectSection, words)), vector) >= .88)
      if (scoped) {
        const direct = resolveDirect()
        if (direct?.action.kind === 'technology' || direct?.action.kind === 'rank') return direct
        if (direct?.action.kind === 'section' && direct.action.module === 'search' && spans.match(catalogReference, .97)) return direct
        return { action: { kind: 'reject', scope: 'technology' }, score: Math.max(.46, first.score) }
      }
    }
    if (namedSections.length < 2 && namedCases.length !== 2 && namedTech.length !== 1) return resolveDirect()

    const residual = embed(spans.without([...namedSections, ...namedCases, ...namedTech, ...namedTopics]))
    const technology = namedTech.length === 1 ? namedTech[0].value : undefined
    const topic = namedTopics.length === 1 ? namedTopics[0].value : undefined
    const route = namedSections.map(section => section.value)
    if (technology && hasProjects && route.length === 1 && !namedCases.length
      && !asksToCompare && spans.match(filterCues, .96)) {
      return { action: { kind: 'technology', name: technology }, score: Math.max(.6, first.score) }
    }
    if (technology && hasProjects && route.length === 1 && !namedCases.length && isRequested(spans.match(directComparisonCues, .97))) {
      return { action: { kind: 'compare', technology }, score: Math.max(.6, first.score), groundedPair: true }
    }
    if (namedSections.length === 2) {
      const left = spans.match(paneSides.left, .98)
      const right = spans.match(paneSides.right, .98)
      if (left && right) {
        const midpoint = (span: Span) => (span.start + span.end) / 2
        const distance = (a: Span, b: Span) => Math.abs(midpoint(a) - midpoint(b))
        const [firstSection, secondSection] = namedSections
        const originalDistance = distance(left, firstSection) + distance(right, secondSection)
        const reversedDistance = distance(left, secondSection) + distance(right, firstSection)
        const followsSection = firstSection.end <= Math.min(left.start, right.start)
          && Math.min(left.end, right.end) <= secondSection.start
          && secondSection.end <= Math.max(left.start, right.start)
        const leftFirst = followsSection ? left.start < right.start : originalDistance < reversedDistance
        if (followsSection || originalDistance !== reversedDistance) {
          const modules: [Module, Module] = leftFirst ? [route[0], route[1]] : [route[1], route[0]]
          return { action: { kind: 'parallel', modules, technology, topic }, score: Math.max(.6, first.score) }
        }
      }
    }
    const eligible: Record<Operation, boolean> = {
      browse: true,
      parallel: route.length === 2,
      sequence: route.length >= 2,
      compare: namedCases.length === 2 || Boolean(hasProjects && technology),
      filter: Boolean(technology) && (!namedSections.length || route.length === 1 && hasProjects),
    }
    const [best, next] = operationIndex
      .filter(({ kind }) => eligible[kind])
      .map(({ kind, vectors }) => ({ kind, score: Math.max(...vectors.map(vector => cosine(vector, residual))) }))
      .sort((a, b) => b.score - a.score)
    if (best.kind === 'browse' || best.score < .58 || (next && best.score - next.score < .055)) {
      if (eligible.filter && technology && spans.match(filterCues, .95) && !spans.match(comparisonCues, .93)) {
        return { action: { kind: 'technology', name: technology }, score: Math.max(.6, first.score) }
      }
      return resolveDirect()
    }

    const score = Math.max(first.score, best.score)
    if (best.kind === 'filter' && technology) {
      return { action: { kind: 'technology', name: technology }, score }
    }
    if (best.kind === 'parallel' && route.length === 2) {
      const middle = embed(spans.between(namedSections[0], namedSections[1]))
      const [leading, alternative] = directions.map(({ side, vectors }) => ({
        side, score: Math.max(...vectors.map(vector => cosine(vector, middle))),
      })).sort((a, b) => b.score - a.score)
      const secondFirst = embed(spans.after(namedSections[1], 1))
      const secondGoesLeft = firstMarkers.some(vector => cosine(secondFirst, vector) >= .96)
        || (leading.side === 'right' && leading.score >= .75 && leading.score - alternative.score >= .09)
      const ordered: [Module, Module] = secondGoesLeft ? [route[1], route[0]] : [route[0], route[1]]
      return { action: { kind: 'parallel', modules: ordered, technology, topic }, score }
    }
    if (best.kind === 'sequence' && route.length >= 2) {
      return { action: { kind: 'sequence', route, technology, topic }, score }
    }
    if (best.kind === 'compare' && namedCases.length === 2) {
      return { action: { kind: 'compare', ids: namedCases.map(item => item.value) }, score, groundedPair: true }
    }
    if (best.kind === 'compare' && hasProjects && technology) {
      return { action: { kind: 'compare', technology }, score, groundedPair: true }
    }
  }
}
