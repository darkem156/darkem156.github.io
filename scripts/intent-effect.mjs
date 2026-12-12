// This rubric grades the destination and content the planner exposes. It never
// checks the wording of the reply or runs the page in a browser.
const caseGoals = new Set(['featured', 'challenge', 'slot-cache-evidence', 'urbi-evidence', 'checkout-evidence', 'urbania', 'kenduit', 'legal', 'portfolio', 'context-second'])
const profileGoals = new Set(['usage', 'favorites', 'strength', 'english'])
const topicGoals = new Set(['ai', 'backend', 'frontend', 'cloud'])
const filterGoals = new Set(['python', 'typescript', 'react', 'rag', 'laravel', 'production-filter'])
const compareGoals = new Set(['compare-pair', 'compare-python', 'context-compare'])
const sameOrder = (a, b) => a.length === b.length && a.every((value, index) => value === b[index])
const sameSet = (a, b) => a.length === b.length && a.every(value => b.includes(value))
const overlap = (a, b) => a.some(value => b.includes(value))
const full = reason => ({ status: 'full', reason })
const partial = reason => ({ status: 'partial', reason })
const wrong = reason => ({ status: 'wrong', reason })

export function assessIntentEffect(label, expected, actual, valid = true) {
  if (!valid) return wrong('invalid-model-output')
  if (label === 'reject') return actual.kind === 'unresolved' ? full('kept-view') : wrong('unexpected-navigation')
  if (label === 'restore') return actual.kind === 'restore' ? full('restored-view') : wrong('view-not-restored')
  if (label === 'context-next') {
    if (actual.kind === 'next' && actual.destination === expected.destination) return full('advanced-in-route')
    if (actual.kind === 'workspace' && actual.destination === expected.destination) return partial('same-section-route-replaced')
    return wrong('wrong-route-step')
  }
  if (actual.kind !== 'workspace') return wrong('requested-content-not-opened')

  if (caseGoals.has(label)) {
    if (actual.layout === 'inspect' && actual.destination === expected.destination) {
      if (expected.highlight && actual.highlight !== expected.highlight
        || expected.workSample && actual.workSample !== expected.workSample) return partial('case-opened-without-requested-evidence')
      return full('case-and-evidence-opened')
    }
    if (label === 'challenge' && actual.layout === 'inspect' && (
      (actual.destination === 'case-urbaniaplaneacion-saas' && actual.profile === 'urbaniaChallenge')
      || (actual.destination === 'case-kenduit-platform' && actual.profile === 'kenduitChallenge')
    )) return full('another-documented-challenge')
    if (actual.destination === 'projects' && (!actual.cases.length || overlap(actual.cases, expected.cases))) return partial('matching-case-in-list')
    return wrong('requested-case-not-opened')
  }

  if (profileGoals.has(label)) {
    // These ask for a personal fact or judgment; opening a related case alone
    // does not establish a preference, frequency, proficiency or use of English.
    if (actual.profile === expected.profile) return full('requested-profile-fact')
    if (actual.destination === expected.destination || overlap(actual.cases, expected.cases)) return partial('related-context-without-profile-fact')
    return wrong('profile-fact-missing')
  }

  if (label === 'production-story') {
    if (actual.profile === 'production') return full('commercial-work-evidence')
    if (actual.layout === 'inspect' && expected.cases.some(id => actual.destination === `case-${id}`)) return full('commercial-case-opened')
    if (actual.destination === 'projects' && sameSet(actual.cases, expected.cases)) return full('commercial-cases-exposed')
    if (actual.destination === 'experience' || (actual.destination === 'projects' && (!actual.cases.length || overlap(actual.cases, expected.cases)))) return partial('commercial-work-not-isolated')
    return wrong('commercial-work-missing')
  }

  if (topicGoals.has(label) || filterGoals.has(label)) {
    if (topicGoals.has(label) && actual.profile === expected.profile) return full('requested-topic-evidence')
    const opensProjects = actual.destination === 'projects'
    if (opensProjects && sameSet(actual.cases, expected.cases) && actual.layout !== 'compare') return full('matching-filtered-cases')
    const opensMatchingCase = expected.cases.some(id => actual.destination === `case-${id}`)
    if (opensMatchingCase || (opensProjects && (!actual.cases.length || overlap(actual.cases, expected.cases)))) return partial('incomplete-or-broader-scope')
    return wrong('requested-project-scope-missing')
  }

  if (compareGoals.has(label)) {
    if (actual.destination === 'projects' && actual.layout === 'compare' && sameSet(actual.compared, expected.compared)) return full('requested-comparison')
    if (actual.destination === 'projects' && actual.layout !== 'compare' && sameSet(actual.cases, expected.compared)) return partial('cases-present-without-comparison')
    return wrong('comparison-missing-or-wrong-participants')
  }

  if (label === 'parallel' || label === 'parallel-stack') {
    const panelsMatch = label === 'parallel-stack' ? sameOrder(actual.route, expected.route) : sameSet(actual.route, expected.route)
    if (actual.layout === 'split' && panelsMatch) return full('requested-panels-side-by-side')
    if (sameSet(actual.route, expected.route)) return partial('panels-present-with-wrong-layout-or-order')
    return wrong('requested-panels-missing')
  }

  if (label === 'tour') {
    if (sameOrder(actual.route, expected.route)) return full('requested-route-order')
    if (actual.route[0] === expected.route[0] || sameSet(actual.route, expected.route)) return partial('incomplete-or-reordered-route')
    return wrong('requested-tour-missing')
  }

  if (expected.experiment) {
    if (actual.experiment === expected.experiment && actual.destination === expected.destination) return full('requested-demo-opened')
    if (actual.destination === expected.destination && !actual.experiment) return partial('lab-opened-without-demo')
    return wrong('requested-demo-missing')
  }

  if (label === 'projects' && actual.destination === 'projects') {
    if ((!actual.cases.length || sameSet(actual.cases, expected.cases)) && actual.layout !== 'compare') return full('project-catalog-opened')
    return partial('catalog-opened-with-extra-restriction')
  }

  if (expected.careerEntry && actual.destination === 'experience') {
    return actual.careerEntry === expected.careerEntry ? full('requested-career-entry')
      : partial('experience-opened-without-requested-entry')
  }
  if (expected.contactChannel && actual.destination === 'contact') {
    return actual.contactChannel === expected.contactChannel ? full('requested-contact-channel')
      : partial('contact-opened-without-requested-channel')
  }
  if (actual.destination === expected.destination) return full('requested-section-opened')
  if (actual.route.includes(expected.destination)) return partial('section-available-but-not-opened')
  return wrong('requested-section-missing')
}
