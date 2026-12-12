import type { ModelRank } from './modelClient'
import type { ModelAction } from './modelCorpus'
import { createRankerFromEncoder } from './modelRanker.ts'
import type { createStaticEncoder } from './staticEncoder'

const examples: { action: ModelAction; texts: string[] }[] = [
  {
    action: { kind: 'case-detail', detail: 'contribution' },
    texts: [
      '¿Qué parte te tocó hacer aquí?', '¿Qué hiciste tú en este proyecto?', '¿Cuál fue tu aporte en este caso?',
      '¿Qué parte de esto es tuya?', '¿Cuál fue tu parte?', '¿Qué implementaste tú aquí?',
      'What was your contribution here?', 'What did you do on this one?', 'Which part of this did you build yourself?',
      'What was your role in building this project?', 'Which bits did you implement yourself?', 'What did you do here?',
    ],
  },
  {
    action: { kind: 'case-detail', detail: 'implementation' },
    texts: [
      '¿Cómo funciona por dentro?', '¿Cómo lo implementaste?', 'Quiero ver la parte técnica de este mismo caso.',
      '¿Cómo lo construiste?', '¿Cómo funciona esto?', '¿Qué hay detrás de este proyecto?',
      'How does it work under the hood?', 'How did you implement this?', 'Take me to the technical details of this case.',
      'How did you build it?', 'How does this one work?', 'What makes this work behind the scenes?',
    ],
  },
  {
    action: { kind: 'reject' },
    texts: [
      '¿Qué proyectos has hecho?', '¿Qué has hecho con IA?', '¿Dónde trabajaste?', 'Muéstrame tu experiencia.',
      '¿Cómo construiste el portafolio que estoy visitando?', '¿Qué herramientas usas?', 'Abre tu contacto.',
      'Show me your projects.', 'How does this site work?', 'What have you built with AI?', 'Open your employment history.',
      'What tech do you use?', 'Compare these projects.', 'Show me the next case.', 'How can I reach you about this project?',
    ],
  },
]

export function createCaseDetailRank(encode: ReturnType<typeof createStaticEncoder>) {
  const rank = createRankerFromEncoder(encode, examples.flatMap(({ action, texts }) => texts.map(text => ({ action, text }))), { tools: false })
  return (query: string): ModelRank | undefined => {
    const [first, next] = rank(encode(query))
    return first.action.kind === 'case-detail' && first.score >= .55 && first.score - next.score >= .08 ? first : undefined
  }
}
