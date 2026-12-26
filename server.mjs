// The office server. The mod starts it and holds its pipes: events come in on stdin,
// "fire this one" goes out on stdout. It ends when the chat does.
import { createServer } from 'node:http'
import { readFile, writeFile } from 'node:fs/promises'
import { randomBytes } from 'node:crypto'
import { createInterface } from 'node:readline'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { apply, canFire, clear, newOffice } from './roster.mjs'

const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', png: 'image/png' }
const FILES = ['roster.mjs', ...['office.html', 'office.css', 'office.js', 'art.js', 'life.js', 'people.js', 'iso.js', 'icon.png'].map(f => `web/${f}`)]
const load = file => readFile(new URL(file, import.meta.url))
// Read once, so that an update of the plugin cannot give an open office a page that does not fit its server.
const loaded = new Map(await Promise.all(FILES.map(async file => [file.split('/').pop(), await load(file)])))
const HEADERS = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'self'; frame-ancestors 'none'" }

const key = randomBytes(16).toString('hex')
const office = newOffice()
const pages = new Set()
const show = () => { for (const page of pages) page.write(`data: ${JSON.stringify(office)}\n\n`) }

const server = createServer(async (req, res) => {
  if (!URL.canParse(req.url, 'http://127.0.0.1')) return res.writeHead(400).end()
  const { host, origin, cookie = '' } = req.headers
  const home = `127.0.0.1:${server.address().port}`
  const url = new URL(req.url, `http://${home}`)
  const answer = (status, body = '', more = {}) => res.writeHead(status, { ...HEADERS, ...more }).end(body)
  // Another site in the browser must not read the office or fire anyone.
  if (host !== home || (origin && origin !== `http://${home}`)) return answer(403)
  if (url.pathname === '/' && url.searchParams.get('key') === key) {
    return answer(302, '', { location: '/office.html', 'set-cookie': `office-${server.address().port}=${key}; HttpOnly; SameSite=Strict; Path=/` })
  }
  if (!cookie.split('; ').includes(`office-${server.address().port}=${key}`)) return answer(403)

  if (url.pathname === '/events') {
    res.writeHead(200, { ...HEADERS, 'content-type': 'text/event-stream' })
    pages.add(res)
    req.on('close', () => pages.delete(res))
    return show()
  }
  if (url.pathname === '/fire' && req.method === 'POST') {
    const id = url.searchParams.get('id')
    const worker = office.workers.find(w => w.id === id && canFire(w))
    if (!worker) return answer(404)
    apply(office, { t: 'firing', id }, Date.now())
    tell({ fire: id })
    show()
    return answer(204)
  }
  const file = url.pathname.slice(1)
  if (!loaded.has(file)) return answer(404)
  // The names are for the user to change: F5 shows them.
  const body = file === 'people.js' ? await load('web/people.js').catch(() => loaded.get(file)) : loaded.get(file)
  answer(200, body, { 'content-type': TYPES[file.split('.').pop()] })
})

const tell = message => process.stdout.write(JSON.stringify(message) + '\n')
const openWindow = () => {
  const link = `http://127.0.0.1:${server.address().port}/?key=${key}`
  // For tests: write the link to this file and open nothing.
  if (process.env.OFFICE_LINK_FILE) return writeFile(process.env.OFFICE_LINK_FILE, link).then(() => tell({ window: 'open' }))
  // shortcut: Windows with Edge only, add other systems when someone needs one.
  const { ComSpec, ProgramFiles, 'ProgramFiles(x86)': ProgramFiles86 } = process.env
  if (![ProgramFiles86, ProgramFiles].some(dir => dir && existsSync(`${dir}/Microsoft/Edge/Application/msedge.exe`))) return tell({ window: 'Microsoft Edge was not found, and the office opens in it.' })
  // Through "start", so that Edge is not our child: it must outlive this chat.
  spawn(ComSpec, ['/c', 'start', '', 'msedge', `--app=${link}`, '--window-size=1280,860'], { stdio: 'ignore', windowsHide: true })
    .on('error', error => tell({ window: `The window did not open: ${error.message}` }))
    .on('exit', code => tell({ window: code ? `The window did not open (code ${code}).` : 'open' }))
}

server.listen(0, '127.0.0.1', openWindow)
setInterval(() => { if (clear(office, Date.now())) show() }, 1000)

const events = createInterface({ input: process.stdin })
events.on('line', line => {
  const event = JSON.parse(line)
  if (event.t === 'show') return openWindow()
  apply(office, event, Date.now())
  show()
})
events.on('close', () => process.exit())
