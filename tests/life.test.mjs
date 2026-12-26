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
