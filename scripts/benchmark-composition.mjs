import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { createPortfolioRanker } from '../src/engine/portfolioRanker.ts'
import { planFromModel } from '../src/engine/modelPlanner.ts'
import { getContext, signature } from './intent-evaluation.mjs'
import { streamChat } from './chat-sse.mjs'
import { projectEvidence } from '../src/data/projectEvidence.ts'
import { projects } from '../src/data/portfolioData.ts'
import { profileAnswers } from '../src/data/profileAnswers.ts'
import { defaultOrder } from '../src/engine/intentPlanner.ts'

const { values } = parseArgs({ options: {
  out: { type: 'string' }, weights: { type: 'string' }, 'chat-url': { type: 'string' },
  suite: { type: 'string', default: 'composition' },
} })
assert.ok(['composition', 'followups', 'case-followups'].includes(values.suite), 'Use composition, followups, or case-followups as the suite')
const bench = name => new URL(`../benchmark/${name}`, import.meta.url)
const [raw, corpus, weights, index] = await Promise.all([
  readFile(bench(`${values.suite}.jsonl`), 'utf8'),
  readFile(bench('labels.json'), 'utf8'),
  readFile(values.weights ?? new URL('../src/engine/staticEmbeddings.bin', import.meta.url)),
  readFile(new URL('../src/engine/retrievalIndex.json', import.meta.url), 'utf8'),
])
const labels = JSON.parse(corpus)
const rank = createPortfolioRanker(weights.buffer.slice(weights.byteOffset, weights.byteOffset + weights.byteLength), JSON.parse(index))
const technologies = [...new Set(projects.flatMap(project => project.technologies))]
const topics = ['ai', 'backend', 'cloud', 'frontend']
const profiles = Object.keys(profileAnswers)
const ids = projects.map(project => project.id)
const samples = Object.entries(projectEvidence).flatMap(([project, evidence]) =>
  (evidence.samples ?? []).map(({ id, title }) => ({ project, id, title })))
const includeCaseDetail = values.suite === 'case-followups'
const kinds = ['reject', 'section', 'project', 'profile', 'technology', 'technology-set', 'parallel', 'sequence', 'compare', 'next', 'restore',
  ...(includeCaseDetail ? ['case-detail'] : [])]
const nullable = values => ({ anyOf: [{ enum: values }, { type: 'null' }] })
const schema = {
  type: 'object', additionalProperties: false,
  required: ['kind', 'modules', 'cases', 'technology', 'technologies', 'technologyMatch', 'excludedTechnologies', 'scope', 'topic', 'profile', 'sample',
    ...(includeCaseDetail ? ['detail'] : [])],
  properties: {
    kind: { enum: kinds },
    modules: { type: 'array', items: { enum: defaultOrder }, maxItems: defaultOrder.length },
    cases: { type: 'array', items: { enum: ids }, maxItems: 4 },
    technologies: { type: 'array', items: { enum: technologies }, maxItems: technologies.length },
    excludedTechnologies: { type: 'array', items: { enum: technologies }, maxItems: technologies.length },
    technologyMatch: nullable(['all', 'any']),
    scope: nullable(['visible']),
    sample: nullable(samples.map(sample => sample.id)),
    ...(includeCaseDetail && { detail: nullable(['contribution', 'implementation']) }),
    technology: nullable(technologies), topic: nullable(topics), profile: nullable(profiles),
  },
}

