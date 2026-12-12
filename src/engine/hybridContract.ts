export const MAX_COMMAND_LENGTH = 320

export type HostedRequest = {
  query: string
  language: 'es' | 'en'
  mode: 'review' | 'synthesis'
  context: string
  candidates: string[]
  sources: { title: string; text: string }[]
}

export type HostedSelection = { choice: number; references: number[]; answer: string }
export type HostedAnswer = { text: string; sources: HostedRequest['sources'] }

export function parseHostedSelection(value: unknown, request: HostedRequest): HostedSelection | undefined {
  if (typeof value !== 'object' || !value) return
  const { choice, references, answer } = value as Partial<HostedSelection>
  if (typeof choice !== 'number' || !Number.isInteger(choice) || choice < 0 || choice > request.candidates.length) return
  if (request.mode === 'review') return { choice, references: [], answer: '' }
  if (!Array.isArray(references) || references.length > 3 || new Set(references).size !== references.length
    || references.some(id => !Number.isInteger(id) || id < 1 || id > request.sources.length)
    || typeof answer !== 'string' || answer.length > 450) return
  return {
    choice,
    references,
    answer: references.length ? answer.trim() : '',
  }
}
