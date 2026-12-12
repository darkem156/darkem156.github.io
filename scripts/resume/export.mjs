import { execFileSync } from 'node:child_process'
import { chmod, mkdir, mkdtemp, readFile, rename, rm, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright'
import content from './content.json' with { type: 'json' }

const languages = ['en', 'es']
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const escape = value => value.replace(/[&<>"']/g, character => entities[character])
const prose = value => escape(value).replace(/\p{L}+(?:-\p{L}+)+/gu, word => `<span class="keep-word">${word}</span>`)
const list = items => `<ul>${items.map(item => `<li>${prose(item)}</li>`).join('')}</ul>`
const aligned = (left, right) => `<div class="entry-line">${left}<span>${escape(right)}</span></div>`

function documentHtml(language, phone, css) {
  const resume = content[language]
  const section = (key, body) => `<section><h2>${escape(resume.headings[key])}</h2>${body}</section>`
  const jobs = resume.experience.map(job => `<article>
    ${aligned(`<h3>${escape(job.company)}</h3>`, job.location)}
    ${aligned(`<p><strong>${escape(job.title)}</strong></p>`, job.dates)}
    ${list(job.bullets)}
  </article>`).join('')
  const education = resume.education
  const contact = [escape(resume.location), `<a href="mailto:${escape(content.email)}">${escape(content.email)}</a>`]
  if (phone) contact.push(escape(phone))
  for (const { label, url } of content.links) contact.push(`<a href="${escape(url)}">${escape(label)}</a>`)

  return `<!doctype html>
  <html lang="${language}">
  <head><meta charset="utf-8"><title>${escape(content.name)} | ${escape(resume.title)}</title><style>${css}</style></head>
  <body>
    <div class="identity">
      <h1><span>${escape(content.name)}</span><span class="identity-title">- ${escape(resume.title)}</span></h1>
      <hr>
      <p class="contact">${contact.join(' • ')}</p>
    </div>
    ${section('summary', `<p>${prose(resume.summary)}</p>`)}
    ${section('education', `${aligned(`<h3>${escape(education.institution)}</h3>`, education.location)}
      ${aligned(`<p>${escape(education.degree)} (${escape(education.status)})</p>`, education.dates)}
      ${list(resume.awards)}`)}
    ${section('experience', jobs)}
    ${section('skills', `<p><strong>${escape(resume.headings.technical)}:</strong> ${prose(resume.skills.join(', '))}.</p>
      <p><strong>${escape(resume.headings.languages)}:</strong> ${escape(resume.languages)}.</p>`)}
  </body></html>`
}

async function loadStyles() {
  const css = await readFile(new URL('./print.css', import.meta.url), 'utf8')
  const fonts = await Promise.all([400, 700].map(async weight => {
    const path = fileURLToPath(import.meta.resolve(`@fontsource/carlito/files/carlito-latin-${weight}-normal.woff2`))
    const font = await readFile(path)
    return `@font-face { font-family: Carlito; font-weight: ${weight}; src: url(data:font/woff2;base64,${font.toString('base64')}) format('woff2'); }`
  }))
  return `${fonts.join('\n')}\n${css}`
}

function poppler(command, args) {
  try {
    return execFileSync(command, args, { encoding: 'utf8', env: { ...process.env, LC_ALL: 'C' }, stdio: ['ignore', 'pipe', 'pipe'] })
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error(`Install Poppler to make ${command} available.`, { cause: error })
    throw error
  }
}

const normalize = text => text.normalize('NFC')
  .replace(/^\s*•\s*/gm, '')
  .replace(/(?<=\p{L})-\s*\n\s*(?=\p{L})/gu, '-')
  .replace(/\s+/g, ' ')
  .trim()

async function verify(pdf, expected, language) {
  const metadata = poppler('pdfinfo', [pdf])
  if (!/^Pages:\s+1$/m.test(metadata)) throw new Error(`${language}: the resume must fit on one page.`)
  if (!/^Tagged:\s+yes$/m.test(metadata)) throw new Error(`${language}: missing PDF structure tags.`)
  if ((await stat(pdf)).size > 2_500_000) throw new Error(`${language}: the PDF exceeds the 2.5 MB parsing limit.`)
  for (const mode of [[], ['-layout']]) {
    const actual = poppler('pdftotext', [...mode, '-enc', 'UTF-8', pdf, '-'])
    if (normalize(actual) !== normalize(expected)) {
      throw new Error(`${language}: PDF text differs from the source or is out of order (${mode[0] ?? 'default'} extraction).`)
    }
  }
}

async function main() {
  const { values } = parseArgs({ options: { lang: { type: 'string' }, private: { type: 'boolean' } } })
  if (values.lang && !languages.includes(values.lang)) throw new Error('Use --lang en or --lang es.')
  const phone = values.private ? process.env.RESUME_PHONE?.trim() : undefined
  if (phone && !/^\+?[\d ()-]{7,25}$/.test(phone)) throw new Error('Provide RESUME_PHONE as a phone number.')
  const selectedLanguages = values.lang ? [values.lang] : languages
  const filePrefix = values.private ? 'cv' : 'emmanuel-chan-cv'
  const output = values.private ? join(homedir(), 'Downloads')
    : fileURLToPath(new URL('../../public/', import.meta.url))
  const css = await loadStyles()
  await mkdir(output, { recursive: true, mode: values.private ? 0o700 : 0o777 })
  const staging = await mkdtemp(join(output, '.resume-'))
  try {
    const browser = await chromium.launch()
    try {
      const page = await browser.newPage()
      for (const language of selectedLanguages) {
        await page.setContent(documentHtml(language, phone, css))
        await page.evaluate(async () => { await document.fonts.ready })
        const expected = await page.locator('body').innerText()
        const filename = `${filePrefix}-${language}.pdf`
        const pdf = join(staging, filename)
        await page.pdf({ path: pdf, preferCSSPageSize: true, displayHeaderFooter: false, tagged: true })
        await verify(pdf, expected, language)
        if (values.private) await chmod(pdf, 0o600)
      }
    } finally {
      await browser.close()
    }
    for (const language of selectedLanguages) {
      const filename = `${filePrefix}-${language}.pdf`
      const destination = join(output, filename)
      await rename(join(staging, filename), destination)
      console.log(`Verified ${destination}`)
    }
  } finally {
    await rm(staging, { recursive: true, force: true })
  }
}

main().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
