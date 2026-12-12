import assert from 'node:assert/strict'
import test from 'node:test'
import { planFromModel } from '../src/engine/modelPlanner.ts'

const context = { result: null, workspace: null }

test('an ordinal needs a visible project list and stays within its order', () => {
  const request = [{ action: { kind: 'ordinal', index: 1 }, score: 1 }]
  assert.equal(planFromModel('Open the second one', request, context).kind, 'unresolved')

  const index = planFromModel('Open projects', [{ action: { kind: 'section', module: 'projects' }, score: 1 }], context).workspace
  assert.equal(planFromModel('Open the second one', request, {
    result: index.result, workspace: index, currentModule: 'projects',
  }).workspace.projectId, index.result.matches[1].project.id)
})

test('a semantic skill selection carries evidence into projects and the technology index', () => {
  const query = '¿En qué herramienta te sientes más cómodo?'
  const plan = planFromModel(query, [
    { action: { kind: 'strongest' }, score: .94 },
    { action: { kind: 'project', id: 'kenduit-platform' }, score: .85 },
    { action: { kind: 'project', id: 'urbaniaplaneacion-saas' }, score: .82 },
  ], context)
  assert.deepEqual(plan.workspace.route, ['projects', 'skills'])
  assert.equal(plan.workspace.skillSpotlight, 'TypeScript')
  assert.deepEqual(plan.workspace.result.technologies, ['TypeScript'])
  assert.ok(plan.workspace.result.matches.every(match => match.project.technologies.includes('TypeScript')))
  assert.equal(plan.workspace.result.query, query)
})

test('rejected or low similarity queries have no navigation side effects to apply', () => {
  assert.equal(planFromModel('foo', [{ action: { kind: 'reject' }, score: .92 }], context).kind, 'unresolved')
  assert.equal(planFromModel('foo', [{ action: { kind: 'section', module: 'contact' }, score: .30 }], context).kind, 'unresolved')
})

test('uncertain nearby actions are shown as choices without navigating', () => {
  const contact = { kind: 'section', module: 'contact' }
  const experience = { kind: 'section', module: 'experience' }
  const result = planFromModel('uncertain request', [
    { action: contact, score: .44 }, { action: experience, score: .41 },
  ], context)

  assert.equal(result.kind, 'unresolved')
  assert.deepEqual(result.choices, [contact, experience])
  assert.equal(planFromModel('off topic', [
    { action: { kind: 'reject' }, score: .44 }, { action: contact, score: .41 },
  ], context).choices?.length, 0)
})

test('a selected experiment is carried as a typed action even without recognizable words', () => {
  const plan = planFromModel('What happens if one stops responding?', [
    { action: { kind: 'demo', experiment: 'routing' }, score: .93 },
  ], context)
  assert.equal(plan.workspace.experiment, 'routing')
  assert.deepEqual(plan.workspace.route, ['projects'])
  assert.equal(plan.workspace.workSample, 'deployment')
})

test('close similarity to a comparison favours opening an individual match', () => {
  const ranks = [
    { action: { kind: 'compare', ids: ['urbaniaplaneacion-saas', 'ai-legal-research'] }, score: .8984 },
    { action: { kind: 'project', id: 'urbaniaplaneacion-saas' }, score: .8938 },
  ]
  assert.equal(planFromModel('Request for a case', ranks, context).workspace.destination, 'case-urbaniaplaneacion-saas')
  ranks[0].score = .95
  assert.equal(planFromModel('Request to compare', ranks, context).workspace.layout, 'compare')
})

