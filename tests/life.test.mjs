// The main agent's coffee break: it must never jump from one place to another, and always get back to work.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { apply, newOffice } from '../roster.mjs'
import { person } from '../web/people.js'

globalThis.OffscreenCanvas = class { constructor(width, height) { Object.assign(this, { width, height }) } getContext() { return { fillRect() {}, drawImage() {} } } }
const { act } = await import('../web/life.js')
const { CAFE } = await import('../web/art.js')
const p = person('main demo'), far = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y)
const idleOffice = () => { const office = newOffice(); apply(office, { t: 'open', chat: 'demo', place: 'x' }, 0); return office }

test('it walks to the coffee, drinks and comes back, without a jump', () => {
  const [w] = idleOffice().workers
  let last, seen = 0
  for (let now = 20_000; now < 240_000; now += 50) {
    const a = act(w, p, now)
    if (last) assert.ok(far(a, last) < 6, `a jump at ${now}: ${far(a, last)}`)
    if (far(a, CAFE) === 0) seen++
    last = a
  }
  assert.ok(seen > 200)
  assert.ok(last.seated)
})

test('work that comes in at any moment of the break brings it back to its desk', () => {
  for (let rest = 20_000; rest < 60_000; rest += 700) {
    const office = idleOffice(), before = act({ ...office.workers[0] }, p, rest)
    apply(office, { t: 'start', id: 'main', job: 'Go' }, rest)
    const [w] = office.workers
    assert.ok(far(act(w, p, rest), before) < 6, `a jump when work comes at ${rest}`)
    assert.ok(act(w, p, rest + 4500).seated, `not back after a break of ${rest}`)
  }
})

test('it is promoted, sits in the suite in a suit, and goes back, without a jump, whenever the team comes and goes', () => {
  const sub = { t: 'start', id: 'a', type: 'Explore', job: 'Look' }
  for (const busy of [true, false]) for (let start = 300; start < 60_000; start += 1700) for (const stay of [500, 3100, 5000, 9000, 40_000]) {
    const office = idleOffice(), [w] = office.workers, back = start + stay, again = back + (start % 6000), end = again + 30_000
    if (busy) apply(office, { t: 'start', id: 'main', job: 'Go' }, 200)
    const todo = [[start, sub], [back, { t: 'left', id: 'a', status: 'completed' }], [again, { ...sub, id: 'b' }]]
    let last
    for (let now = 250; now < end; now += 50) {
      while (todo.length && todo[0][0] <= now) apply(office, todo.shift()[1], now)
      const a = act(w, p, now)
      if (last) assert.ok(far(a, last) < 9, `a jump of ${far(a, last)} at ${now} (${busy}, ${start}, ${stay})`)
      if (now > start + 1100) assert.ok(a.pose.suit)
      if (stay === 40_000 && now === back - 50) assert.ok(a.suite && a.seated)
      last = a
    }
    assert.ok(last.suite && last.seated)
    apply(office, { t: 'left', id: 'b', status: 'completed' }, end)
    assert.ok(act(w, p, end + 12_000).seated && !act(w, p, end + 12_000).suite)
  }
})

test('many short jobs in a row do not make the boss jump', () => {
  for (const [work, gap] of [[4000, 1000], [5000, 2000], [3000, 1000]]) {
    const office = idleOffice(), [w] = office.workers
    let last, hired = 0
    for (let now = 5000; now < 160_000; now += 50) {
      const t = (now - 5000) % (work + gap)
      if (t === 0) apply(office, { t: 'start', id: `s${++hired}`, type: 'Explore', job: 'x' }, now)
      if (t === work) apply(office, { t: 'left', id: `s${hired}`, status: 'completed' }, now)
      const a = act(w, p, now)
      if (last) assert.ok(far(a, last) < 9, `a jump of ${far(a, last)} at ${now}`)
      last = a
    }
  }
})