async function askTeacher(row, current = null) {
  const response = await streamChat(values['chat-url'], {
    temperature: 0, max_tokens: 220,
    chat_template_kwargs: { enable_thinking: false },
    response_format: { type: 'json_schema', json_schema: { name: 'portfolio_action', strict: true, schema } },
    messages: [
      { role: 'system', content: `Choose an action for a bilingual developer portfolio. The available projects are ${JSON.stringify(projects.map(({ id, name, technologies }) => ({ id, name, technologies })))}. Each profile name corresponds to a card of published evidence. The profiles are ${JSON.stringify(Object.entries(profileAnswers).map(([key, item]) => [key, item.title.en]))}. Use these section IDs: projects = case studies, project collection and work samples; experience = job timeline, prior employers and work history; skills = technologies, programming tools, toolkit and stack; search = connections and the project graph; architecture = lab, demos and engineering internals; contact = email and contact details. For parallel, specify exactly two distinct module IDs in the requested left-to-right order. For sequence, give the requested module IDs in order. Use technologies and topics only where requested. For compare, provide two distinct case IDs (resolve references against the current case), or a named technology to compare its cases. For section use a single module ID, project a single case ID, and profile a single profile name. Choose reject when there is no supported action, such as unknown tech or private data. Fields irrelevant to the action must be empty arrays or null. Do not invent facts or expand the requested scope. For example a visitor asking to put the AWS projects in a left column and the technology list on the right needs kind parallel, modules [projects, skills], technology AWS, an empty cases list, and null profile and topic. A visitor asking to start with the jobs timeline and finish with demos needs kind sequence and modules [experience, architecture].` },
      { role: 'system', content: 'Use kind technology-set for multiple required technologies or any explicit technology exclusion. List included technologies in technologies and exclusions in excludedTechnologies. Set technologyMatch to all for a conjunction or any for a disjunction among included technologies. For exclusion-only, leave technologies empty and use all. Leave technology null for this kind. For every other kind, both arrays are empty and technologyMatch is null.' },
      { role: 'system', content: 'Use scope visible for an explicit reference to the cases already visible when narrowing by technology or comparing the selection. If the selection is missing or contains fewer than two cases for a comparison, reject. When scope is visible in a comparison, the cases array can be empty. Leave scope null for a new catalog-wide search or for nonmatching kinds.' },
      { role: 'system', content: `When the user asks about a specific published work sample, choose kind project with its case and sample ID. The samples are ${JSON.stringify(samples)}. For a question about fixing the KENDUIT cart or checkout, use profile kenduitChallenge. Leave sample null for every other action. A request for a private agreement must be rejected.` },
      ...(includeCaseDetail ? [{ role: 'system', content: 'For a short follow-up asking what Emmanuel personally did or how it works, use case-detail only if a single project case is already open. Set detail to contribution for his personal part or implementation for how it works. Leave detail null for every other action. Without a single open case, reject an unbound reference to “this one”. A named destination, requested specific sample or explicit technology filter takes precedence over the open case.' }] : []),
      { role: 'user', content: JSON.stringify({ query: row.query, current: row.context ? labels[row.context].action : current }) },
    ],
  })
  const raw = JSON.parse(response.content)
  const { kind, technology, technologyMatch, topic, profile } = raw
  const scope = raw.scope === 'visible' ? 'visible' : undefined
  const technologySet = Array.isArray(raw.technologies) && raw.technologies.every(item => technologies.includes(item)) ? [...new Set(raw.technologies)] : []
  const exclusions = Array.isArray(raw.excludedTechnologies) && raw.excludedTechnologies.every(item => technologies.includes(item)) ? [...new Set(raw.excludedTechnologies)] : []
  const modules = Array.isArray(raw.modules) && raw.modules.every(module => defaultOrder.includes(module)) ? [...new Set(raw.modules)] : []
  const cases = Array.isArray(raw.cases) && raw.cases.every(item => ids.includes(item)) ? [...new Set(raw.cases)] : []
  if (!kinds.includes(kind) || (technology && !technologies.includes(technology))
    || (topic && !topics.includes(topic)) || (profile && !profiles.includes(profile))) return undefined
  let action
  if (kind === 'reject' || kind === 'next' || kind === 'restore') action = { kind }
  if (kind === 'case-detail' && (raw.detail === 'contribution' || raw.detail === 'implementation')) action = { kind, detail: raw.detail }
  if (kind === 'section' && modules.length === 1) action = { kind, module: modules[0] }
  if (kind === 'project') {
    const sample = samples.find(item => item.id === raw.sample && (!cases.length || cases.includes(item.project)))
    if (sample) action = { kind, id: sample.project, sample: sample.id }
    else if (cases.length === 1) action = { kind, id: cases[0] }
  }
  if (kind === 'profile' && profile) action = { kind, question: profile }
  if (kind === 'technology' && technology) action = { kind, name: technology, scope, topic: topic ?? undefined }
  if (kind === 'technology-set' && (technologySet.length > 1 || exclusions.length) && ['all', 'any'].includes(technologyMatch)) {
    action = { kind, names: technologySet, match: technologyMatch, exclude: exclusions, scope, topic: topic ?? undefined }
  }
  if (kind === 'parallel' && modules.length === 2) action = { kind, modules, technology, topic }
  if (kind === 'sequence' && modules.length >= 2) action = { kind, route: modules, technology, topic }
  if (kind === 'compare' && (cases.length >= 2 || technology || scope)) action = { kind, ids: cases.length >= 2 ? cases : undefined, technology, scope }
  return { action, model: response.model, ms: response.totalMs }
}

