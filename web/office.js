import { BAR, CAFE_FROM, CHAIR_FROM, DESKS, DESK_FROM, ORIGIN, PERSON_FROM, SIGNS, SIZE, SUITE, blit, cafe, chair, chairFront, cubicle, desk, deskAt, hourOf, room, screen, signed, suiteBack, suiteFront, worker } from './art.js'
import { act, doing } from './life.js'
import { meet, person } from './people.js'
import { canFire, isBoss, officeName } from '../roster.mjs'

const $ = id => document.getElementById(id)
const view = $('view'), g = view.getContext('2d'), stage = $('stage')
const calm = matchMedia('(prefers-reduced-motion: reduce)')
view.width = SIZE.w
view.height = SIZE.h

let office = { workers: [], log: [], place: '' }, people = new Map(), floor = 0, chosen = '', sure = false, closed = 0, zoom = 1

const seeds = JSON.parse(sessionStorage.getItem('people') ?? '{}') // who is who, also of those who have left

// ---------------------------------------------------------------- news from the server

const news = new EventSource('/events')
news.onmessage = e => {
  closed = 0
  office = JSON.parse(e.data)
  people = meet(office.workers, office.chat, seeds)
  sessionStorage.setItem('people', JSON.stringify(seeds))
  settle()
  if (!office.workers.some(w => w.id === chosen && !w.leftAt)) choose('')
  words()
}
// The server ends with the chat. Then the clocks stop too.
news.onerror = () => { closed ||= Date.now(); sure = false; words() }

// Many tools take a blink. Keep showing the last one for a moment, so that it can be seen.
const lately = new Map()
function settle() {
  const now = Date.now()
  for (const w of office.workers) {
    if (w.tool) lately.set(w.id, { tool: w.tool, note: w.note, until: now + 2500 })
    else if (w.status === 'working' && !w.note && lately.get(w.id)?.until > now) Object.assign(w, { tool: lately.get(w.id).tool, note: lately.get(w.id).note, held: lately.get(w.id).until })
  }
}

// ---------------------------------------------------------------- the picture

function resize() {
  const dpr = devicePixelRatio || 1
  // Whole screen pixels only, or the art gets uneven.
  const n = Math.max(1, Math.floor(Math.min((innerWidth * dpr) / SIZE.w, ((innerHeight - 8) * dpr) / SIZE.h)))
  zoom = n / dpr
  stage.style.width = `${SIZE.w * zoom}px`
  stage.style.height = `${SIZE.h * zoom}px`
  document.documentElement.style.setProperty('--zoom', zoom)
}
addEventListener('resize', resize)
resize()

const put = (img, x, y, from) => blit(g, img, x, y, from)

function sign(kind, x, y, high, now) {
  const over = (img, dx = 0, dy = 0) => { const s = signed(img); g.drawImage(s, Math.round(x - y - s.width / 2 + dx), Math.floor((x + y) / 2) - high - s.height + dy) }
  const beat = Math.floor(now / 400)
  if (kind === 'dots') over(SIGNS.dots[beat % 3])
  if (kind === 'zzz') over(SIGNS.zzz[Math.floor(beat / 2) % 2], 8)
  if (kind === 'note') over(SIGNS.note, 8 + (beat % 2) * 2, -(beat % 3))
  if (kind === 'quiet') over(SIGNS.quiet)
  if (kind === 'alert') over(SIGNS.alert, 0, -(beat % 2) * 2)
  if (kind === 'smoke') for (const i of [0, 1]) { const k = (now / 1400 + i / 2) % 1; g.globalAlpha = 1 - k; over(SIGNS.puff[k > 0.4 ? 1 : 0], 26 + i * 4, 4 - k * 14); g.globalAlpha = 1 }
}

// One who is poked hops, looks at you and has a word to say.
const poked = new Map()
function poke(a, p, ms) {
  if (!a || !(ms < 1800)) return a
  const hop = ms < 480 ? Math.round(6 * Math.sin((Math.PI * ms) / 480)) : 0
  return { ...a, say: a.say || p.temper.poke, pose: { ...a.pose, eyes: 'wide', up: hop, ...(a.seated && { dir: 'y' }) } }
}

