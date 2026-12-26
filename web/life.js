// What a worker does at a given moment: where it stands, how it moves, what it says.
// It depends only on the worker, the person and the time, so a reload changes nothing.
import { CAFE, DESKS, HALL, SUITE, deskAt } from './art.js'
import { isBoss } from '../roster.mjs'

const SPEED = 48 // steps a second
export const QUIET = 180_000 // no news for this long: it may be stuck

const KINDS = [
  [/^(Edit|Write|NotebookEdit)$/, 'write', 'Writing'], [/^(Read|LSP)$/, 'read', 'Reading'], [/^(Grep|Glob|ToolSearch)$/, 'read', 'Searching'],
  [/^(Bash|PowerShell|Monitor)$/, 'run', 'Running'], [/^Web|[Bb]rowser|chrome/, 'web', 'On the web:'], [/^(Agent|Task|SendMessage|Workflow)/, 'hire', 'Handing out:'],
  [/^Skill$/, 'read', 'Learning'], [/./, 'other', 'Using'],
]
const kindOf = tool => KINDS.find(([re]) => re.test(tool))

// In a few words, what it is doing now.
export function doing(w, now) {
  const quiet = now - w.lastAt
  if (w.status === 'working' && quiet > QUIET) return `Quiet for ${Math.floor(quiet / 60_000)} min`
  if (w.status !== 'working') return { idle: isBoss(w) ? 'Waiting for the team' : 'Waiting for you', needs: 'Needs you', error: 'Hit an error', stopped: 'Stopped', firing: 'Being fired', fired: 'Fired', done: 'Finished' }[w.status]
  if (!w.tool) return w.note || 'Thinking'
  const [, kind, verb] = kindOf(w.tool)
  return `${verb} ${w.note || (kind === 'other' ? w.tool.split('__').pop().replaceAll('_', ' ') : '')}`.replace(/[: ]+$/, '')
}

const along = (path, dist) => {
  for (let i = 1; i < path.length; i++) {
    const [x, y] = path[i - 1], [tx, ty] = path[i], long = Math.abs(tx - x) + Math.abs(ty - y)
    if (dist < long) {
      const k = dist / long
      return { x: x + (tx - x) * k, y: y + (ty - y) * k, dir: tx > x ? 'x' : tx < x ? '-x' : ty > y ? 'y' : '-y', passed: i }
    }
    dist -= long
  }
}
const length = path => path.slice(1).reduce((sum, [x, y], i) => sum + Math.abs(x - path[i][0]) + Math.abs(y - path[i][1]), 0)
const walk = (path, ms) => along(path, (ms / 1000) * SPEED)
const pace = ms => Math.floor(ms / 130) % 4

// On its breaks the main agent fetches a coffee: where it is after ms of doing nothing, and the way
// back to its desk from there. Nothing while it sits.
const BREAKS = [25_000, 130_000], DRINK = 8000
function outing(seat, ms) {
  const from = BREAKS.findLast(t => t <= ms)
  if (from === undefined) return
  const there = [[seat.chairX, seat.chairY], [seat.chairX, seat.aisle], [HALL, seat.aisle], [HALL, CAFE.y], [CAFE.x, CAFE.y]]
  const back = [...there].reverse(), way = (length(there) / SPEED) * 1000, t = ms - from
  const going = walk(there, t)
  if (going) return { ...going, step: pace(t), home: [[going.x, going.y], ...there.slice(0, going.passed).reverse()] }
  if (t < way + DRINK) return { ...CAFE, dir: 'y', drinks: t - way, home: back }
  const coming = walk(back, t - way - DRINK)
  return coming && { ...coming, step: pace(t), mug: true, home: [[coming.x, coming.y], ...back.slice(coming.passed)] }
}

