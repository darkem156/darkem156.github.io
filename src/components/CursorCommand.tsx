import { MAX_COMMAND_LENGTH } from '../engine/hybridContract'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useLanguage, usePortfolio } from '../state/usePortfolioState'
import type { Module } from '../engine/intentPlanner'
import { useModelCommand } from '../state/useModelCommand'
import CommandGuide from './CommandGuide'

const examples = {
  en: ['What tools do you use day to day?', 'What have you built for paying clients?', 'Compare Urbania Planeación SaaS and KENDUIT Platform'],
  es: ['¿Con qué herramientas trabajas en el día a día?', '¿Qué has hecho para clientes reales?', 'Compara Urbania Planeación SaaS con KENDUIT Platform'],
}

export default function CursorCommand() {
  const { workspace, restoreWorkspace } = usePortfolio()
  const { language, t } = useLanguage()
  const es = language === 'es'
  const dialog = useRef<HTMLDialogElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const anchor = useRef<{ x: number; y: number } | null>(null)
  const [command, setCommand] = useState('')
  const [opened, setOpened] = useState(false)
  const { plan, submit, cancel, running, feedback, guide } = useModelCommand(command, opened)
  const sectionLabel = (module: Module) => t(`nav.${module}`)

  const open = useCallback((point?: { x: number; y: number } | null) => {
    const panel = dialog.current
    if (!panel || panel.open) return
    setCommand('')
    setOpened(true)
    if (point && matchMedia('(pointer:fine) and (min-width: 701px)').matches) {
      const width = Math.min(480, innerWidth - 32)
      const height = 380
      const left = Math.min(innerWidth - width - 16, Math.max(16, point.x + 16))
      const top = Math.min(Math.max(16, innerHeight - height - 16), Math.max(16, point.y + 15))
      panel.style.setProperty('--command-x', `${left}px`)
      panel.style.setProperty('--command-y', `${top}px`)
      panel.dataset.anchored = 'true'
    } else {
      delete panel.dataset.anchored
    }
    panel.showModal()
    field.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    const abort = new AbortController()
    const options = { signal: abort.signal }
    window.addEventListener('pointermove', event => {
      if (event.pointerType !== 'touch') anchor.current = { x: event.clientX, y: event.clientY }
    }, { ...options, passive: true })
    window.addEventListener('keydown', event => {
      if (event.defaultPrevented || event.isComposing || dialog.current?.open) return
      const shortcut = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k'
      if (!shortcut) return
      event.preventDefault()
      if (!event.repeat) open(anchor.current)
    }, options)
    window.addEventListener('click', event => {
      if (!event.altKey || event.defaultPrevented || dialog.current?.open || event.button !== 0) return
      event.preventDefault()
      event.stopPropagation()
      open({ x: event.clientX, y: event.clientY })
    }, { ...options, capture: true })
    return () => abort.abort()
  }, [open])

  function launch(value: string) {
    if (!value.trim()) return
    setCommand(value)
    void submit(value, () => dialog.current?.close())
  }

  return <>
    <div className="command-dock">
      {workspace && <button className="command-reset" type="button" onClick={restoreWorkspace} aria-label={es ? 'Restaurar vista original' : 'Restore original view'}>↶</button>}
      <button className="command-launcher" type="button" aria-haspopup="dialog" aria-expanded={opened} aria-keyshortcuts="Control+k Meta+k" onClick={() => open()}>
        <span className="command-reticle" aria-hidden="true" /><span className="command-launcher-label">{es ? 'Comando' : 'Command'}</span><kbd>Ctrl K</kbd>
      </button>
    </div>
    <dialog id="portfolio-command" ref={dialog} className="cursor-command" aria-labelledby="command-title" onClose={() => { cancel(); setOpened(false) }} onKeyDownCapture={event => {
      if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
        event.preventDefault()
        event.currentTarget.close()
      }
    }} onClick={event => {
      if (event.target === event.currentTarget) event.currentTarget.close()
    }}>
      <div className="command-body">
        <header>
          <span className="command-reticle" aria-hidden="true" />
          <h2 id="command-title">{es ? 'Cursor de comandos' : 'Command cursor'}</h2>
          <button type="button" className="command-close" onClick={() => dialog.current?.close()} aria-label={es ? 'Cerrar comandos' : 'Close commands'}>×</button>
        </header>
        <form role="search" aria-label={es ? 'Comandos del portafolio' : 'Portfolio commands'} onSubmit={event => { event.preventDefault(); launch(command) }}>
          <label className="sr-only" htmlFor="cursor-query">{es ? 'Escribe un comando' : 'Type a command'}</label>
          <input ref={field} id="cursor-query" type="search" autoComplete="off" maxLength={MAX_COMMAND_LENGTH} value={command}
            placeholder={es ? '¿Qué quieres explorar?' : 'What do you want to explore?'}
            onChange={event => { cancel(); setCommand(event.target.value) }}
            onKeyDown={event => {
              if (event.key !== 'ArrowUp' || command || !workspace) return
              event.preventDefault()
              setCommand(workspace.query)
            }}
          />
          <button type="submit" disabled={!command.trim() || running}>{es ? 'Ejecutar' : 'Run'} <kbd>↵</kbd></button>
        </form>
        {plan?.kind === 'workspace' && <div className="command-preview" aria-live="polite">
          <span>{es ? 'La interfaz abrirá' : 'The interface will open'}</span>
          <ol>{plan.workspace.route.map(module => <li key={module}>{sectionLabel(module)}</li>)}</ol>
          {plan.workspace.layout === 'split' && <p>{es ? 'Vista en paralelo' : 'Side-by-side view'}</p>}
          {plan.workspace.projectIds && <p>{es ? 'Comparar' : 'Compare'} · {plan.workspace.projectIds.length} {es ? 'proyectos' : 'projects'}</p>}
        </div>}
        {plan?.kind === 'next' && <p className="command-preview">{es ? 'Siguiente' : 'Next'} · {sectionLabel(plan.destination)}</p>}
        {plan?.kind === 'restore' && <p className="command-preview">{es ? 'Volver a la vista original' : 'Restore the original view'}</p>}
        {feedback && <p role="status" className="command-feedback">{feedback}</p>}
        {guide ? <CommandGuide {...guide} onPick={() => dialog.current?.close()} /> : <div className="command-examples">
          {examples[language].map(example => <button type="button" key={example} onClick={() => launch(example)}>{example}</button>)}
          {workspace && <button type="button" onClick={() => { cancel(); dialog.current?.close(); restoreWorkspace() }}>{es ? 'Restaurar la vista original' : 'Restore the original view'}</button>}
        </div>}
        <footer><span><kbd>Esc</kbd> {es ? 'cerrar' : 'close'}</span><span className="command-pointer-hint"><kbd>Alt</kbd> + {es ? 'clic para abrir junto al cursor' : 'click to open by the cursor'}</span></footer>
      </div>
    </dialog>
  </>
}
