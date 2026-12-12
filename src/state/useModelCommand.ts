import { MAX_COMMAND_LENGTH } from '../engine/hybridContract'
import { useCallback, useEffect, useRef, useState } from 'react'
import { modelIsReady, rankWithModel } from '../engine/modelClient'
import { usingQwen } from '../engine/qwenExperiment'
import { resolveHostedCommand } from '../engine/hybridClient'
import type { ModelRank } from '../engine/modelClient'
import type { IntentPlan } from '../engine/intentPlanner'
import { useLanguage, usePortfolio } from './usePortfolioState'

type Snapshot = { query: string; ranks?: ModelRank[]; error?: boolean }

export function useModelCommand(query: string, preview = true) {
  const { language } = useLanguage()
  const { decodeCommand, applyCommand, startCommand, workspace } = usePortfolio()
  const current = useRef(0)
  const activeRequest = useRef<AbortController | null>(null)
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const [execution, setExecution] = useState<{
    query: string
    phase: 'running' | 'hosted' | 'unresolved' | 'error'
    unresolved?: Extract<IntentPlan, { kind: 'unresolved' }>
  }>()
  const key = query.trim().slice(0, MAX_COMMAND_LENGTH)
  const view = snapshot?.query === key ? snapshot : undefined
  const canPreview = preview && modelIsReady() && !(import.meta.env.DEV && usingQwen())

  useEffect(() => {
    if (!canPreview || !key) return
    let active = true
    const timer = window.setTimeout(() => {
      if (import.meta.env.DEV && usingQwen()) return
      rankWithModel(key).then(ranks => {
        if (active) setSnapshot({ query: key, ranks })
      }).catch(() => {
        if (active) setSnapshot({ query: key, error: true })
      })
    }, 280)
    return () => { active = false; clearTimeout(timer) }
  }, [key, canPreview])

  useEffect(() => () => { current.current++; activeRequest.current?.abort() }, [])

  const cancel = useCallback(() => {
    current.current++
    activeRequest.current?.abort()
    setExecution(undefined)
  }, [])

  async function submit(value: string, onSuccess?: () => void) {
    const request = value.trim().slice(0, MAX_COMMAND_LENGTH)
    if (!request) return
    const id = ++current.current
    const controller = startCommand()
    activeRequest.current = controller
    setExecution({ query: request, phase: 'running' })
    try {
      const ranks = await rankWithModel(request)
      if (current.current !== id || controller.signal.aborted) return
      setSnapshot({ query: request, ranks })
      let plan = decodeCommand(request, ranks, true)
      const endpoint = import.meta.env.VITE_PORTFOLIO_AI_URL
      if (endpoint && ranks[0]?.hostedRoute && !(plan.kind === 'unresolved' && (plan.scope || plan.tone))) {
        setExecution({ query: request, phase: 'hosted' })
        plan = await resolveHostedCommand({
          endpoint, query: request, ranks, localPlan: plan, decode: decodeCommand,
          language, active: workspace, signal: controller.signal,
        })
      }
      if (current.current !== id || controller.signal.aborted) return
      if (plan.kind === 'unresolved') {
        setExecution({ query: request, phase: 'unresolved', unresolved: plan })
      } else if (applyCommand(request, plan)) {
        setExecution(undefined)
        onSuccess?.()
      }
    } catch {
      if (current.current === id && !controller.signal.aborted) setExecution({ query: request, phase: 'error' })
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null
      if (current.current === id && controller.signal.aborted) setExecution(undefined)
    }
  }

  const activeExecution = execution?.query === key ? execution : undefined
  const hosted = activeExecution?.phase === 'hosted'
  const running = hosted || activeExecution?.phase === 'running'
  const unresolved = activeExecution?.unresolved
  const guide = unresolved
    ? { tone: unresolved.tone ?? 'neutral', scope: unresolved.scope, availableTechnology: unresolved.availableTechnology,
      choices: unresolved.choices, hostedAnswer: unresolved.hostedAnswer } as const
    : undefined
  const plan = view?.ranks ? decodeCommand(key, view.ranks) : null
  const es = language === 'es'
  const feedback = !key ? ''
    : activeExecution?.phase === 'error' || (view?.error && !running)
      ? (es ? 'El modelo local no se pudo cargar. Puedes reintentar.' : 'The local model failed to load. You can retry.')
    : guide ? ''
    : hosted ? (es ? 'Consultando la IA…' : 'Consulting the AI…')
    : running || (canPreview && !view?.ranks)
      ? (modelIsReady() ? (es ? 'Interpretando…' : 'Interpreting…') : (es ? 'Cargando el modelo local…' : 'Loading the local model…'))
      : preview && !canPreview ? (es ? 'Pulsa Enter para aplicar la consulta.' : 'Press Enter to apply the request.') : ''

  return { cancel, submit, running, plan, feedback, guide }
}