// The way to the suite or back to the desk, from wherever it stands.
const PROMOTION = 2800, DRESSED = 1000, STRIDE = SPEED * 1.4
function route({ x, y }, to, seat) {
  const inside = x > HALL, home = [[seat.chairX, seat.aisle], [seat.chairX, seat.chairY]]
  const suite = [[SUITE.chairX, SUITE.door], [SUITE.chairX, SUITE.chairY]]
  if (to === 'suite' && inside) return [[x, y], ...(y > SUITE.door ? suite.slice(1) : suite)]
  if (to === 'desk' && x < HALL && y <= seat.aisle) return [[x, y], ...(y < seat.aisle ? home.slice(1) : home)]
  const hall = inside ? [[x, SUITE.door], [HALL, SUITE.door]] : [...(y < seat.aisle && x < HALL ? [[x, seat.aisle], [HALL, seat.aisle]] : [[HALL, y]])]
  return [[x, y], ...hall, ...(to === 'suite' ? [[HALL, SUITE.door], ...suite] : [[HALL, seat.aisle], ...home])]
}

// Where its trip number k has brought the main agent.
function ride(w, p, k, now) {
  const seat = deskAt(w.seat), trip = w.trips[k], before = w.trips[k - 1], wait = trip.to === 'suite' ? PROMOTION : 0
  let from = { x: SUITE.chairX, y: SUITE.chairY, seated: true, suite: true }
  if (before || trip.to === 'suite') {
    const last = before && ride(w, p, k - 1, trip.at)
    from = last && !(last.there && before.to === 'desk') ? last : life({ ...w, ...trip.was }, p, trip.at, { home: last?.home })
  }
  const way = route(from, trip.to, seat), ms = now - trip.at - wait, home = trip.at + wait + (length(way) / STRIDE) * 1000
  if (ms < 0) return { x: from.x, y: from.y, seated: from.seated, suite: from.suite, party: now - trip.at }
  const step = along(way, (ms / 1000) * STRIDE)
  if (step) return { x: step.x, y: step.y, dir: step.dir, step: pace(ms) }
  return trip.to === 'suite' ? { x: SUITE.chairX, y: SUITE.chairY, seated: true, suite: true, there: true } : { ...life({ ...w, status: 'working', rested: 0 }, p, now, { home }), there: true, home }
}

export function act(w, p, now) {
  const k = (w.trips?.length ?? 0) - 1
  if (k < 0) return life(w, p, now)
  const at = ride(w, p, k, now), suit = k > 0 || at.party === undefined || at.party > DRESSED
  const dressed = a => ({ ...a, pose: { ...a.pose, suit } })
  if (at.there) return dressed(life(w, p, now, { home: at.home, suite: at.suite }))
  const needs = w.status === 'needs', asks = { alert: needs, screen: 'off' }
  if (at.party !== undefined) {
    const up = at.party < 600 ? Math.round(8 * Math.sin((Math.PI * at.party) / 600)) : 0
    return dressed({ ...at, ...asks, say: needs ? w.note : p.temper.promoted, pose: { dir: 'y', sit: Boolean(at.seated), eyes: suit ? 'happy' : 'wide', arms: 'up', beat: Math.floor(now / 150) % 2, up } })
  }
  return dressed({ x: at.x, y: at.y, ...asks, say: needs ? w.note : w.status === 'fired' ? p.temper.fired : '', pose: { dir: at.dir, eyes: isBoss(w) ? 'happy' : 'open', step: at.step } })
}

const PAUSE = { done: 1900, fired: 2300, stopped: 3500, error: 4500 }

