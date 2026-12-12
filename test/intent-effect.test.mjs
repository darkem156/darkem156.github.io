import assert from 'node:assert/strict'
import test from 'node:test'
import { assessIntentEffect } from '../scripts/intent-effect.mjs'

const plan = (dest = 'projects', fields = {}) => ({
  kind: 'workspace',
  destination: dest,
  route: [dest],
  layout: 'browse',
  cases: [],
  compared: [],
  ...fields,
})

test('opening the requested case with its evidence is independent of the tooltip', () => {
  const caseId = 'urbaniaplaneacion-saas'
  const expected = plan(`case-${caseId}`, { layout: 'inspect', cases: [caseId], highlight: 'urbi-retrieval' })

  assert.equal(assessIntentEffect('urbi-evidence', expected, { ...expected, profile: 'urbaniaEvidence' }).status, 'full')
  assert.equal(assessIntentEffect('urbi-evidence', expected, { ...expected, highlight: undefined }).status, 'partial')
  assert.equal(assessIntentEffect('urbi-evidence', expected, plan()).status, 'partial')
  assert.equal(assessIntentEffect('urbi-evidence', expected, plan('case-kenduit-platform', { layout: 'inspect' })).status, 'wrong')

  const checkout = plan('case-kenduit-platform', { layout: 'inspect', workSample: 'checkout' })
  assert.equal(assessIntentEffect('checkout-evidence', checkout, checkout).status, 'full')
  assert.equal(assessIntentEffect('checkout-evidence', checkout, { ...checkout, workSample: 'booking' }).status, 'partial')
})

test('relevant visible cases count regardless of their ranking or tooltip', () => {
  const expected = plan('projects', { cases: ['first', 'second'], profile: 'backend' })

  assert.equal(assessIntentEffect('backend', expected, plan('projects', { cases: ['second', 'first'] })).status, 'full')
  assert.equal(assessIntentEffect('backend', expected, plan('projects', { cases: ['first', 'second', 'extra'] })).status, 'partial')
})

test('an explicitly ordered split requires the requested order', () => {
  const expected = plan('projects', { layout: 'split', route: ['projects', 'experience'] })
  const reordered = plan('experience', { layout: 'split', route: ['experience', 'projects'] })

  assert.equal(assessIntentEffect('parallel-stack', expected, reordered).status, 'partial')
  assert.equal(assessIntentEffect('parallel', expected, reordered).status, 'full')
})

test('a valid abstention keeps the current view', () => {
  const unresolved = { kind: 'unresolved' }

  assert.equal(assessIntentEffect('reject', unresolved, unresolved).status, 'full')
  assert.equal(assessIntentEffect('reject', unresolved, plan()).status, 'wrong')
  assert.equal(assessIntentEffect('reject', unresolved, unresolved, false).status, 'wrong')
})