function confetti(x, y, ms) {
  if (ms > 2600) return
  const colors = ['#ffd166', '#6fd3b8', '#ff9fb5', '#8fb1f5', '#fffaf0']
  for (let i = 0; i < 26; i++) {
    const t = ms / 1000 - (i % 4) * 0.12
    if (t < 0) continue
    g.fillStyle = colors[i % 5]
    g.fillRect(Math.round(x - y + (((i * 37) % 53) - 26) * Math.min(1.3, t * 1.8)), Math.floor((x + y) / 2 - 26 - 46 * t + 34 * t * t - (i % 7) * 2), 2, 1 + ((i + Math.floor(ms / 160)) % 2))
  }
}

let cast = []
function draw(now) {
  for (const w of office.workers) if (w.held < now) Object.assign(w, { tool: '', note: '', held: undefined })
  const here = office.workers.filter(w => Math.floor(w.seat / DESKS) === floor)
  cast = here.map(w => {
    const p = people.get(w.id), a = act(w, p, now)
    return { w, p, a: poke(a, p, now - poked.get(w.id)) }
  })
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.clearRect(0, 0, SIZE.w, SIZE.h)
  g.drawImage(room(hourOf(now), floor === 0), 0, 0)
  g.translate(ORIGIN.x, ORIGIN.y)
  const figure = ({ p, a }) => {
    put(worker(p, a.pose), Math.round(a.x), Math.round(a.y), PERSON_FROM)
    if (a.alert || (a.sign && !a.say)) sign(a.alert ? 'alert' : a.sign, a.x, a.y, (a.pose.sit ? 21 : 17) + (p.hat === 'glasses' || p.hat === 'none' ? 2 : 10), now)
  }
  // From the back to the front: row by row, and in a row the desks before those who walk past them.
  const suite = cast.filter(c => c.a && (c.a.suite || c.a.x >= 188)), boss = suite.find(c => c.a.seated)
  const walking = cast.filter(c => c.a && !c.a.seated && !suite.includes(c))
  for (let i = 0; i < DESKS; i++) {
    const seat = deskAt(i), one = cast.find(c => c.w.seat % DESKS === i), sitting = one?.a?.seated && !one.a.suite && one
    put(cubicle(), seat.x, seat.y, DESK_FROM)
    const dir = sitting ? sitting.a.pose.dir : 'x'
    // Those who leave take their things.
    const owner = one?.a && one.a.pose.hold !== 'box' ? one.p : undefined
    put(chair(dir), seat.chairX, seat.chairY, CHAIR_FROM)
    put(desk(screen((!one?.a?.suite && one?.a?.screen) || 'off', one?.a?.still ? 0 : Math.floor(now / 300)), owner), seat.x, seat.y, DESK_FROM)
    if (sitting) {
      figure(sitting)
      if (dir.startsWith('-')) put(chairFront(dir), seat.chairX, seat.chairY, CHAIR_FROM)
    }
    if (i % 3 === 2) for (const c of walking.filter(c => c.a.x < 164 && Math.floor((c.a.y - 10) / 52) === seat.row).sort((a, b) => a.a.x + a.a.y - b.a.x - b.a.y)) figure(c)
  }
  put(cafe(), BAR.x, BAR.y, CAFE_FROM)
  for (const c of walking.filter(c => c.a.x >= 164).sort((a, b) => a.a.y - b.a.y)) figure(c)
  if (floor === 0) {
    g.drawImage(suiteBack(), -ORIGIN.x, -ORIGIN.y)
    for (const c of suite.filter(c => c !== boss).sort((a, b) => a.a.x + a.a.y - b.a.x - b.a.y)) figure(c)
    const dir = boss?.a.pose.dir ?? 'x'
    put(chair(dir), SUITE.chairX, SUITE.chairY, CHAIR_FROM)
    if (boss) figure(boss)
    if (dir.startsWith('-')) put(chairFront(dir), SUITE.chairX, SUITE.chairY, CHAIR_FROM)
    g.drawImage(suiteFront(screen(boss?.a.screen ?? 'off', boss?.a.still ? 0 : Math.floor(now / 300))), -ORIGIN.x, -ORIGIN.y)
  }
  for (const { a } of cast) if (a?.party !== undefined) confetti(a.x, a.y, a.party)
  labels(cast, now)
}