// home: when the main agent came back from the suite. suite: it sits there.
function life(w, p, now, { home = 0, suite = false } = {}) {
  const seat = deskAt(w.seat), t = now + p.beat * 7, beat = n => Math.floor(t / n) % 2
  const blink = (t % 4100) < 140 ? 'blink' : 'open'
  const sitting = suite ? { x: SUITE.chairX, y: SUITE.chairY, seated: true, suite } : { x: seat.chairX, y: seat.chairY, seated: true }
  const pose = more => ({ dir: 'x', sit: true, eyes: blink, ...more })
  const arrive = [[HALL, 2], [HALL, seat.aisle], [seat.chairX, seat.aisle], [seat.chairX, seat.chairY]]
  const settled = w.hiredAt + (length(arrive) / SPEED) * 1000

  if (w.leftAt) {
    const since = now - w.leftAt, wait = PAUSE[w.status] ?? 0
    const cutShort = w.leftAt < settled && walk(arrive, w.leftAt - w.hiredAt)
    const start = cutShort ? { x: cutShort.x, y: cutShort.y, seated: false } : sitting
    const say = since < 5500 ? p.temper[w.status] : ''
    const hold = w.status === 'fired' && since > 1100 ? 'box' : ''
    if (since < wait) {
      const still = { ...start, say, screen: 'off' }
      const stand = { dir: 'y', sit: !cutShort }
      if (w.status === 'done') return { ...still, screen: 'graph', pose: { ...stand, eyes: 'happy', arms: 'up', beat: beat(150), up: 2 * beat(150) } }
      if (w.status === 'fired') return { ...still, pose: { ...stand, eyes: 'wide', arms: hold ? 'hold' : 'up', hold, beat: 0 } }
      if (w.status === 'error') return { ...still, screen: 'error', sign: 'smoke', pose: { ...stand, eyes: 'cross' } }
      return { ...still, screen: 'pause', pose: { ...stand, eyes: 'sleepy' } }
    }
    const back = cutShort ? [[cutShort.x, cutShort.y], ...arrive.slice(0, cutShort.passed).reverse()] : [...arrive].reverse()
    let gone = since - wait
    // Good work is handed to the main agent on the way out.
    if (w.status === 'done' && !cutShort && w.seat < DESKS) {
      const boss = deskAt(0), spot = w.toSuite ? [SUITE.chairX - 4, SUITE.door] : [boss.chairX + 10, boss.aisle], line = w.toSuite ? SUITE.door : boss.aisle
      const there = [[seat.chairX, seat.chairY], [seat.chairX, seat.aisle], ...(seat.row || w.toSuite ? [[HALL, seat.aisle], [HALL, line]] : []), spot]
      const step = walk(there, gone)
      if (step) return { ...step, say, screen: 'off', pose: { dir: step.dir, eyes: 'happy', arms: 'hold', hold: 'paper', step: pace(gone) } }
      gone -= (length(there) / SPEED) * 1000
      if (gone < 1000) return { x: spot[0], y: spot[1], screen: 'off', pose: { dir: w.toSuite ? 'y' : '-y', arms: 'hold', hold: 'paper' } }
      back.splice(0, back.length, spot, [HALL, line], [HALL, 2])
      gone -= 1000
    }
    const step = walk(back, gone)
    return step && { ...step, say, screen: 'off', pose: { dir: step.dir, eyes: w.status === 'done' ? 'happy' : 'sleepy', arms: hold ? 'hold' : 'down', hold, step: pace(gone) } }
  }

  if (now < settled && !home && !suite) {
    const step = walk(arrive, now - w.hiredAt)
    if (step) return { ...step, screen: 'off', alert: w.status === 'needs', say: w.status === 'needs' ? w.note : '', pose: { dir: step.dir, eyes: blink, step: pace(now - w.hiredAt) } }
  }
  const out = suite ? undefined : w.status === 'idle' ? outing(seat, now - Math.max(w.since, home)) : w.rested ? outing(seat, w.since - Math.max(w.since - w.rested, home)) : undefined
  if (out && w.status === 'idle') {
    const { x, y, dir, step = -1, drinks, mug } = out
    if (drinks === undefined) return { x, y, screen: 'off', pose: { dir, eyes: mug ? 'happy' : blink, step, ...(mug && { arms: 'sip', hold: 'mug' }) } }
    const sip = drinks % 3000 > 1400
    return { x, y, screen: 'off', say: drinks > 1000 && drinks < 5500 ? p.temper.idle[0] : '', pose: { dir, eyes: sip ? 'happy' : blink, arms: 'sip', hold: 'mug', beat: sip ? 2 : 0 } }
  }
  if (out) {
    // Work came in during the break.
    const run = along(out.home, ((now - w.since) / 1000) * SPEED * 2.5)
    if (run) return { x: run.x, y: run.y, screen: 'off', alert: w.status === 'needs', say: w.status === 'needs' ? w.note : '', pose: { dir: run.dir, eyes: 'wide', step: Math.floor((now - w.since) / 70) % 4 } }
  }
  const hello = !home && !suite && now - settled < 4000 ? p.temper.hired : ''
  const here = { ...sitting, say: hello }

  if (w.status === 'needs') return { ...here, say: w.note, alert: true, screen: 'ask', pose: pose({ dir: 'y', eyes: 'wide', arms: 'wave', beat: beat(220) }) }
  if (w.status === 'firing') return { ...here, say: '', screen: 'pause', pose: pose({ dir: 'y', eyes: 'wide' }) }
  // Only the main agent stays on after these.
  if (['fired', 'stopped', 'error'].includes(w.status)) {
    const since = now - w.since, fresh = since < 5000
    return { ...here, say: fresh ? p.temper[w.status] : '', screen: w.status === 'error' ? 'error' : fresh ? 'pause' : 'off', sign: w.status === 'error' && 'smoke', pose: pose({ dir: 'y', eyes: fresh && w.status === 'fired' ? 'wide' : w.status === 'error' ? 'cross' : 'sleepy', arms: fresh && w.status === 'fired' ? 'up' : 'down' }) }
  }
  if (w.status === 'idle') return { ...here, ...rest(w, p, now, t, pose) }

  if (now - w.lastAt > QUIET) return { ...here, sign: 'quiet', screen: 'pause', pose: pose({ look: beat(900) ? 1 : -1, arms: 'chin' }) }
  if (!w.tool) return { ...here, sign: 'dots', screen: 'code', still: true, pose: pose({ arms: 'chin', look: beat(1700) ? 1 : 0 }) }
  const typing = pose({ arms: 'type', beat: beat(130) })
  switch (kindOf(w.tool)[1]) {
    case 'write': return { ...here, screen: 'code', pose: typing }
    case 'read': return { ...here, screen: 'doc', pose: pose({ look: Math.floor(t / 400) % 3 - 1, arms: beat(2600) ? 'mouse' : 'down', beat: 0 }) }
    case 'web': return { ...here, screen: 'web', pose: pose({ arms: 'mouse', beat: beat(500), look: beat(700) ? 1 : 0 }) }
    // It types the command, then watches it run with a drink in hand.
    case 'run': return { ...here, screen: 'term', pose: t % 7000 < 1800 ? typing : pose({ arms: 'sip', hold: 'mug', beat: t % 7000 > 4500 && t % 7000 < 5600 ? 2 : 0 }) }
    case 'hire': return { ...here, screen: 'hire', pose: pose({ dir: 'y', arms: 'hold', hold: 'paper' }) }
    default: return { ...here, screen: 'graph', pose: pose({ arms: 'mouse', beat: beat(600) }) }
  }
}

