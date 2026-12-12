import assert from 'node:assert/strict'
import test from 'node:test'
import { arrangeModules, defaultOrder, planIntent } from '../src/engine/intentPlanner.ts'
import { explore } from '../src/engine/semanticEngine.ts'

const empty = { result: null, workspace: null }

test('understands first- and third-person requests in Spanish and English', () => {
  for (const query of [
    'Quiero ver los proyectos en los que has trabajado',
    'Quiero ver los proyectos que ha hecho Emmanuel',
    'Show me Emmanuel’s projects',
  ]) {
    const plan = planIntent(query, empty)
    assert.equal(plan.kind, 'workspace')
    assert.equal(plan.workspace.destination, 'projects')
    assert.deepEqual(plan.workspace.route, ['projects'])
    assert.equal(plan.workspace.projectId, undefined)
  }
})

test('orders multiple requested steps without dropping or duplicating modules', () => {
  const { workspace } = planIntent('Primero proyectos con RAG y luego experiencia y después contacto', empty)
  assert.deepEqual(workspace.route, ['projects', 'experience', 'contact'])
  assert.equal(workspace.destination, 'projects')
  assert.equal(workspace.layout, 'route')
  assert.ok(workspace.result.technologies.includes('RAG'))
  assert.deepEqual(arrangeModules(workspace.route), ['projects', 'experience', 'contact', 'skills', 'search'])
  assert.deepEqual(arrangeModules(), defaultOrder)
  assert.deepEqual(planIntent('Siguiente', { workspace, result: workspace.result, currentModule: 'projects' }), { kind: 'next', destination: 'experience' })
})

test('parallel view preserves the requested left-to-right order', () => {
  for (const query of ['Pon proyectos de IA y experiencia lado a lado', 'Put AI projects and experience side by side']) {
    const { workspace } = planIntent(query, empty)
    assert.deepEqual(workspace.route, ['projects', 'experience'])
    assert.equal(workspace.layout, 'split')
    assert.equal(workspace.result.topics[0], 'ai')
  }
})

test('can inspect a named project while retaining follow-on navigation', () => {
  const { workspace } = planIntent('Abre Urbania y luego contacto', empty)
  assert.deepEqual(workspace.route, ['projects', 'contact'])
  assert.equal(workspace.destination, 'case-urbaniaplaneacion-saas')
  assert.equal(workspace.projectId, 'urbaniaplaneacion-saas')
  assert.equal(planIntent('¿Cómo funciona este sitio?', empty).workspace.destination, 'architecture')
})

test('uses earlier ranked cases to resolve follow-ups and ordinals', () => {
  const result = explore('RAG and local models')
  const context = { result, workspace: null }
  const compared = planIntent('Compáralos', context).workspace
  assert.equal(compared.layout, 'compare')
  assert.deepEqual(compared.projectIds, result.matches.map(match => match.project.id))
  const specific = planIntent('Abre el segundo', { ...context, workspace: compared }).workspace
  assert.equal(specific.destination, 'case-urbaniaplaneacion-saas')
  const withNamedCase = planIntent('Compara con KENDUIT', { ...context, workspace: specific }).workspace
  assert.deepEqual(withNamedCase.projectIds, ['urbaniaplaneacion-saas', 'kenduit-platform'])
  const singleCase = planIntent('Abre Urbania', empty).workspace
  assert.equal(planIntent('Abre el segundo proyecto', { result: singleCase.result, workspace: singleCase }).kind, 'unresolved')
})

test('named comparisons have exactly the requested cases and keep request order', () => {
  const { workspace } = planIntent('Compara Urbania con KENDUIT', empty)
  assert.equal(workspace.layout, 'compare')
  assert.deepEqual(workspace.projectIds, ['urbaniaplaneacion-saas', 'kenduit-platform'])
  assert.equal(workspace.result.comparison, true)
})

test('disambiguates destinations and can restore the original layout', () => {
  assert.equal(planIntent('Quiero ver tu GitHub', empty).workspace.destination, 'contact')
  assert.notEqual(planIntent('GitHub Actions', empty).workspace.destination, 'contact')
  assert.equal(planIntent('Restaura la vista', empty).kind, 'restore')
  assert.equal(planIntent('volcano weather radar', empty).kind, 'unresolved')
})
