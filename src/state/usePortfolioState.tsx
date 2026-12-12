/* eslint-disable react-refresh/only-export-components -- Providers and their hooks share the contexts defined here. */
import { MAX_COMMAND_LENGTH } from '../engine/hybridContract'
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { explore } from '../engine/semanticEngine'
import type { Exploration, Topic } from '../engine/semanticEngine'
import type { Destination, IntentPlan, Module, Workspace } from '../engine/intentPlanner'
import { planFromModel } from '../engine/modelPlanner'
import type { ModelRank } from '../engine/modelClient'
import type { ModelAction } from '../engine/modelCorpus'
import { translations } from '../i18n/translations'
import { experiences } from '../data/portfolioData'
import { presentWorkspace, publicDestination, type PublicDestination } from '../engine/publicNavigation'

export type Language = 'en' | 'es'

type ActiveWorkspace = Workspace & { query: string }
type Navigation = PublicDestination & { view?: ActiveWorkspace }

function workspaceDestination(view: Workspace, module: Module): Destination {
  if (module === 'experience' && view.careerEntry) return `work-${view.careerEntry}`
  if (module === 'contact' && view.contactChannel) return `contact-${view.contactChannel}`
  if (module === 'projects' && view.highlight) return `evidence-${view.highlight}`
  if (module === 'projects' && view.projectId) {
    return view.workSample ? `evidence-${view.projectId}-${view.workSample}` : `case-${view.projectId}`
  }
  return module
}

function expandedDestination(target: PublicDestination | null) {
  if (target?.projectId) return { kind: 'project' as const, id: target.projectId }
  if (target?.experienceId) return { kind: 'experience' as const, id: target.experienceId }
  return null
}
const profiles: Topic[] = ['ai', 'backend', 'cloud', 'frontend']
const PortfolioContext = createContext<{
  result: Exploration | null
  mapResult: Exploration | null
  setMapResult: (result: Exploration | null) => void
  startCommand: () => AbortController
  decodeCommand: (query: string, ranks: ModelRank[], executing?: boolean) => IntentPlan
  applyCommand: (query: string, plan: IntentPlan) => boolean
  executeAction: (action: ModelAction, label: string) => boolean
  restoreWorkspace: () => void
  openProjectCatalog: () => void
  openSection: (destination: Module | 'hero') => void
  commitNavigation: (navigation: Navigation) => void
  moveTo: (destination: Module) => void
  swapPanels: () => void
  selectProject: (selection: { projectId: string; caseOrder: string[] } | null) => void
  rememberRenderedProjects: (projectIds: string[]) => void
  workspace: ActiveWorkspace | null
  navigation: Navigation | null
  catalogVersion: number
  state: { priorityProjects: string[]; priorityExperience: string[]; selectedProject: string | null; expandedProject: string | null; expandedExperience: string | null }
  dispatch: (action: { type: 'EXPAND_PROJECT'; projectId: string } | { type: 'EXPAND_EXPERIENCE'; experienceId: string } | { type: 'CLOSE_EXPANDED' }) => void
} | null>(null)

const LanguageContext = createContext<{
  language: Language
  setLanguage: (language: Language) => void
  t: (key: string) => string
} | null>(null)