test('local embeddings distinguish bilingual profile questions and assemble related evidence', async () => {
  const { readFile } = await import('node:fs/promises')
  const { createModelRanker } = await import('../src/engine/modelRanker.ts')
  const { technologyUsage } = await import('../src/data/profileAnswers.ts')
  const bytes = await readFile(new URL('../src/engine/staticEmbeddings.bin', import.meta.url))
  const rank = createModelRanker(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))

  for (const query of ['que comiste hoy?', 'comiste algo rico esta mañana?', 'Did you grab a bite before work?']) {
    const plan = planFromModel(query, rank(query), context)
    assert.equal(plan.kind, 'unresolved', query)
    assert.equal(plan.tone, 'casual', query)
  }

  const questions = [
    ['¿Qué tecnologías usa más Emmanuel?', 'usage'],
    ['What languages do you reach for most in your work?', 'usage'],
    ['¿Qué prefieres usar para construir una aplicación?', 'favorites'],
    ['Which tools do you enjoy using for development?', 'favorites'],
    ['¿Qué cosas has creado con IA?', 'ai'],
    ['What did you build that actually used a language model?', 'ai'],
    ['¿Has puesto alguna app en producción?', 'production'],
    ['Do you use English with coworkers?', 'english'],
  ]
  for (const [query, question] of questions) {
    const plan = planFromModel(query, rank(query), context)
    assert.equal(plan.workspace?.profileQuestion, question, query)
    assert.ok(plan.workspace.result.matches.length > 0)
  }

  for (const query of ['cual es tu mejor proyecto?', 'What’s the best thing you’ve built?', 'Cuál es el proyecto que más te representa']) {
    const featured = planFromModel(query, rank(query), context).workspace
    assert.equal(featured?.profileQuestion, 'featuredProject', query)
    assert.equal(featured.layout, 'inspect')
    assert.equal(featured.destination, 'case-urbaniaplaneacion-saas')
    assert.deepEqual(featured.route, ['projects', 'experience'])
  }

  for (const query of ['cual ha sido tu mayor reto?', '¿Qué fue lo más difícil que te tocó resolver?', 'How did you tackle a tricky engineering problem?']) {
    const challenge = planFromModel(query, rank(query), context).workspace
    assert.equal(challenge?.profileQuestion, 'challenge', query)
    assert.equal(challenge.layout, 'inspect')
    assert.equal(challenge.destination, 'case-ai-legal-research')
    assert.deepEqual(challenge.result.matches.map(({ project }) => project.id), ['ai-legal-research'])
  }

  for (const [query, id] of [
    ['Cuál fue lo más difícil de Urbania?', 'urbaniaplaneacion-saas'],
    ['What was the hardest part of building Urbi?', 'urbaniaplaneacion-saas'],
    ['¿Qué fue difícil de resolver en el checkout de KENDUIT?', 'kenduit-platform'],
  ]) {
    const plan = planFromModel(query, rank(query), context)
    assert.equal(plan.workspace?.destination, `case-${id}`, query)
  }

  const featured = planFromModel('cuál es mi mejor proyecto', rank('cuál es mi mejor proyecto'), context).workspace
  const followUp = 'How does that compare to KENDUIT?'
  assert.equal(planFromModel(followUp, rank(followUp), context).kind, 'unresolved')
  const comparison = planFromModel(followUp, rank(followUp), { ...context, workspace: featured })
  assert.equal(comparison.workspace?.layout, 'compare')
  assert.deepEqual(comparison.workspace.projectIds, ['urbaniaplaneacion-saas', 'kenduit-platform'])
  const namedPair = 'Compare Urbania and KENDUIT'
  assert.deepEqual(planFromModel(namedPair, rank(namedPair), context).workspace?.projectIds, comparison.workspace.projectIds)

  const usage = planFromModel(questions[0][0], rank(questions[0][0]), context).workspace
  assert.deepEqual(usage.result.technologies, ['Python', 'TypeScript'])
  assert.ok(usage.result.matches.every(({ project }) =>
    usage.result.technologies.some(technology => project.technologies.includes(technology))))
  assert.deepEqual(technologyUsage.slice(0, 2).map(entry => [entry.projects.length, entry.roles.length]), [[4, 2], [3, 2]])

  const preference = planFromModel(questions[2][0], rank(questions[2][0]), context).workspace
  assert.deepEqual(preference.result.matches.map(({ project }) => project.id), ['urbaniaplaneacion-saas'])
  assert.deepEqual(preference.route, ['projects', 'skills'])
})

test('hybrid classifier preserves production abstention and follow-ups', async () => {
  const { createHybridDecisionHead } = await import('../src/engine/decisionHead.ts')
  const choose = createHybridDecisionHead({
    classes: [
      { label: 'reject', action: { kind: 'reject' }, weights: [0, 0] },
      { label: 'project', action: { kind: 'project', id: 'urbaniaplaneacion-saas' }, weights: [1, 1] },
    ],
    nearestWeight: 0,
    minMargin: 0,
  })
  const vector = Float32Array.of(1)
  const rejected = [{ action: { kind: 'reject', tone: 'casual' }, score: .95 }]
  const uncertain = [{ action: { kind: 'project', id: 'urbaniaplaneacion-saas' }, score: .3 }]
  const next = [{ action: { kind: 'next' }, score: .9 }]
  for (const ranks of [rejected, uncertain, next]) assert.equal(choose(vector, ranks), ranks)
})

