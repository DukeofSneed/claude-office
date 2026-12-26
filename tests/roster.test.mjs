import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, canFire, clear, isBoss, newOffice, officeName } from '../roster.mjs'

const office = (...events) => {
  const o = newOffice()
  apply(o, { t: 'open', chat: 'c', place: 'p' }, 0)
  events.forEach((e, i) => apply(o, e, i + 1))
  return o
}
const who = (o, id) => o.workers.find(w => w.id === id)
const sub = { t: 'start', id: 'a', type: 'Explore', job: 'Find the bug' }

test('a subagent walks in with its job, works, and leaves after a while', () => {
  const o = office({ t: 'start', id: 'main', job: 'Fix it' }, sub, { t: 'tool', id: 'a', tool: 'Grep', hint: 'todo' })
  assert.equal(who(o, 'main').job, 'Fix it')
  assert.deepEqual([who(o, 'a').job, who(o, 'a').status, who(o, 'a').tool, who(o, 'a').seat], ['Find the bug', 'working', 'Grep', 1])
  apply(o, { t: 'end', id: 'a', reason: 'answer' }, 100)
  assert.equal(who(o, 'a').status, 'done')
  assert.equal(clear(o, 5_000), false)
  assert.equal(clear(o, 30_000), true)
  assert.equal(o.workers.length, 1)
})

test('needing the user shows on the one who asks, and clears once the tool may run', () => {
  const bash = { t: 'tool', id: 'a', call: 1, tool: 'Bash', hint: 'Build' }
  const o = office({ t: 'start', id: 'main', job: 'x' }, sub, bash, { t: 'needs', id: 'a', tool: 'Bash', what: 'Can I use Bash?' }, { t: 'tool-end', id: 'a', call: 9, tool: 'Read' })
  assert.equal(who(o, 'a').status, 'needs')
  assert.equal(who(o, 'main').status, 'working')
  apply(o, bash, 9)
  assert.deepEqual([who(o, 'a').status, who(o, 'a').tool, who(o, 'a').note], ['working', 'Bash', 'Build'])
})

test('of two tools side by side, the one still going is shown', () => {
  const o = office(sub, { t: 'tool', id: 'a', call: 1, tool: 'Bash', hint: 'long' }, { t: 'tool', id: 'a', call: 2, tool: 'Read', hint: 'x.js' }, { t: 'tool-end', id: 'a', call: 2, tool: 'Read' })
  assert.deepEqual([who(o, 'a').tool, who(o, 'a').note], ['Bash', 'long'])
})

test('fired stays fired, whichever order the endings come in', () => {
  const ends = [{ t: 'end', id: 'a', reason: 'aborted' }, { t: 'left', id: 'a', status: 'fired' }, { t: 'fired', id: 'a' }]
  for (const order of [[0, 1, 2], [2, 0, 1], [1, 2, 0], [2, 1, 0], [0, 2, 1], [1, 0, 2]]) {
    assert.equal(who(office(sub, { t: 'firing', id: 'a' }, ...order.map(i => ends[i])), 'a').status, 'fired')
  }
})

test('late news of a tool does not put a fired main agent back to work', () => {
  const o = office({ t: 'start', id: 'main', job: 'x' }, { t: 'tool', id: 'main', call: 1, tool: 'Agent', hint: '' }, { t: 'firing', id: 'main' }, { t: 'fired', id: 'main' }, { t: 'tool-end', id: 'main', call: 1, tool: 'Agent' }, { t: 'end', id: 'main', reason: 'aborted' })
  assert.equal(who(o, 'main').status, 'fired')
})

test('a failed firing puts the worker back to work and says why', () => {
  const w = who(office(sub, { t: 'firing', id: 'a' }, { t: 'fire-failed', id: 'a', why: 'no such task' }), 'a')
  assert.deepEqual([w.status, w.note], ['working', 'Could not stop: no such task'])
})

test('errors and stops are told apart, and the main agent never leaves', () => {
  assert.equal(who(office(sub, { t: 'end', id: 'a', reason: 'error' }), 'a').status, 'error')
  const o = office({ t: 'start', id: 'main', job: 'x' }, { t: 'end', id: 'main', reason: 'aborted' })
  assert.equal(who(o, 'main').status, 'stopped')
  assert.equal(clear(o, 1e9), false)
})

test('a seat is reused once its worker has left', () => {
  const o = office(sub, { ...sub, id: 'b' }, { t: 'end', id: 'a', reason: 'answer' })
  clear(o, 1e9)
  apply(o, { ...sub, id: 'c' }, 1e9)
  assert.deepEqual([who(o, 'b').seat, who(o, 'c').seat], [2, 1])
})

test('those who left stay in the log, once for each job, with the better reason', () => {
  const office = newOffice()
  apply(office, { t: 'open', chat: 'c', place: 'p' }, 0)
  apply(office, { t: 'start', id: 'a', type: 'Explore', job: 'Look' }, 1000)
  apply(office, { t: 'end', id: 'a', reason: 'aborted' }, 5000)
  apply(office, { t: 'left', id: 'a', status: 'fired' }, 5100)
  clear(office, 60_000)
  assert.deepEqual(office.log, [{ id: 'a', type: 'Explore', job: 'Look', since: 1000, status: 'fired', leftAt: 5000 }])
  apply(office, { t: 'start', id: 'a', type: 'Explore', job: 'Look again' }, 70_000)
  apply(office, { t: 'left', id: 'a', status: 'completed' }, 80_000)
  assert.deepEqual(office.log.map(x => x.job), ['Look again', 'Look'])
})

test('firing the boss fires the whole team, also while it only waits', () => {
  const o = office({ t: 'start', id: 'main', job: 'x' }, sub, { ...sub, id: 'b' }, { t: 'end', id: 'main', reason: 'answer' })
  assert.ok(isBoss(who(o, 'main')) && canFire(who(o, 'main')))
  apply(o, { t: 'firing', id: 'main' }, 10)
  assert.deepEqual(o.workers.map(w => w.status), ['idle', 'firing', 'firing'])
  for (const id of ['a', 'b']) apply(o, { t: 'fired', id }, 11)
  assert.ok(!isBoss(who(o, 'main')) && !canFire(who(o, 'main')))
})

test('the office is named after the project', () => {
  assert.deepEqual(['claude-office', 'Claude Funstuff', 'my_project', ''].map(officeName), ["Claude Office Project's Office", "Claude Funstuff Project's Office", "My Project's Office", 'Claude Office'])
})

test('a refused request does not keep the worker waving', () => {
  const o = office(sub, { t: 'tool', id: 'a', call: 1, tool: 'Bash', hint: 'Build' }, { t: 'needs', id: 'a', tool: 'Bash', what: 'Can I use Bash?' }, { t: 'step', id: 'a' })
  assert.deepEqual([who(o, 'a').status, who(o, 'a').tool], ['working', ''])
})

test('a late second report does not make it leave twice', () => {
  const o = office(sub, { t: 'end', id: 'a', reason: 'answer' })
  apply(o, { t: 'left', id: 'a', status: 'completed' }, 5000)
  assert.equal(who(o, 'a').leftAt, 2)
})
