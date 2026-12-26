// Turns the mod's events into who is in the office and what each one is doing. No I/O.

export const MAIN = 'main'
const STAY = 20_000 // how long a finished worker stays, so that short jobs are seen
const LOG = 30 // how many of those who left are remembered

export const newOffice = () => ({ chat: '', place: '', workers: [], log: [] })

const freeSeat = workers => {
  for (let seat = 0; ; seat++) if (!workers.some(w => w.seat === seat)) return seat
}

const hire = (office, id, now) => {
  const worker = { id, type: 'main', job: '', boss: null, seat: freeSeat(office.workers), status: 'idle', tool: '', note: '', calls: [], asks: '', hiredAt: now, since: now, rested: 0, lastAt: now, leftAt: 0, trips: [] }
  office.workers.push(worker)
  return worker
}

// "claude-office" is the Claude Office Project's Office.
export const officeName = place => {
  const name = place.split(/[\s_-]+/).filter(Boolean).map(x => x[0].toUpperCase() + x.slice(1)).join(' ')
  return name ? `${name}${/\bproject$/i.test(name) ? '' : ' Project'}'s Office` : 'Claude Office'
}

export const isBoss = w => w.trips?.at(-1)?.to === 'suite'
export const canFire = w => !w.leftAt && (['working', 'needs'].includes(w.status) || (isBoss(w) && w.status !== 'firing'))
const team = office => office.workers.filter(w => w.id !== MAIN && !w.leftAt)

// While anyone works for it, the main agent is the boss and sits in the suite.
export function apply(office, e, now) {
  const main = office.workers.find(w => w.id === MAIN), was = main && { status: main.status, since: main.since, rested: main.rested }
  change(office, e, now)
  if (!main) return
  const to = team(office).length ? 'suite' : 'desk'
  // What it was doing when it set off says where it stood.
  if (to !== (main.trips.at(-1)?.to ?? 'desk')) main.trips = [...main.trips, { to, at: now, was }].slice(-40)
}

function change(office, e, now) {
  if (e.t === 'open') {
    Object.assign(office, { chat: e.chat, place: e.place })
    const main = hire(office, MAIN, now)
    if (e.busy) main.status = 'working'
    return
  }
  let w = office.workers.find(x => x.id === e.id)
  if (e.t === 'start') {
    w ??= hire(office, e.id, now)
    // How long the break was that this ends: it may have to run back to its desk.
    const rested = w.status === 'idle' ? now - w.since : 0
    Object.assign(w, { status: 'working', tool: '', note: '', calls: [], asks: '', since: now, rested, lastAt: now, leftAt: 0 })
    if (e.id === MAIN) w.job = e.job || w.job
    else Object.assign(w, { type: e.type ?? 'agent', job: e.job ?? '', boss: e.boss ?? MAIN })
    return
  }
  if (!w) return
  w.lastAt = now
  const leave = status => {
    // The news that it left can come twice, the second time with the better reason.
    const first = w.leftAt || now
    Object.assign(w, { status, tool: '', calls: [], leftAt: first })
    if (first === now) w.toSuite = team(office).length > 0 // where the one who gets its work is
    const { id, type, job, since } = w
    office.log = [{ id, type, job, since, status, leftAt: first }, ...office.log.filter(x => x.id !== id || x.since !== since)].slice(0, LOG)
  }
  // Tools can run side by side: show the newest one that is still going.
  const show = () => {
    const { tool = '', hint = '' } = w.calls.at(-1) ?? {}
    // News of a tool can come in late: it must not put a fired worker back to work.
    if (w.status === 'working') Object.assign(w, { tool, note: hint })
  }
  switch (e.t) {
    case 'tool':
    case 'tool-end':
      if (w.leftAt) return
      if (e.t === 'tool' && !w.calls.some(c => c.call === e.call)) w.calls.push({ call: e.call, tool: e.tool, hint: e.hint })
      if (e.t === 'tool-end') w.calls = w.calls.filter(c => c.call !== e.call)
      if (w.status === 'needs' && w.asks === e.tool) w.status = 'working'
      return show()
    case 'step': return void (w.status === 'needs' && Object.assign(w, { status: 'working', tool: '', note: '', calls: [] }))
    case 'needs': return void Object.assign(w, { status: 'needs', asks: e.tool, note: e.what })
    case 'end': {
      const bad = e.reason === 'error' || e.reason === 'refusal'
      if (w.id !== MAIN) {
        // A subagent stopped by hand has no report to say so until later.
        if (w.leftAt) return
        return void (bad ? leave('error') : e.reason === 'aborted' ? leave('stopped') : leave('done'))
      }
      return void Object.assign(w, { status: bad ? 'error' : e.reason === 'aborted' ? (w.status === 'fired' ? 'fired' : 'stopped') : 'idle', tool: '', note: '', calls: [], since: now })
    }
    case 'left': return void leave({ completed: 'done', failed: 'error', stopped: 'stopped', fired: 'fired' }[e.status])
    case 'firing':
      // The whole team goes with the boss.
      for (const x of w.id === MAIN ? team(office) : []) x.status = 'firing'
      if (w.id !== MAIN || ['working', 'needs'].includes(w.status)) w.status = 'firing'
      return
    case 'fired': return void (w.id === MAIN ? Object.assign(w, { status: 'fired', tool: '', note: '', calls: [], since: now }) : leave('fired'))
    case 'fire-failed': return void Object.assign(w, { status: w.leftAt ? w.status : 'working', note: `Could not stop: ${e.why}` })
  }
}

// Drops the workers who have left. True if anyone did.
export function clear(office, now) {
  const before = office.workers.length
  office.workers = office.workers.filter(w => !w.leftAt || now - w.leftAt < STAY)
  return office.workers.length !== before
}
