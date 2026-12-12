import assert from 'node:assert/strict'
import test from 'node:test'
import { experimentCommands, experimentEvidence, experimentFromQuery, processDeliveries } from '../src/engine/experiments.ts'
import { planIntent } from '../src/engine/intentPlanner.ts'
test('same deliveries produce different ledger totals only when the duplicate arrives', () => {
  assert.equal(processDeliveries(2, false).total, 165)
  assert.equal(processDeliveries(2, true).total, 165)
  assert.equal(processDeliveries(3, false).total, 265)
  assert.equal(processDeliveries(3, true).total, 165)
  assert.equal(processDeliveries(3, true).prevented, 1)
})

test('bilingual demo commands still open the related project', () => {
  for (const [experiment, commands] of Object.entries(experimentCommands)) {
    for (const query of Object.values(commands)) {
      assert.equal(experimentFromQuery(query), experiment)
      const result = planIntent(query, { result: null, workspace: null })
      assert.equal(result.kind, 'workspace')
      assert.equal(result.workspace.destination, `case-${experimentEvidence[experiment].projectId}`)
    }
  }
  assert.equal(experimentFromQuery('Proyectos con RAG y luego la demo de balanceo'), 'routing')
  assert.equal(experimentFromQuery('Proyectos con RAG'), undefined)
})