function inspect(plan, expected) {
  const actual = { ...signature(plan), ...(plan.availableTechnology && { availableTechnology: plan.availableTechnology }) }
  const matched = Object.entries(expected).every(([key, value]) => {
    const comparison = key === 'compared' && Array.isArray(actual.compared) ? [...actual.compared].sort() : actual[key]
    return JSON.stringify(comparison) === JSON.stringify(key === 'compared' ? [...value].sort() : value)
  })
  return { actual, matched }
}

const report = []
function advance(plan, current) {
  if (plan.kind === 'restore') return getContext(null, labels)
  if (plan.kind === 'next') return { ...current, currentModule: plan.destination }
  if (!plan.workspace) return current
  return { workspace: plan.workspace, result: plan.workspace.result, currentModule: plan.workspace.route[0] }
}

async function runConversation(row) {
  let local = getContext(null, labels)
  let teacher = getContext(null, labels)
  const turns = []
  for (const turn of row.turns) {
    const plan = planFromModel(turn.query, rank(turn.query), local)
    const tested = { ...turn, ...inspect(plan, turn.effect) }
    local = advance(plan, local)
    if (values['chat-url']) {
      const selection = await askTeacher(turn, teacher.workspace ? signature({ kind: 'workspace', workspace: teacher.workspace }) : null)
      const teacherPlan = planFromModel(turn.query, selection?.action ? [{ action: selection.action, score: 1 }] : [], teacher)
      tested.teacher = { ...selection, ...inspect(teacherPlan, turn.effect) }
      if (!selection?.action) tested.teacher.matched = false
      teacher = advance(teacherPlan, teacher)
    }
    turns.push(tested)
  }
  return {
    id: row.id, turns, matched: turns.every(turn => turn.matched),
    ...(values['chat-url'] && { teacher: { matched: turns.every(turn => turn.teacher.matched) } }),
  }
}

for (const line of raw.trim().split('\n')) {
  const row = JSON.parse(line)
  if (row.turns) {
    report.push(await runConversation(row))
    continue
  }
  assert.ok(!row.context || labels[row.context], `Unknown context: ${row.id}`)
  const context = getContext(row.context, labels)
  const plan = planFromModel(row.query, rank(row.query), context)
  const entry = { ...row, ...inspect(plan, row.effect) }
  if (values['chat-url']) {
    const teacher = await askTeacher(row)
    const teacherPlan = planFromModel(row.query, teacher?.action ? [{ action: teacher.action, score: 1 }] : [], context)
    entry.teacher = { ...teacher, ...inspect(teacherPlan, row.effect) }
    if (!teacher?.action) entry.teacher.matched = false
  }
  report.push(entry)
}
assert.equal(new Set(report.map(row => row.id)).size, report.length)
const turns = report.flatMap(row => row.turns ?? [row])
const summary = {
  passed: report.filter(row => row.matched).length, total: report.length,
  turnsPassed: turns.filter(turn => turn.matched).length, turnsTotal: turns.length,
}
if (values['chat-url']) summary.teacher = report.filter(row => row.teacher?.matched).length
if (values['chat-url']) summary.teacherTurns = turns.filter(turn => turn.teacher?.matched).length
if (values.out) await writeFile(values.out, JSON.stringify({ summary, report }, null, 2) + '\n')
console.log(JSON.stringify(summary))