// Nothing to do: each has its own way to pass the time.
function rest(w, p, now, t, pose) {
  const turn = t % 12_000, talk = t % 55_000
  const say = talk < 4500 ? p.temper.idle[Math.floor(t / 55_000) % p.temper.idle.length] : ''
  if (p.habit === 'nap' || now - w.since > 240_000) return { say: '', screen: 'off', sign: 'zzz', pose: pose({ dir: 'y', eyes: 'blink' }) }
  const free = { say, screen: 'off' }
  if (turn < 5000) switch (p.habit) {
    case 'sip': return { ...free, pose: pose({ dir: 'y', arms: 'sip', hold: 'mug', beat: turn > 1500 && turn < 3500 ? 2 : 0, eyes: turn > 1500 && turn < 3500 ? 'happy' : 'open' }) }
    case 'spin': return { ...free, pose: pose({ dir: ['x', 'y', '-x', '-y'][Math.floor(turn / 160) % 4], eyes: 'happy', arms: 'up' }) }
    case 'hum': return { ...free, sign: 'note', pose: pose({ dir: 'y', eyes: 'happy', look: Math.floor(t / 500) % 2 ? 1 : -1 }) }
    case 'stretch': return { ...free, pose: pose({ dir: 'y', eyes: 'happy', arms: 'up', beat: Math.floor(t / 600) % 2 }) }
    default: return { ...free, pose: pose({ dir: Math.floor(turn / 1700) % 2 ? '-y' : 'y' }) }
  }
  return { ...free, pose: pose({ dir: 'y', look: Math.floor(t / 2300) % 3 - 1 }) }
}