// ---------------------------------------------------------------- words on top of the picture

const clock = ms => {
  const s = Math.max(0, Math.floor(ms / 1000)), two = n => String(n).padStart(2, '0')
  return s < 3600 ? `${Math.floor(s / 60)}:${two(s % 60)}` : `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`
}
const time = (w, now) => (w.status === 'idle' ? '' : clock((w.leftAt || now) - w.since))
const set = (el, text) => { if (el.textContent !== text) el.textContent = text }

const tags = new Map()
function labels(cast, now) {
  for (const [id, tag] of tags) if (!cast.some(c => c.w.id === id && c.a)) { tag.box.remove(); tag.bubble.remove(); tags.delete(id) }
  for (const { w, p, a } of cast) {
    if (!a) continue
    let tag = tags.get(w.id)
    if (!tag) {
      const box = $('tag').content.firstElementChild.cloneNode(true), bubble = document.createElement('p')
      bubble.className = 'bubble'
      box.onclick = () => { poked.set(w.id, Date.now()); choose(chosen === w.id ? '' : w.id) }
      $('tags').append(box)
      $('bubbles').append(bubble)
      tags.set(w.id, (tag = { box, bubble }))
    }
    const place = (el, high, aside = 0) => { el.style.transform = `translate(${(ORIGIN.x + a.x - a.y + aside) * zoom}px, ${(ORIGIN.y + (a.x + a.y) / 2 - high) * zoom}px)` }
    // A little to the right, so that it leaves the screen of the desk in front free.
    place(tag.box, -9, a.seated ? 9 : 0)
    place(tag.bubble, (a.pose.sit ? 24 : 20) + (p.hat === 'glasses' || p.hat === 'none' ? 0 : 7) + (a.alert ? 12 : 0))
    tag.box.dataset.status = w.status === 'working' && a.sign === 'quiet' ? 'quiet' : w.status
    tag.box.setAttribute('aria-expanded', chosen === w.id)
    set(tag.box.querySelector('.name'), p.name)
    set(tag.box.querySelector('.time'), time(w, now))
    set(tag.box.querySelector('.job'), w.status === 'working' && a.sign !== 'quiet' && w.job ? w.job : doing(w, now))
    set(tag.bubble, a.say || '')
    tag.bubble.hidden = !a.say
    tag.bubble.classList.toggle('alert', Boolean(a.alert))
  }
  const w = office.workers.find(w => w.id === chosen)
  if (w) {
    set($('now'), doing(w, now))
    set($('for'), time(w, now) || 'Not working')
  }
}

