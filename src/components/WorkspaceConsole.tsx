import { MAX_COMMAND_LENGTH } from '../engine/hybridContract'
import { useEffect, useRef, useState } from 'react'
import { profileAnswers } from '../data/profileAnswers'
import { useModelCommand } from '../state/useModelCommand'
import { useLanguage, usePortfolio } from '../state/usePortfolioState'
import CommandGuide from './CommandGuide'
import WorkspaceReply from './WorkspaceReply'

export default function WorkspaceConsole() {
  const { language, t } = useLanguage()
  const { workspace, navigation, moveTo, restoreWorkspace, openProjectCatalog, swapPanels } = usePortfolio()
  const es = language === 'es'
  const bar = useRef<HTMLElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const source = workspace?.result
  const [edit, setEdit] = useState({ source, text: workspace?.query ?? '' })
  const [reply, setReply] = useState<{ source: typeof source; open: boolean }>()
  const query = edit.source === source ? edit.text : workspace?.query ?? ''
  const open = reply && reply.source === source ? reply.open : false
  const { submit, cancel, running, feedback, guide } = useModelCommand(query, false)
  const showingPanel = open || Boolean(guide)
  const answerTitle = workspace?.profileQuestion && profileAnswers[workspace.profileQuestion].title[language]

  const active = navigation?.module ?? workspace?.route[0]
  const activeIndex = workspace?.route.findIndex(module => module === active) ?? -1
  const current = workspace?.route[activeIndex] ?? workspace?.route[0]
  const next = workspace?.route[activeIndex + 1]
  const hasCatalogExit = workspace?.route.includes('projects') && Boolean(workspace.projectId || workspace.result.matches.length
    || workspace.technologyMatch || workspace.sourceProjectCount !== undefined)
  const sectionName = (module: NonNullable<typeof current>) => t(`nav.${module}`)

  function showReply(show: boolean) {
    setReply({ source, open: show })
  }

  function visit(module: NonNullable<typeof current>) {
    cancel()
    showReply(false)
    moveTo(module)
  }

  useEffect(() => {
    if (!showingPanel) return
    function dismiss(event: PointerEvent | KeyboardEvent) {
      if (event instanceof KeyboardEvent) {
        if (event.key !== 'Escape' || event.defaultPrevented) return
        if (bar.current?.contains(document.activeElement)) toggle.current?.focus()
      } else if (bar.current?.contains(event.target as Node)) return
      cancel()
      setReply({ source, open: false })
    }
    const onScrollGesture = (event: WheelEvent | TouchEvent) => {
      if (!bar.current?.contains(event.target as Node)) {
        cancel()
        setReply({ source, open: false })
      }
    }
    window.addEventListener('wheel', onScrollGesture, { passive: true })
    window.addEventListener('touchmove', onScrollGesture, { passive: true })
    window.addEventListener('pointerdown', dismiss)
    window.addEventListener('keydown', dismiss)
    return () => {
      window.removeEventListener('wheel', onScrollGesture)
      window.removeEventListener('touchmove', onScrollGesture)
      window.removeEventListener('pointerdown', dismiss)
      window.removeEventListener('keydown', dismiss)
    }
  }, [showingPanel, source, cancel])

  return <aside ref={bar} hidden={!workspace} className="workspace-bar" aria-label={es ? 'Consola del portafolio' : 'Portfolio console'} data-running={running}>
    <form className="workspace-command" onSubmit={event => {
      event.preventDefault()
      if (open) showReply(false)
      void submit(query)
    }}>
      <label className="sr-only" htmlFor="workspace-command">{es ? 'Pregunta al portafolio' : 'Ask the portfolio'}</label>
      <span className="prompt-sign" aria-hidden="true">&gt;_</span>
      <input id="workspace-command" value={query} maxLength={MAX_COMMAND_LENGTH} autoComplete="off"
        placeholder={es ? '¿Qué quieres explorar ahora?' : 'What would you like to explore next?'}
        onChange={event => { cancel(); setEdit({ source, text: event.target.value }); if (open) showReply(false) }}
        onFocus={event => event.target.select()} />
      <button type="submit" disabled={!query.trim() || running}>{es ? 'Ejecutar' : 'Run'} <span aria-hidden="true">↵</span></button>
    </form>
    {workspace && current && <div className="workspace-lower" data-catalog-exit={hasCatalogExit}>
      <div className="workspace-location">
        {workspace.route.length > 1
          ? <div className="workspace-picker">
            <label htmlFor="workspace-section">{es ? 'Recorrido' : 'Route'}</label>
            <select id="workspace-section" value={activeIndex < 0 ? '' : current} onChange={event => {
              const destination = workspace.route.find(module => module === event.target.value)
              if (destination) visit(destination)
            }}>
              {activeIndex < 0 && <option value="" disabled>{es ? 'Ir a…' : 'Go to…'}</option>}
              {workspace.route.map(module => <option key={module} value={module}>{sectionName(module)}</option>)}
            </select>
          </div>
          : <p className="workspace-current"><span>{es ? 'Al frente' : 'In focus'}</span> <strong>{sectionName(current)}</strong></p>}
        {workspace.layout !== 'split' && next && activeIndex >= 0 && <button className="workspace-next" type="button"
          onClick={() => visit(next)}>
          {es ? 'Ir a' : 'Go to'} {sectionName(next)} <span aria-hidden="true">→</span>
        </button>}
      </div>
      <div className="workspace-actions">
        {workspace.layout === 'split' && <button type="button" className="workspace-swap" aria-label={es ? 'Intercambiar' : 'Swap panels'} onClick={() => { cancel(); showReply(false); swapPanels() }}>
          <span className="workspace-swap-wide">{es ? 'Intercambiar' : 'Swap panels'}</span>
          <span className="workspace-swap-icon" aria-hidden="true">⇄</span>
        </button>}
        <button ref={toggle} type="button" aria-expanded={open} aria-controls="workspace-reply"
          onClick={() => { cancel(); showReply(!open) }}>{es ? 'Respuesta' : 'Answer'} <span aria-hidden="true">{open ? '▴' : '▾'}</span></button>
        {hasCatalogExit
          ? <button className="workspace-catalog" type="button" aria-label={es ? 'Todos los proyectos' : 'All projects'} onClick={() => { cancel(); openProjectCatalog() }}>
            <span className="workspace-catalog-wide">{es ? 'Todos los proyectos' : 'All projects'}</span>
            <span className="workspace-catalog-short" aria-hidden="true">{es ? 'Catálogo' : 'Catalog'}</span>
          </button>
          : <button type="button" onClick={() => { cancel(); restoreWorkspace() }} aria-label={es ? 'Restaurar vista' : 'Restore view'}>
            <span aria-hidden="true">↶</span><span className="workspace-reset-label" aria-hidden="true"> {es ? 'Restaurar' : 'Reset'}</span>
          </button>}
      </div>
    </div>}
    <div className={feedback ? 'workspace-feedback' : 'sr-only'} role="status">{feedback || (workspace ? (open && answerTitle || (es ? 'Vista actualizada.' : 'View updated.')) : '')}</div>
    {guide && <div className="workspace-reply">
      <CommandGuide {...guide} onPick={cancel} />
    </div>}
    {workspace && <WorkspaceReply key={workspace.query} workspace={workspace} open={open && !guide} onClose={() => {
      if (bar.current?.contains(document.activeElement)) toggle.current?.focus()
      showReply(false)
    }} />}
  </aside>
}
