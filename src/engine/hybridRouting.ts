import type { ModelRank } from './modelClient'
import { cosine } from './staticEncoder.ts'
import type { createStaticEncoder } from './staticEncoder'

export type HostedRoute = 'review' | 'synthesis'

// Contrast open-ended questions with requests whose effect is already defined.
const examples = [
  ['¿Por qué elegiste ese diseño, qué alternativas valoraste y qué cambió para el usuario?', 'Muéstrame la decisión de arquitectura de Urbi.'],
  ['¿Qué aprendiste haciendo tus dos proyectos de IA y cuándo usarías cada enfoque?', 'Compara los dos proyectos de IA.'],
  ['Evalúa mi vacante usando ejemplos de tu experiencia y explica qué parte encaja mejor.', '¿En qué empresas has trabajado?'],
  ['¿Qué ventajas y limitaciones tiene usar tu modelo local en vez de una API y cómo lo demostrarías?', 'Abre el benchmark de caché de llama.cpp.'],
  ['Relaciona tus aportes de backend y frontend y justifica con un caso cuál representa mejor tu trabajo.', 'Muéstrame los proyectos de backend.'],
  ['Explain the trade-offs behind your retrieval choices and how they affect the visitor.', 'Open the Urbi source walkthrough.'],
  ['Compare your architecture decisions across cases and explain why each choice made sense.', 'Put the two projects side by side.'],
  ['How would your experience fit this role, and which projects best support that assessment?', 'Show your work experience.'],
  ['What did you learn from that failure, and what would you do differently on a similar project?', 'What was your biggest technical challenge?'],
  ['Tie your engineering results to practical user benefits and point to evidence for each.', 'Show the measured results for llama.cpp.'],
  ['Explícame cómo equilibraste precisión, latencia y memoria al construir este portafolio.', '¿Cómo funciona este portafolio?'],
  ['Given that I need someone to own deployment and checkout, synthesize which experience is relevant and why.', 'Show what you did in the KENDUIT checkout.'],
  ['Relaciona lo que necesita mi equipo con tu experiencia y explica qué casos sirven de evidencia.', 'Muéstrame casos que usan React.'],
  ['Haz una síntesis de tus aportes en varios proyectos y de los resultados que puedes demostrar.', 'Muéstrame el resultado de la medición de caché.'],
  ['How would you apply your work on payments and deployments to a product a client is starting from scratch?', 'Open your payment and deployment examples.'],
  ['¿Cómo trasladarías lo aprendido en tus aplicaciones SaaS al producto que estamos desarrollando y por qué?', 'Abre tus casos de SaaS.'],
  ['¿Cómo verificarías que las respuestas del asistente son precisas y que la latencia es aceptable para el usuario?', 'Enséñame el benchmark de inferencia del asistente.'],
  ['How would you test the answer quality and response time of a retrieval system before shipping it?', 'Show me the retrieval walkthrough and benchmark.'],
  ['I’m hiring a full-stack developer with these requirements. Which examples should I look at first to assess their fit?', 'What stack do you normally use at work?'],
  ['Which trade-offs in your choice of programming language mattered in a production project?', 'Which languages do you most enjoy working with?'],
  ['Can you explain why the tools from two projects solved different problems and what you would reuse?', 'What does your everyday engineering toolkit look like?'],
  ['Which case should a hiring manager see to judge whether you meet the role’s technical requirements, and why?', 'Where can I read the case study for this site?'],
  ['What failure modes would you test before trusting the sources retrieved by the assistant?', 'How does Urbi show the documents cited in an answer?'],
  ['¿Cómo medirías qué tan útiles son los documentos recuperados para casos que tienen datos incompletos?', '¿Dónde puedo ver las fuentes que consulta Urbi?'],
]

export function createHostedRouter(encode: ReturnType<typeof createStaticEncoder>) {
  const contrasts = examples.map(([complex, simple]) => [encode(complex), encode(simple)] as const)

  return (query: string, ranks: ModelRank[]): HostedRoute | undefined => {
    const [first, ...rest] = ranks
    if (!first || first.action.kind === 'reject' && (first.action.scope || first.action.tone || rest.length === 0)) return
    const vector = encode(query)
    const complex = Math.max(...contrasts.map(([reference]) => cosine(vector, reference)))
    const simple = Math.max(...contrasts.map(([, reference]) => cosine(vector, reference)))
    if (complex >= .41 && complex - simple >= .085) return 'synthesis'
    if (first.composed || first.groundedPair || first.action.kind === 'reject') return
    if (ranks.some(item => item.action.kind === 'case-detail' && item.score >= .65)) return
    const next = rest.find(item => item.action.kind !== 'reject' && item.action.kind !== 'case-detail'
      && JSON.stringify(item.action) !== JSON.stringify(first.action))
    if (next && first.score >= .38 && first.score < .61 && first.score - next.score <= .055
      && Math.max(complex, simple) >= .42 && simple - complex < .13) return 'review'
  }
}