export function PortfolioProvider({ children }: { children: ReactNode }) {
  const [initialDestination] = useState(() => location.hash ? publicDestination(location.hash) : null)
  const [result, setResult] = useState<Exploration | null>(() => {
    const profile = profiles.find(item => item === new URLSearchParams(window.location.search).get('focus'))
    return profile ? explore('', profile) : null
  })
  const [expanded, setExpanded] = useState<{ kind: 'project' | 'experience'; id: string } | null>(
    () => expandedDestination(initialDestination),
  )
  const [mapResult, setMapResult] = useState<Exploration | null>()
  const [workspace, setWorkspace] = useState<ActiveWorkspace | null>(null)
  const [navigation, setNavigation] = useState<Navigation | null>(initialDestination)
  const [catalogVersion, setCatalogVersion] = useState(0)
  const [selection, setSelection] = useState<{ result: Exploration | null; projectId: string; caseOrder: string[] } | null>(null)
  const renderedProjects = useRef<{ result: Exploration | null; workspace: Workspace | null; projectIds: string[] }>(null)
  const command = useRef<AbortController | null>(null)
  // Keep the console state in memory so shared URLs contain only the destination.
  const visits = useRef(new Map<string, { hash: string; view: ActiveWorkspace }>())

  const commitNavigation = useCallback((target: Navigation) => {
    const url = new URL(location.href)
    if (target.destination !== 'hero' || url.hash) url.hash = target.destination
    const currentVisit = url.href === location.href ? history.state?.portfolioVisit : null
    const state = { ...history.state, portfolioVisit: null as string | null }
    if (target.view) {
      const visit = visits.current.has(currentVisit) ? currentVisit : Math.random().toString(36).slice(2)
      visits.current.set(visit, { hash: url.hash, view: target.view })
      state.portfolioVisit = visit
    } else if (currentVisit) {
      visits.current.delete(currentVisit)
    }
    if (url.href !== location.href && (location.hash.startsWith('#demo-')
      || ['#architecture', '#experiments', '#ranking-trace'].includes(location.hash))) history.replaceState(state, '', url)
    else if (url.href !== location.href) history.pushState(state, '', url)
    else if (history.state?.portfolioVisit !== state.portfolioVisit) history.replaceState(state, '', url)
  }, [])

  useEffect(() => {
    function restoreDestination() {
      const target = publicDestination(location.hash)
      if (!target) return
      command.current?.abort()
      const visit = visits.current.get(history.state?.portfolioVisit)
      const view = visit?.hash === location.hash ? visit.view : undefined
      setWorkspace(view ?? null)
      const profile = profiles.find(item => item === new URLSearchParams(location.search).get('focus'))
      setResult(view?.result ?? (profile ? explore('', profile) : null))
      setExpanded(expandedDestination({
        ...target,
        projectId: target.projectId ?? view?.projectId,
        experienceId: target.experienceId ?? experiences.find(role => role.id === view?.careerEntry)?.id,
      }))
      setSelection(null)
      if (target.catalog && !view) setCatalogVersion(version => version + 1)
      setNavigation({ ...target, view })
    }
    window.addEventListener('hashchange', restoreDestination)
    return () => window.removeEventListener('hashchange', restoreDestination)
  }, [])

  function writeProfile(profile?: Topic) {
    const url = new URL(window.location.href)
    if (profile) url.searchParams.set('focus', profile)
    else url.searchParams.delete('focus')
    if (url.href !== window.location.href) history.replaceState(history.state, '', url)
  }

  function resetWorkspace(destination: Module | 'hero') {
    command.current?.abort()
    writeProfile()
    setWorkspace(null)
    setResult(null)
    setExpanded(null)
    setSelection(null)
    if (destination === 'projects') setCatalogVersion(version => version + 1)
    setNavigation({ destination, module: destination, catalog: destination === 'projects' ? true : undefined })
  }

  function moveTo(destination: Module) {
    command.current?.abort()
    setNavigation({
      destination: workspace ? workspaceDestination(workspace, destination) : destination,
      module: destination,
      view: workspace ?? undefined,
    })
  }

  const activeSelection = selection?.result === result ? selection : null
  const selectedProject = activeSelection?.projectId ?? null
  function getIntentContext(executing = false) {
    const rendered = executing ? renderedProjects.current : null
    const hasProjectView = workspace?.route.includes('projects') || activeSelection || navigation?.catalog
    const renderedProjectIds = hasProjectView && rendered?.result === result && rendered.workspace === workspace
      ? rendered.projectIds : undefined
    return {
      result, workspace, renderedProjectIds,
      currentModule: navigation?.module === 'hero' ? undefined : navigation?.module,
      selectedProject: expanded?.kind === 'project' ? expanded.id : selectedProject ?? undefined,
      visibleCaseOrder: activeSelection?.caseOrder,
    }
  }

  function applyCommand(query: string, plan: IntentPlan) {
    if (plan.kind === 'unresolved') return false
    if (plan.kind === 'restore') resetWorkspace('hero')
    if (plan.kind === 'next') moveTo(plan.destination)
    if (plan.kind === 'workspace') {
      const view = presentWorkspace(plan.workspace)
      const experience = experiences.find(role => role.id === view.careerEntry)
      const activeView = { ...view, query: query.trim().slice(0, MAX_COMMAND_LENGTH) }
      writeProfile()
      setWorkspace(activeView)
      if (view.route.includes('search')) setMapResult(undefined)
      setExpanded(view.projectId ? { kind: 'project', id: view.projectId }
        : experience ? { kind: 'experience', id: experience.id } : null)
      setResult(view.result)
      setNavigation({ destination: workspaceDestination(view, view.route[0]), module: view.route[0], view: activeView })
    }
    return true
  }

  return <PortfolioContext.Provider value={{
    result,
    mapResult: mapResult === undefined ? result : mapResult,
    setMapResult,
    workspace,
    navigation,
    catalogVersion,
    decodeCommand(query, ranks, executing) { return planFromModel(query, ranks, getIntentContext(executing)) },
    applyCommand,
    restoreWorkspace: () => resetWorkspace('hero'),
    openProjectCatalog: () => resetWorkspace('projects'),
    openSection: resetWorkspace,
    commitNavigation,
    moveTo,
    swapPanels() {
      command.current?.abort()
      if (workspace?.layout !== 'split') return
      const view = { ...workspace, route: [...workspace.route].reverse() }
      setWorkspace(view)
      const visit = visits.current.get(history.state?.portfolioVisit)
      if (visit?.hash === location.hash) visit.view = view
    },
    selectProject(selection) {
      command.current?.abort()
      setExpanded(null)
      setSelection(selection && { ...selection, result })
      if (selection) {
        setNavigation({
          destination: `case-${selection.projectId}`,
          module: 'projects',
          view: workspace ?? undefined,
          catalog: navigation?.catalog,
        })
      }
    },
    rememberRenderedProjects(projectIds) { renderedProjects.current = { result, workspace, projectIds } },
    executeAction(action, label) {
      command.current?.abort()
      return applyCommand(label, planFromModel(label, [{ action, score: 1 }], getIntentContext(true), false))
    },
    startCommand() {
      command.current?.abort()
      const next = new AbortController()
      command.current = next
      return next
    },
    state: {
      priorityProjects: result?.matches.map(match => match.project.id) ?? [],
      priorityExperience: result?.experienceIds ?? [],
      selectedProject,
      expandedProject: expanded?.kind === 'project' ? expanded.id : null,
      expandedExperience: expanded?.kind === 'experience' ? expanded.id : null,
    },
    dispatch(action) {
      if (action.type === 'EXPAND_PROJECT') setExpanded({ kind: 'project', id: action.projectId })
      else if (action.type === 'EXPAND_EXPERIENCE') setExpanded({ kind: 'experience', id: action.experienceId })
      else setExpanded(null)
    },
  }}>{children}</PortfolioContext.Provider>
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => {
    try { return localStorage.getItem('portfolio-language') === 'es' ? 'es' : 'en' }
    catch { return 'en' }
  })
  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  return <LanguageContext.Provider value={{ language, setLanguage(value) {
    try { localStorage.setItem('portfolio-language', value) } catch { /* Storage can be disabled. */ }
    setLanguage(value)
  }, t(key) {
    const value = translations[key]?.[language]
    return (Array.isArray(value) ? value[0] : value) ?? key
  } }}>{children}</LanguageContext.Provider>
}

export function usePortfolio() {
  const context = useContext(PortfolioContext)
  if (!context) throw new Error('PortfolioProvider is required')
  return context
}

export function useLanguage() {
  const context = useContext(LanguageContext)
  if (!context) throw new Error('LanguageProvider is required')
  return context
}
