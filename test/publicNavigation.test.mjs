import assert from 'node:assert/strict'
import test from 'node:test'
import { projects } from '../src/data/portfolioData.ts'
import { contributionHighlight, projectEvidence } from '../src/data/projectEvidence.ts'
import { consoleCase, presentWorkspace, publicDestination } from '../src/engine/publicNavigation.ts'
import { planIntent } from '../src/engine/intentPlanner.ts'

test('shared case and evidence links reopen the project that owns the anchor', () => {
  for (const project of projects) {
    const { id } = project
    assert.deepEqual(publicDestination(`#case-${id}`), { module: 'projects', destination: `case-${id}`, projectId: id })
    const evidence = projectEvidence[id]
    if (!evidence) continue
    const destinations = [contributionHighlight(id), evidence.highlight?.id, ...(evidence.samples ?? []).map(sample => `${id}-${sample.id}`)].filter(Boolean)
    for (const anchor of destinations) {
      assert.deepEqual(publicDestination(`#evidence-${anchor}`), { module: 'projects', destination: `evidence-${anchor}`, projectId: id })
    }
  }
  assert.equal(publicDestination('#case-hidden'), null)
  assert.equal(publicDestination('#evidence-undefined'), null)
})

test('catalog, employment, contact and demo anchors keep their destination', () => {
  assert.equal(publicDestination('#projects').catalog, true)
  assert.equal(publicDestination('#work-urbaniaplaneacion').experienceId, 'urbaniaplaneacion')
  assert.deepEqual(publicDestination('#work-competitions'), { module: 'experience', destination: 'work-competitions' })
  assert.equal(publicDestination('#contact-linkedin').module, 'contact')
  assert.equal(publicDestination('#demo-delivery').destination, 'evidence-kenduit-platform-payment-confirmation')
})

test('console documentation resolves to its project from legacy links and natural language', () => {
  for (const hash of ['#architecture', '#experiments', '#ranking-trace', '#evidence-portfolio-console']) {
    assert.deepEqual(publicDestination(hash), consoleCase)
  }
  const context = { result: null, workspace: null }
  const plan = planIntent('¿Cómo funciona este sitio?', context)
  const view = presentWorkspace(plan.workspace)
  assert.deepEqual(view.route, ['projects'])
  assert.equal(view.projectId, consoleCase.projectId)
  assert.equal(view.destination, consoleCase.destination)
  assert.equal(view.result.target, 'projects')
})
