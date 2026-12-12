import { createServer } from 'node:http'
import { Readable } from 'node:stream'
import { DatabaseSync } from 'node:sqlite'
import worker, { PortfolioBudget } from '../server/portfolioWorker.mjs'

const port = Number(process.env.PORTFOLIO_AI_PORT ?? 8787)
const database = new DatabaseSync(':memory:')
const budget = new PortfolioBudget({
  storage: { sql: {
    exec(query, ...bindings) {
      if (!bindings.length) {
        database.exec(query)
        return
      }
      return { toArray: () => database.prepare(query).all(...bindings) }
    },
  } },
})
const environment = {
  ...process.env,
  PORTFOLIO_ALLOWED_ORIGINS: process.env.PORTFOLIO_ALLOWED_ORIGINS ?? 'http://localhost:5173,http://127.0.0.1:5173',
  PORTFOLIO_BUDGET: { getByName: () => ({ fetch: (url, init) => budget.fetch(new Request(url, init)) }) },
}

createServer(async (incoming, outgoing) => {
  try {
    const init = { method: incoming.method, headers: incoming.headers }
    if (incoming.method === 'POST') {
      init.body = Readable.toWeb(incoming)
      init.duplex = 'half'
    }
    const response = await worker.fetch(new Request(new URL(incoming.url, `http://127.0.0.1:${port}`), init), environment)
    outgoing.writeHead(response.status, Object.fromEntries(response.headers))
    if (response.body) Readable.fromWeb(response.body).pipe(outgoing)
    else outgoing.end()
  } catch {
    outgoing.writeHead(500)
    outgoing.end()
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`Portfolio AI API on http://127.0.0.1:${port}/api/portfolio-ai`)
})
