import { useState } from 'react'
import { MAX_COMMAND_LENGTH } from '../engine/hybridContract'
import { warmModel } from '../engine/modelClient'
import { useLanguage, usePortfolio } from '../state/usePortfolioState'
import { useModelCommand } from '../state/useModelCommand'
import CommandGuide from './CommandGuide'

export default function HeroTerminal() {
  const es = useLanguage().language === 'es'
  const { executeAction } = usePortfolio()
  const [query, setQuery] = useState('')
  const { submit, cancel, running, feedback, guide } = useModelCommand(query, false)
  const example = es ? 'Simula un evento de pago repetido' : 'Simulate a repeated payment event'

  function run(value: string) {
    setQuery(value)
    void submit(value)
  }

  return <div className="hero-terminal" data-running={running}>
    <form className="workspace-command" role="search" aria-label={es ? 'Explorar el portafolio' : 'Explore the portfolio'}
      onSubmit={event => { event.preventDefault(); run(query) }}>
      <label className="sr-only" htmlFor="hero-command">{es ? 'Pregúntale al portafolio' : 'Ask the portfolio'}</label>
      <span className="prompt-sign" aria-hidden="true">&gt;_</span>
      <input id="hero-command" autoComplete="off" maxLength={MAX_COMMAND_LENGTH} value={query}
        placeholder={es ? '¿Qué quieres ver?' : 'What do you want to see?'}
        onChange={event => {
          cancel()
          const value = event.target.value
          setQuery(value)
          if (value.trim()) warmModel()
        }} />
      <button type="submit" disabled={!query.trim() || running}>{es ? 'Ejecutar' : 'Run'} <span aria-hidden="true">↵</span></button>
    </form>
    {guide ? <CommandGuide {...guide} onPick={cancel} /> : feedback
      ? <p className="hero-terminal-note" role="status">{feedback}</p>
      : <button className="hero-terminal-example" type="button" onClick={() => {
        cancel()
        setQuery(example)
        executeAction({ kind: 'demo', experiment: 'delivery' }, example)
      }}><span>{example}</span> <span aria-hidden="true">↵</span></button>}
  </div>
}
