import type { Language } from '../state/usePortfolioState'

const measurements = [
  { es: 'Procesar todo el contexto', en: 'Process the full context', seconds: 51.565567 },
  { es: 'Restaurar la caché desde un archivo', en: 'Restore the cache from a file', seconds: .412568 },
]

export default function SlotCacheBenchmark({ language }: { language: Language }) {
  const es = language === 'es'
  const number = new Intl.NumberFormat(es ? 'es-MX' : 'en', { maximumFractionDigits: 2 })

  return <figure id="evidence-slot-cache" className="slot-cache-measurement">
    <figcaption>{es ? 'Caché persistente en mi fork de llama.cpp' : 'Persistent cache in my llama.cpp fork'}</figcaption>
    <dl>{measurements.map(sample => <div key={sample.en}>
      <dt>{sample[language]}</dt>
      <dd>{number.format(sample.seconds)} s</dd>
      <dd className="slot-cache-bar" aria-hidden="true"><span style={{ width: `${sample.seconds / measurements[0].seconds * 100}%` }} /></dd>
    </div>)}</dl>
    <p>{es ? 'Mediana de tres solicitudes por escenario. Gemma 4 E2B, 3,221 tokens, CPU Ryzen 7, 6 hilos, batch de 32. Reinicié el servidor entre mediciones y excluí el arranque.'
      : 'Median of three requests per scenario. Gemma 4 E2B, 3,221 tokens, Ryzen 7 CPU, 6 threads, batch size 32. I restarted the server between runs and excluded startup.'}</p>
    <a className="text-control" href="https://github.com/darkem156/custom-llama.cpp/commit/22a2b5c10304b49753e43156d4a3953601653f08">
      {es ? 'Ver el cambio en el fork' : 'View the change in the fork'} <span aria-hidden="true">↗</span>
    </a>
  </figure>
}
