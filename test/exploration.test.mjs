import assert from 'node:assert/strict'
import test from 'node:test'
import { explore } from '../src/engine/semanticEngine.ts'

const caseIds = result => result.matches.map(match => match.project.id)

test('bilingual queries select the same technical evidence', () => {
  const english = explore('Show me projects with RAG and local models')
  const spanish = explore('Muéstrame proyectos con RAG y modelos locales')
  assert.deepEqual(caseIds(english), ['ai-legal-research', 'urbaniaplaneacion-saas'])
  assert.deepEqual(caseIds(spanish), caseIds(english))
  assert.equal(spanish.experienceIds[0], 'urbaniaplaneacion')
  assert.deepEqual(spanish.technologies, ['RAG'])
})

test('an explicit technology matches evidence instead of unrelated projects in the same topic', () => {
  assert.deepEqual(caseIds(explore('Projects with React')), ['portfolio-intent-driven', 'urbaniaplaneacion-saas'])
  const kubernetes = explore('¿Has usado Kubernetes?')
  assert.deepEqual(kubernetes.technologies, ['Kubernetes'])
  assert.deepEqual(caseIds(kubernetes), [])
  assert.deepEqual(kubernetes.experienceIds, [])
  assert.equal(kubernetes.target, 'skills')
})

test('focus changes how cases and experience are ranked', () => {
  const ai = explore('', 'ai')
  const cloud = explore('', 'cloud')
  assert.equal(caseIds(ai)[0], 'urbaniaplaneacion-saas')
  assert.equal(ai.experienceIds[0], 'urbaniaplaneacion')
  assert.equal(caseIds(cloud)[0], 'kenduit-platform')
  assert.equal(cloud.experienceIds[0], 'kenduit')
  assert.deepEqual(cloud.topics, ['cloud'])
})

test('comparison works across the catalog and with matching cases', () => {
  assert.equal(explore('Compare projects').comparison, true)
  const scoped = explore('Compara proyectos con Python')
  assert.equal(scoped.comparison, true)
  assert.deepEqual(caseIds(scoped), ['urbaniaplaneacion-saas', 'ai-legal-research', 'ocuscan', 'robotic-arm'])
  assert.equal(explore('Compare projects with Kubernetes').comparison, false)
})

test('direct intent routes to the relevant section and avoids partial words', () => {
  assert.equal(explore('How can I get in touch?').target, 'contact')
  assert.equal(explore('¿Cómo funciona la búsqueda?').target, 'architecture')
  assert.equal(explore('Show me your experience with GitHub Actions').target, 'experience')
  assert.equal(explore('Proyectos con Haskell').target, undefined)
  assert.deepEqual(explore('email').topics, [])
})

test('each total equals its trace and accent normalization retains domain matches', () => {
  const result = explore('Automatización documental con Python')
  assert.equal(caseIds(result)[0], 'urbaniaplaneacion-saas')
  for (const match of result.matches) {
    assert.equal(match.score, match.signals.reduce((score, signal) => score + signal.weight, 0))
  }
})
