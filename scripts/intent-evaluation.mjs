import assert from 'node:assert/strict'
import { planFromModel } from '../src/engine/modelPlanner.ts'

export function getPlan(query, action, context) {
  return planFromModel(query, action ? [{ action, score: 1 }] : [], context)
}

export function getContext(label, labels) {
  const empty = { result: null, workspace: null }
  if (!label) return empty
  const entry = labels[label]
  const previous = entry.action.kind === 'ordinal' ? getContext('projects', labels) : empty
  const { workspace } = getPlan(entry.description, entry.action, previous)
  assert.ok(workspace, `Context must open a workspace: ${label}`)
  return { workspace, result: workspace.result, currentModule: workspace.route[0] }
}

// Compare the action the visitor experiences. Entry points producing the same plan
// are equivalent. Only routes and side-by-side case placement have meaningful order.
export function signature(plan) {
  if (plan.kind === 'next') return { kind: plan.kind, destination: plan.destination }
  if (plan.kind !== 'workspace') return { kind: plan.kind }
  const view = plan.workspace
  return {
    kind: plan.kind, destination: view.destination, layout: view.layout, route: view.route,
    profile: view.profileQuestion ?? null, experiment: view.experiment ?? null,
    projectScope: view.projectScope ?? null, compared: view.projectIds ?? [],
    ...(view.careerEntry && { careerEntry: view.careerEntry }),
    ...(view.contactChannel && { contactChannel: view.contactChannel }),
    ...(view.highlight && { highlight: view.highlight }),
    ...(view.workSample && { workSample: view.workSample }),
    ...(view.technologyMatch && { technologyMatch: view.technologyMatch }),
    ...(view.excludedTechnologies?.length && { excludedTechnologies: [...view.excludedTechnologies].sort() }),
    ...(view.sourceProjectCount !== undefined && { sourceProjectCount: view.sourceProjectCount }),
    technologies: [...view.result.technologies].sort(), topics: [...view.result.topics].sort(),
    cases: view.result.matches.map(({ project }) => project.id).sort(),
  }
}
