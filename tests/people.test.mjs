import test from 'node:test'
import assert from 'node:assert/strict'
import { meet } from '../web/people.js'

test('the same kind is the same character, and two at once are told apart', () => {
  const a = { id: 'a', type: 'Explore' }, b = { id: 'b', type: 'Explore' }, main = { id: 'main', type: 'main' }
  const first = new Map(meet([main, a, b], 'chat'))
  assert.notEqual(first.get('a').name, first.get('b').name)
  meet([main, b], 'chat')
  assert.equal(meet([main, b, { id: 'c', type: 'Explore' }], 'chat').get('c').name, first.get('a').name)
  assert.equal(meet([main, b], 'chat').get('b').name, first.get('b').name)
})

test('a full house still gives everyone a name', () => {
  const crowd = Array.from({ length: 60 }, (_, i) => ({ id: `x${i}`, type: 'general-purpose' }))
  assert.equal(meet(crowd, 'chat').size, 60)
})
