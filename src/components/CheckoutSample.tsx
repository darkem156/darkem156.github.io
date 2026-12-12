import { useState } from 'react'
import { deliveries, processDeliveries } from '../engine/experiments'
import type { Language } from '../state/usePortfolioState'
import './project-samples.css'

export default function CheckoutSample({ language }: { language: Language }) {
  const es = language === 'es'
  const [count, setCount] = useState(0)
  const [protectedReplay, setProtectedReplay] = useState(false)
  const { log, total, prevented } = processDeliveries(count, protectedReplay)
  const order = deliveries[0].invoice
  const payment = deliveries[0].amount
  return <section className="project-sample checkout-sample" aria-labelledby="checkout-sample-title">
    <header className="project-sample-header">
      <h5 id="checkout-sample-title">{es ? 'Qué pasa si Stripe repite un evento' : 'What happens when Stripe retries an event'}</h5>
      <p>{es ? 'Simulación con pedidos ficticios. Prueba cómo evitar que un evento repetido registre el mismo pago dos veces.' : 'A simulation with fictional orders. Try preventing a repeated event from recording the same payment twice.'}</p>
    </header>
    <div className="sample-checkout-readout">
      <dl aria-live="polite">
        <div><dt>{es ? 'Total registrado' : 'Recorded total'}</dt><dd>{total} <small>{es ? 'unidades' : 'units'}</small></dd></div>
        <div><dt>{es ? 'Reintentos ignorados' : 'Retries skipped'}</dt><dd>{prevented}</dd></div>
      </dl>
      <button type="button" className="experiment-switch" aria-pressed={protectedReplay} onClick={() => setProtectedReplay(value => !value)}>
        {es ? 'Deduplicar por ID de evento' : 'Deduplicate by event ID'}
      </button>
    </div>
    <div className="sample-actions">
      {count < deliveries.length && <button type="button" className="experiment-primary"
        onClick={() => setCount(count === 0 ? 2 : deliveries.length)}>
        {count === 0 ? (es ? 'Recibir dos pagos' : 'Receive two payments')
          : (es ? `Repetir pago ${order} (+${payment})` : `Retry payment ${order} (+${payment})`)}
      </button>}
      {count > 0 && <button type="button" className="text-control" onClick={() => setCount(0)}>{es ? 'Reiniciar' : 'Reset'}</button>}
    </div>
    {log.length > 0 && <ol className="event-log sample-checkout-log">
      {log.map((event, index) => <li key={index} data-status={!event.applied ? 'skipped' : event.duplicate ? 'warning' : 'ok'}>
        <code>{event.id}</code>
        <span>{es ? 'Pedido' : 'Order'} {event.invoice}</span>
        <span>{!event.applied ? (es ? 'Reintento ignorado' : 'Retry skipped') : event.duplicate ? (es ? `+${event.amount} duplicado` : `+${event.amount} duplicate`) : `+${event.amount}`}</span>
      </li>)}
    </ol>}
  </section>
}
