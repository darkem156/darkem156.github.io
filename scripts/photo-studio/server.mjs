import { randomUUID } from 'node:crypto'
import { access, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import groups from '../../src/data/photoSlots.json' with { type: 'json' }

const port = 4381
const host = `127.0.0.1:${port}`
const origin = `http://${host}`
const projectUrl = process.env.PORTFOLIO_PHOTO_PREVIEW ?? 'http://127.0.0.1:4375/'
const directory = new URL('../../src/assets/case-photos/', import.meta.url)
const slots = new Set(groups.flatMap(group => group.slots.map(slot => slot.id)))
const maxBytes = 4 * 1024 * 1024

const staticFiles = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
])

function send(response, status, contentType, body) {
  response.writeHead(status, {
    'Content-Type': contentType,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'self'; img-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    'Cross-Origin-Resource-Policy': 'same-origin',
  })
  response.end(body)
}

function json(response, status, value) {
  send(response, status, 'application/json; charset=utf-8', JSON.stringify(value))
}

function photoFile(id) {
  return new URL(`${id}.webp`, directory)
}

async function photoExists(id) {
  try {
    await access(photoFile(id))
    return true
  } catch (error) {
    if (error.code === 'ENOENT') return false
    throw error
  }
}

async function savePhoto(request, response, id) {
  if (request.headers.origin !== origin) return json(response, 403, { error: 'Origen no autorizado.' })
  if (request.headers['content-type'] !== 'image/webp') return json(response, 415, { error: 'Formato inválido.' })
  const length = Number(request.headers['content-length'])
  if (!Number.isSafeInteger(length) || length < 20 || length > maxBytes) {
    return json(response, 413, { error: 'La imagen debe pesar menos de 4 MB.' })
  }

  const chunks = []
  let received = 0
  for await (const chunk of request) {
    received += chunk.length
    if (received > length || received > maxBytes) return json(response, 413, { error: 'La imagen supera el límite de tamaño.' })
    chunks.push(chunk)
  }
  const image = Buffer.concat(chunks)
  if (image.length !== length || image.toString('ascii', 0, 4) !== 'RIFF'
    || image.toString('ascii', 8, 12) !== 'WEBP' || image.readUInt32LE(4) + 8 !== length
    || !['VP8 ', 'VP8L', 'VP8X'].includes(image.toString('ascii', 12, 16))) {
    return json(response, 422, { error: 'El archivo no es una imagen WebP válida.' })
  }

  await mkdir(directory, { recursive: true })
  const temporary = new URL(`.${randomUUID()}.tmp`, directory)
  try {
    await writeFile(temporary, image, { flag: 'wx' })
    await rename(temporary, photoFile(id))
  } finally {
    await rm(temporary, { force: true })
  }
  return json(response, 200, { url: `/photos/${id}.webp`, file: `src/assets/case-photos/${id}.webp` })
}

const server = createServer(async (request, response) => {
  if (request.headers.host !== host) return json(response, 403, { error: 'Abre el gestor usando 127.0.0.1.' })
  try {
    const { pathname } = new URL(request.url ?? '/', origin)
    const asset = staticFiles.get(pathname)
    if (request.method === 'GET' && asset) {
      return send(response, 200, asset[1], await readFile(new URL(asset[0], import.meta.url)))
    }
    if (request.method === 'GET' && pathname === '/api/photos') {
      const existing = await Promise.all([...slots].map(async id => (await photoExists(id)) ? id : null))
      return json(response, 200, { groups, existing: existing.filter(Boolean), projectUrl })
    }
    const match = /^\/photos\/([a-z-]+)\.webp$/.exec(pathname)
    if (request.method === 'GET' && match && slots.has(match[1])) {
      try {
        return send(response, 200, 'image/webp', await readFile(photoFile(match[1])))
      } catch (error) {
        if (error.code === 'ENOENT') return json(response, 404, { error: 'Esta ficha todavía no tiene una imagen.' })
        throw error
      }
    }
    const upload = /^\/api\/photos\/([a-z-]+)$/.exec(pathname)
    if (request.method === 'POST' && upload && slots.has(upload[1])) {
      return await savePhoto(request, response, upload[1])
    }
    return json(response, 404, { error: 'La ruta no existe.' })
  } catch (error) {
    console.error(error)
    if (!response.headersSent) json(response, 500, { error: 'No se pudo completar la operación local.' })
  }
})

server.listen(port, '127.0.0.1', () => {
  console.log(`Gestor local de fotos: ${origin}/`)
  console.log(`Archivos de las fichas: ${fileURLToPath(directory)}`)
})