test('embeddings compose an operation with independently grounded sections and catalog filters', async () => {
  const { readFile } = await import('node:fs/promises')
  const { createModelRanker } = await import('../src/engine/modelRanker.ts')
  const file = await readFile(new URL('../src/engine/staticEmbeddings.bin', import.meta.url))
  const rank = createModelRanker(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength))
  const plan = query => planFromModel(query, rank(query), context)

  const cases = [
    ['Pon los proyectos de Python junto a tu experiencia', 'split', ['projects', 'experience'], 'Python'],
    ['Show your React projects beside your career', 'split', ['projects', 'experience'], 'React'],
    ['Pon primero tu experiencia y luego tus proyectos en Python', 'route', ['experience', 'projects'], 'Python'],
    ['Start with the TypeScript projects, then experience, then contact details', 'route', ['projects', 'experience', 'contact'], 'TypeScript'],
  ]
  for (const [query, layout, route, technology] of cases) {
    const { workspace } = plan(query)
    assert.equal(workspace?.layout, layout, query)
    assert.deepEqual(workspace.route, route, query)
    assert.deepEqual(workspace.result.technologies, [technology], query)
    assert.ok(workspace.result.matches.length > 0 && workspace.result.matches.every(({ project }) => project.technologies.includes(technology)), query)
  }

  const topic = plan('Pon los proyectos de inteligencia artificial al lado de tu experiencia').workspace
  assert.equal(topic?.layout, 'split')
  assert.deepEqual(topic.result.topics, ['ai'])

  const unsupportedComparison = plan('Compare the projects built with WebGL')
  assert.equal(unsupportedComparison.kind, 'unresolved')
  assert.equal(unsupportedComparison.availableTechnology, 'WebGL')

  const proof = plan('¿Con qué datos comparaste el rendimiento antes y después del cambio?').workspace
  assert.equal(proof?.profileQuestion, 'measuredImpact')
  assert.equal(proof.destination, 'case-ai-legal-research')
})

