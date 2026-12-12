import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { resolve } from 'node:path'
import { streamChat } from './chat-sse.mjs'

const { values } = parseArgs({ options: {
  endpoint: { type: 'string' }, out: { type: 'string' },
  concurrency: { type: 'string', default: '3' },
  labels: { type: 'string' },
  style: { type: 'string', default: 'natural' },
} })
if (!values.endpoint || !values.out) throw new Error('Use --endpoint and --out')
const styles = {
  natural: 'Use a mixture of short direct requests and indirect questions.',
  evidence: 'Write questions grounded in the public actions described by the taxonomy. Most visitors should express what they are trying to verify or accomplish using ordinary language. Mix professional questions, short follow-ups whose subject remains explicit, synonyms for technical concepts, and requests that describe visible evidence instead of naming the destination. Keep usage, preference and proficiency distinct. Keep opening a case, seeing evidence, and running a demo distinct. Queries about favorites may ask what the developer would choose by preference but should never claim they favor a specific stack. Do not quote the seed wording.',
  indirect: 'Use indirect or abbreviated requests, recruiter vocabulary and descriptions of expected evidence. In at least half the paraphrases imply the operation by describing the desired result without repeating the label or its main action verb. For named cases and technologies retain the necessary object. For reject vary families rather than writing many requests around a single unrelated topic.',
}
if (!Object.hasOwn(styles, values.style)) throw new Error(`Choose a style from ${Object.keys(styles).join(', ')}`)
const jobs = Number(values.concurrency)
if (!Number.isInteger(jobs) || jobs < 1 || jobs > 8) throw new Error('Concurrency must be an integer from 1 to 8')

const file = name => new URL(`../benchmark/${name}`, import.meta.url)
const jsonLines = source => source.trim().split('\n').map(line => JSON.parse(line))
const labels = JSON.parse(await readFile(file('labels.json'), 'utf8'))
const training = jsonLines(await readFile(file('train.jsonl'), 'utf8'))
const catalogue = Object.entries(labels)
const requestedLabels = values.labels?.split(',').map(label => label.trim())
if (requestedLabels?.some(label => !Object.hasOwn(labels, label))) throw new Error('Unknown label in --labels')
const all = requestedLabels ? catalogue.filter(([label]) => requestedLabels.includes(label)) : catalogue
const taxonomy = catalogue.map(([label, { description }]) => `${label}: ${description}`).join('\n')
const output = resolve(values.out)
await mkdir(output, { recursive: true })

const array = { type: 'array', items: { type: 'string' }, minItems: 16, maxItems: 20 }
const schema = {
  type: 'object', properties: { es: array, en: array },
  required: ['es', 'en'], additionalProperties: false,
}

let pending = 0
async function run() {
  while (pending < all.length) {
    const [label, { description }] = all[pending++]
    const destination = resolve(output, `${label}.json`)
    try { await readFile(destination); continue } catch (error) { if (error.code !== 'ENOENT') throw error }
    const seed = training.filter(row => row.label === label).map(({ language, query }) => ({ language, query }))
    const request = {
      temperature: .55, max_tokens: 1900,
      chat_template_kwargs: { enable_thinking: false },
      response_format: { type: 'json_schema', json_schema: { name: 'paraphrases', strict: true, schema } },
      messages: [
        { role: 'system', content: `Write search and interview queries a person would type into the bilingual software portfolio of Emmanuel. Each query must have exactly one meaning from the taxonomy, allowing implied context only for context-* labels. Return 18 Spanish (Mexican when natural) and 18 English queries with independently chosen phrasing. Mix prose, fragments, informal writing, recruiters and direct commands. Vary sentence structure and vocabulary widely. Avoid clone templates, editing a seed with just one synonym, invented claims and elaborating with another requested task. In reject, cover unsupported private figures, off-topic requests, unavailable technologies and missing references. For nearby labels use distinctive contrasts. All queries must be below 150 characters. ${styles[values.style]}\nTaxonomy:\n${taxonomy}` },
        { role: 'user', content: JSON.stringify({ label, description, seed }) },
      ],
    }
    const answer = await streamChat(values.endpoint, request)
    const queries = JSON.parse(answer.content)
    const rows = Object.entries(queries).flatMap(([language, list]) => {
      if (!['es', 'en'].includes(language) || !Array.isArray(list)) throw new Error(`Invalid language in ${label}`)
      return list.filter(query => typeof query === 'string' && query.trim().length > 4 && query.trim().length <= 150)
        .map(query => ({ label, language, query: query.trim() }))
    })
    if (rows.length < 20) throw new Error(`Too few valid examples for ${label}`)
    await writeFile(destination, JSON.stringify({ model: answer.model, fingerprint: answer.fingerprint, rows }, null, 2) + '\n')
    console.error(`${label} · ${rows.length} · ${answer.model}`)
  }
}

await Promise.all(Array.from({ length: jobs }, run))