// Everything that changes only with news or a click.
function words() {
  const staff = office.workers.filter(w => !w.leftAt), needs = staff.filter(w => w.status === 'needs'), busy = staff.filter(w => w.status === 'working')
  set($('place'), officeName(office.place))
  set($('count'), closed ? 'The chat has ended' : [`${staff.length} here`, busy.length && `${busy.length} working`, needs.length && `${needs.length} need${needs.length > 1 ? '' : 's'} you`].filter(Boolean).join(' · '))
  document.title = `${needs.length && !closed ? '❗ ' : ''}${officeName(office.place)}`
  document.body.classList.toggle('closed', closed > 0)

  const floors = Math.max(1, ...office.workers.map(w => Math.floor(w.seat / DESKS) + 1))
  floor = Math.min(floor, floors - 1)
  $('floors').hidden = floors === 1
  set($('floor'), `Floor ${floor + 1} / ${floors}`)
  $('down').disabled = floor === 0
  $('up').disabled = floor === floors - 1
  $('down').classList.toggle('alert', needs.some(w => Math.floor(w.seat / DESKS) < floor))
  $('up').classList.toggle('alert', needs.some(w => Math.floor(w.seat / DESKS) > floor))

  $('gone').hidden = !office.log.length
  set($('gone'), `Went home: ${office.log.length}`)
  $('gone').setAttribute('aria-expanded', !$('log').hidden)
  $('list').replaceChildren(...office.log.map(x => {
    const row = $('row').content.firstElementChild.cloneNode(true), part = (name, text) => { row.querySelector(name).textContent = text }
    row.dataset.status = x.status
    part('.name', person(seeds[x.id] ?? x.type).name)
    part('.time', clock(x.leftAt - x.since))
    part('.job', x.job || x.type)
    part('.end', `${doing(x, x.leftAt)} at ${new Date(x.leftAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`)
    return row
  }))

  const w = office.workers.find(w => w.id === chosen), p = people.get(chosen)
  $('card').hidden = !w
  if (!w) return
  set($('who'), p.name)
  set($('role'), w.id === 'main' ? `${isBoss(w) ? 'The boss' : 'Main agent'}, ${p.temper.name}` : `${w.type}, ${p.temper.name}`)
  set($('task'), w.job || 'Nothing yet')
  const boss = people.get(w.boss)
  $('bossrow').hidden = !boss
  set($('boss'), boss?.name ?? '')
  const team = isBoss(w) ? staff.length - 1 : 0
  sure &&= closed === 0 && canFire(w)
  $('fire').hidden = sure
  $('fire').disabled = closed > 0 || !canFire(w)
  set($('fire'), w.status === 'firing' ? 'Stopping…' : `Fire ${p.name}${team ? ' and the team' : ''}`)
  $('sure').hidden = !sure
  set($('warn'), team
    ? `This fires ${p.name} and everyone who works for ${p.name}: ${team} agent${team > 1 ? 's' : ''}. All of them stop at once, with the commands they are running. A file being written may be left half done.`
    : w.id === 'main'
    ? `${p.name} is the main agent. This stops the chat's current turn. A file it is writing may be left half done.`
    : `${p.name} stops at once, and a command it is running is ended. A file it is writing may be left half done.`)
}

function choose(id) {
  chosen = id
  sure = false
  words()
}
$('fire').onclick = () => { sure = true; words(); $('keep').focus() }
$('keep').onclick = () => { sure = false; words(); $('fire').focus() }
$('yes').onclick = async () => {
  sure = false
  words()
  const answer = await fetch(`/fire?id=${encodeURIComponent(chosen)}`, { method: 'POST' }).catch(() => null)
  if (!answer?.ok) set($('task'), 'That did not reach the office. It may have left already.')
}
$('close').onclick = () => choose('')
const showLog = on => { $('log').hidden = !on; words() }
$('gone').onclick = () => showLog($('log').hidden)
$('shut').onclick = () => { showLog(false); $('gone').focus() }
addEventListener('keydown', e => { if (e.key === 'Escape') { showLog(false); choose('') } })

// The workers themselves can be clicked too. The one in front counts.
const under = e => {
  const x = e.offsetX / zoom - ORIGIN.x, y = e.offsetY / zoom - ORIGIN.y
  return cast.filter(({ a }) => a && Math.abs(a.x - a.y - x) < 13 && y - (a.x + a.y) / 2 < 5 && (a.x + a.y) / 2 - y < 27).sort((p, q) => p.a.x + p.a.y - q.a.x - q.a.y).at(-1)?.w
}
view.onmousemove = e => { view.style.cursor = under(e) ? 'pointer' : '' }
view.onclick = e => {
  const w = under(e)
  if (w) poked.set(w.id, Date.now())
  choose(w && !w.leftAt ? w.id : '')
}
$('down').onclick = () => { floor--; words() }
$('up').onclick = () => { floor++; words() }

// About 12 pictures a second, as pixel art should move. Fewer when the user asked for less motion.
let last = 0
requestAnimationFrame(function tick(t) {
  requestAnimationFrame(tick)
  if (t - last < (calm.matches ? 1000 : 80)) return
  last = t
  if (office.workers.length) draw(closed || Date.now())
  else g.drawImage(room(hourOf(Date.now())), 0, 0)
})