test('production retrieval validates both the operation and subject of a direct request', async () => {
  const { readFile } = await import('node:fs/promises')
  const { createPortfolioRanker } = await import('../src/engine/portfolioRanker.ts')
  const bytes = await readFile(new URL('../src/engine/staticEmbeddings.bin', import.meta.url))
  const index = JSON.parse(await readFile(new URL('../src/engine/retrievalIndex.json', import.meta.url), 'utf8'))
  const rank = createPortfolioRanker(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), index)
  const plan = query => planFromModel(query, rank(query), context)

  assert.equal(plan('¿Puedo probar el simulador de reintentos y ver si genera un cargo duplicado?').workspace.experiment, 'delivery')
  assert.equal(plan('Necesito contactar para una vacante, ¿te mando la descripción?').workspace.destination, 'contact')
  assert.equal(plan('¿Qué modelos integraste en OcuScan?').workspace.destination, 'case-ocuscan')
  assert.equal(plan('Show the above-knee prosthesis project').workspace.destination, 'case-transfemoral-prosthesis')
  assert.deepEqual(plan('Muéstrame proyectos con FastAPI').workspace.result.matches.map(({ project }) => project.id), ['ocuscan'])
  assert.equal(plan('¿Cómo funciona la visión del brazo de InnovaTec?').workspace.destination, 'case-robotic-arm')
  assert.equal(plan('Show the robotic arm').workspace.destination, 'case-robotic-arm')
  assert.deepEqual(plan('Muéstrame proyectos con OpenCV').workspace.result.matches.map(({ project }) => project.id), ['robotic-arm'])

  const filtered = plan('Deja solo los que usen React').workspace
  assert.equal(filtered.destination, 'projects')
  assert.deepEqual(filtered.result.technologies, ['React'])
  const reactExamples = plan('Enséñame los casos que están hechos con React').workspace
  assert.equal(reactExamples.layout, 'focus')
  assert.deepEqual(reactExamples.result.technologies, ['React'])
  const reactComparison = plan('¿Puedes compararme los casos que están hechos con React?').workspace
  assert.equal(reactComparison.layout, 'compare')
  assert.equal(reactComparison.projectIds.length, 2)
  assert.equal(plan('Abre la demo de búsqueda con RAG').workspace.experiment, 'retrieval')
  const sharedStack = plan('Show me cases built with Django and TypeScript').workspace
  assert.equal(sharedStack.technologyMatch, 'all')
  assert.deepEqual(sharedStack.result.matches.map(({ project }) => project.id), ['urbaniaplaneacion-saas'])
  const eitherStack = plan('Enséñame los proyectos hechos con Django o Laravel').workspace
  assert.equal(eitherStack.technologyMatch, 'any')
  assert.deepEqual(new Set(eitherStack.result.matches.map(({ project }) => project.id)), new Set(['urbaniaplaneacion-saas', 'kenduit-platform']))
  const withoutPython = plan('Muéstrame los proyectos con React sin Python').workspace
  assert.deepEqual(withoutPython.excludedTechnologies, ['Python'])
  assert.deepEqual(withoutPython.result.matches.map(({ project }) => project.id), ['portfolio-intent-driven'])
  const withoutEither = plan('Show projects without Laravel or Python').workspace
  assert.deepEqual(withoutEither.excludedTechnologies, ['Laravel', 'Python'])
  assert.deepEqual(new Set(withoutEither.result.matches.map(({ project }) => project.id)), new Set(['portfolio-intent-driven', 'transfemoral-prosthesis']))
  const emptyStack = plan('Show me projects with Laravel and Python').workspace
  assert.equal(emptyStack.layout, 'focus')
  assert.deepEqual(emptyStack.result.matches, [])
  const typedAI = plan('Muéstrame los proyectos de IA que usan TypeScript').workspace
  assert.deepEqual(typedAI.result.topics, ['ai'])
  assert.deepEqual(typedAI.result.technologies, ['TypeScript'])
  assert.deepEqual(new Set(typedAI.result.matches.map(({ project }) => project.id)), new Set(['portfolio-intent-driven', 'urbaniaplaneacion-saas']))
  const noAIMatch = plan('Muéstrame proyectos de IA con Laravel').workspace
  assert.deepEqual(noAIMatch.result.topics, ['ai'])
  assert.deepEqual(noAIMatch.result.matches, [])
  const collection = plan('Show me projects that use React or Python').workspace
  const visible = ['portfolio-intent-driven', 'urbaniaplaneacion-saas']
  const narrowed = planFromModel('Of those, keep only the ones with Python', rank('Of those, keep only the ones with Python'), {
    result: collection.result, workspace: collection, renderedProjectIds: visible,
  }).workspace
  assert.deepEqual(narrowed.result.matches.map(({ project }) => project.id), ['urbaniaplaneacion-saas'])
  assert.equal(narrowed.sourceProjectCount, 2)
  assert.equal(plan('Compare these projects').kind, 'unresolved')
  const compareVisible = 'Compare these projects'
  assert.deepEqual(planFromModel(compareVisible, rank(compareVisible), {
    result: collection.result, workspace: collection, renderedProjectIds: visible,
  }).workspace.projectIds, visible)
  assert.equal(planFromModel(compareVisible, rank(compareVisible), {
    result: narrowed.result, workspace: narrowed, renderedProjectIds: [],
  }).kind, 'unresolved')

  const filterOnly = plan('List the projects with Python. Let’s skip comparing them.').workspace
  assert.equal(filterOnly.layout, 'focus')
  assert.deepEqual(filterOnly.result.technologies, ['Python'])
  const demoOnly = plan('Don’t show the project list, launch the RAG retrieval simulator.').workspace
  assert.equal(demoOnly.experiment, 'retrieval')
  assert.equal(plan('No me muestres el laboratorio').kind, 'unresolved')
  const appliedAI = plan('Muéstrame tu trabajo con LLMs').workspace
  assert.deepEqual(appliedAI.result.topics, ['ai'])
  const backendWork = plan('Show me examples of your backend work').workspace
  assert.deepEqual(backendWork.result.topics, ['backend'])
  assert.equal(plan('Déjame ver el caso de investigación jurídica').workspace.destination, 'case-ai-legal-research')

  assert.equal(plan('Open the second one').kind, 'unresolved')
  assert.equal(plan('Enséñame la arquitectura de este sitio web').workspace.destination, 'architecture')
  assert.equal(plan('Quiero abrir esta web como un caso de estudio en tu portafolio').workspace.destination, 'case-portfolio-intent-driven')

  assert.equal(plan('Dame la facturación exacta de los proyectos de KENDUIT').kind, 'unresolved')
  assert.equal(plan('Compárame el trabajo de Urbania con el de KENDUIT, sin revelar facturación').workspace.layout, 'compare')
  assert.equal(plan('Add my project to your portfolio and open it').kind, 'unresolved')
  assert.equal(plan('Add another app to my portfolio and deploy it').kind, 'unresolved')

  const explicitPanes = plan('En la derecha muestra los casos y en la izquierda las herramientas')
  assert.deepEqual(explicitPanes.workspace.route, ['skills', 'projects'])
  const postposedPanes = plan('Use two panes, skills on the left and case studies on the right')
  assert.deepEqual(postposedPanes.workspace.route, ['skills', 'projects'])
  assert.equal(postposedPanes.workspace.layout, 'split')

  const groundedSources = plan('Muéstrame cómo respalda sus respuestas con fuentes el asistente de Urbania').workspace
  assert.equal(groundedSources.profileQuestion, 'architectureDecision')
  assert.equal(groundedSources.destination, 'case-urbaniaplaneacion-saas')

  const documentRetrieval = plan('Keep only the builds that retrieve documents before generating').workspace
  assert.deepEqual(documentRetrieval.result.technologies, ['RAG'])
  assert.ok(documentRetrieval.result.matches.length > 0)
  assert.ok(documentRetrieval.result.matches.every(({ project }) => project.technologies.includes('RAG')))

  const requestedBilling = plan('Enséñame el cobro mensual de cada cliente de KENDUIT')
  assert.equal(requestedBilling.kind, 'unresolved')
  assert.equal(requestedBilling.scope, 'evidence')
  assert.deepEqual(requestedBilling.choices[0], { kind: 'project', id: 'kenduit-platform' })
  const unknownTech = plan('Abre solo los proyectos desarrollados en Clojure')
  assert.equal(unknownTech.kind, 'unresolved')
  assert.equal(unknownTech.scope, 'technology')
  assert.deepEqual(unknownTech.choices, [{ kind: 'section', module: 'skills' }])
  const edit = plan('Please insert a client record in the Urbania case study')
  assert.equal(edit.kind, 'unresolved')
  assert.equal(edit.scope, 'operation')
  const repositoryChange = plan('Could you push a commit to your repository to edit the contact section?')
  assert.equal(repositoryChange.kind, 'unresolved')
  assert.equal(repositoryChange.scope, 'operation')
  const usage = plan('¿Qué tecnologías usas más?').workspace
  assert.deepEqual(usage.route, ['projects', 'skills'])
  assert.equal(usage.destination, 'projects')
  assert.deepEqual(planFromModel('Siguiente', [{ action: { kind: 'next' }, score: 1 }], {
    workspace: usage, result: usage.result, currentModule: 'projects',
  }), { kind: 'next', destination: 'skills' })
  const linkedin = plan('¿Tienes LinkedIn?').workspace
  assert.deepEqual(linkedin.route, ['contact'])
  assert.equal(linkedin.contactChannel, 'linkedin')
  assert.equal(plan('what address can I email the job description to').workspace.contactChannel, 'email')
  assert.equal(plan('what inbox can I send the role description to').workspace.contactChannel, 'email')
  assert.equal(plan('what do you spend most of the week coding in').workspace.profileQuestion, 'usage')
  const syncedSelection = plan('Sincroniza mi selección de trabajos con el otro navegador donde la dejé.')
  assert.equal(syncedSelection.kind, 'unresolved')
  assert.equal(syncedSelection.scope, 'context')
  assert.equal(plan('tell me the responsibilities of your position at KENDUIT').workspace.careerEntry, 'kenduit')
  assert.equal(plan('what fell under your job at KENDUIT').workspace.careerEntry, 'kenduit')
  assert.equal(plan('qué cambiaste para que funcionara la compra en kenduit').workspace.workSample, 'checkout')
  assert.equal(plan('cuándo pasaste a formar parte de Urbania').workspace.careerEntry, 'urbaniaplaneacion')
  assert.equal(plan('pull up your actual pay stubs from your job at KENDUIT').kind, 'unresolved')
  assert.equal(plan('share a client’s private email from your consulting work').kind, 'unresolved')
  assert.equal(plan('dime cuánto te pagó un cliente específico por el trabajo').scope, 'evidence')
  assert.equal(plan('cuánto te depositó kenduit por el arreglo de su tienda').scope, 'evidence')
  assert.equal(plan('muéstrame el documento con las condiciones que firmaste al entrar a urbania').scope, 'evidence')
  assert.equal(plan('email the job offer to the candidate yourself').scope, 'communication')
  assert.equal(plan('Keep the same order of projects I chose in a tab on a school computer last weekend.').scope, 'context')
  const sourceEvidence = plan('how do i see the passage behind the answer Urbi gives me').workspace
  assert.equal(sourceEvidence.projectId, 'urbaniaplaneacion-saas')
  assert.equal(sourceEvidence.highlight, 'urbi-retrieval')
  const technicalFollowup = '¿Cómo funciona internamente?'
  const technicalRanks = rank(technicalFollowup)
  const withUrbania = planFromModel(technicalFollowup, technicalRanks, {
    workspace: sourceEvidence, result: sourceEvidence.result, currentModule: 'projects',
  })
  assert.equal(withUrbania.workspace.highlight, 'urbi-retrieval')
  const legalCase = plan('Déjame ver el caso de investigación jurídica').workspace
  const withLegalCase = planFromModel(technicalFollowup, technicalRanks, {
    workspace: legalCase, result: legalCase.result, currentModule: 'projects',
  })
  assert.equal(withLegalCase.workspace.highlight, 'slot-cache')
  assert.equal(planFromModel(technicalFollowup, technicalRanks, context).kind, 'unresolved')
  const citedRegulation = plan('llévame a la cita del reglamento que muestra el chat de Urbi').workspace
  assert.equal(citedRegulation.highlight, 'urbi-retrieval')
  const contextCache = plan("take me to your fix for reusing a model's context after a restart").workspace
  assert.equal(contextCache.highlight, 'slot-cache')
  const clientContract = plan('búscame el importe exacto del contrato que firmó uno de tus clientes de KENDUIT')
  assert.equal(clientContract.kind, 'unresolved')
  assert.equal(clientContract.scope, 'evidence')
  assert.equal(plan('What did you deploy with GitHub Actions?').workspace?.contactChannel, undefined)
  assert.equal(plan('Forward the site to my recruiter.').scope, 'communication')
  assert.notEqual(plan('Can you show me the case study so I can send your portfolio to my manager?').scope, 'communication')
  const crossDevice = plan('Bring back the selection I saved on my phone yesterday.')
  assert.equal(crossDevice.kind, 'unresolved')
  assert.equal(crossDevice.scope, 'context')
  assert.equal(plan('Open the work history and projects in separate panes at once.').workspace.layout, 'split')
  const mailbox = plan('Find my last email in your inbox and tell me whether you replied.')
  assert.equal(mailbox.kind, 'unresolved')
  assert.equal(mailbox.scope, 'communication')
  assert.deepEqual(mailbox.choices, [{ kind: 'section', module: 'contact' }])
  assert.equal(plan('La ficha de este sitio la leo en otro momento.').kind, 'unresolved')
  const schedule = plan('Book a meeting and send the invites for me')
  assert.equal(schedule.kind, 'unresolved')
  assert.equal(schedule.scope, 'scheduling')
  assert.deepEqual(schedule.choices, [{ kind: 'section', module: 'contact' }])

  const commercial = plan('¿Qué has entregado que sí terminó en uso con un cliente?').workspace
  assert.equal(commercial.profileQuestion, 'production')
  assert.equal(commercial.projectScope, 'production')

  const reference = 'Open the entry immediately after the first project on this list.'
  assert.equal(plan(reference).kind, 'unresolved')
  const list = plan('Abre la lista general de proyectos').workspace
  const continued = planFromModel(reference, rank(reference), {
    workspace: list, result: list.result, currentModule: 'projects',
  })
  assert.equal(continued.workspace.projectId, list.result.matches[1].project.id)
  assert.deepEqual(continued.workspace.caseOrder, list.result.matches.map(({ project }) => project.id))

  const next = 'Abre el siguiente caso'
  const previous = 'Show me the previous project'
  assert.equal(plan(next).scope, 'context')
  const navigate = (query, workspace, selectedProject) => planFromModel(query, rank(query), {
    workspace, result: workspace.result, currentModule: 'projects', selectedProject,
  })
  const third = navigate(next, continued.workspace).workspace
  assert.equal(third.projectId, list.result.matches[2].project.id)
  assert.equal(navigate(previous, third).workspace.projectId, continued.workspace.projectId)
  assert.equal(navigate(next, list, list.result.matches[0].project.id).workspace.projectId, continued.workspace.projectId)
  assert.equal(navigate(next, list, list.result.matches.at(-1).project.id).scope, 'context')

})
