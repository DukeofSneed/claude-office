// A made-up office with a worker in every state, to look at the art without a chat.
// Run: node tests/demo.mjs [file to write the link to]. With no file, it opens the window.
import { spawn } from 'node:child_process'
import { join } from 'node:path'

const env = { ...process.env, ...(process.argv[2] && { OFFICE_LINK_FILE: process.argv[2] }) }
const server = spawn('node', [join(import.meta.dirname, '../server.mjs')], { env, stdio: ['pipe', 'pipe', 'inherit'] })
const send = e => server.stdin.write(JSON.stringify(e) + '\n')
let n = 0
const here = new Set()
const hire = (type, job, tool, hint, more) => {
  const id = `demo${++n}`
  here.add(id)
  send({ t: 'start', id, type, job })
  if (tool) send({ t: 'tool', id, call: 1, tool, hint })
  if (more) setTimeout(() => { if (more.t !== 'needs' && !here.delete(id)) return; send({ id, ...more }) }, more.after ?? 0)
  return id
}
// Firing works here too: the worker is told, and leaves.
server.stdout.on('data', d => { for (const line of String(d).trim().split('\n')) { const { fire } = JSON.parse(line); if (fire) setTimeout(() => { for (const id of fire === 'main' ? [...here, 'main'] : [fire]) { here.delete(id); send({ t: 'fired', id }) } }, 400) } })
server.on('exit', () => process.exit())

send({ t: 'open', chat: 'demo', place: 'Arcade game' })
send({ t: 'start', id: 'main', job: 'Add a leaderboard to the lobby' })
send({ t: 'tool', id: 'main', call: 1, tool: 'Agent', hint: 'Find the save code' })
hire('Explore', 'Find where scores are saved', 'Grep', 'SaveScore')
hire('general-purpose', 'Write the leaderboard screen', 'Write', 'Leaderboard.luau')
hire('web-fetch', 'Read the data store guide', 'WebFetch', 'create.roblox.com')
hire('general-purpose', 'Run the tests', 'Bash', 'Run every unit test')
hire('Plan', 'Plan the score reset', '', '')
hire('code-reviewer', 'Review the shop change', '', '', { t: 'needs', tool: 'Bash', what: 'Can I use Bash?', after: 9000 })
const cycle = () => {
  hire('claude-code-guide', 'Look up the size limits', 'Read', 'limits.md', { t: 'left', status: 'completed', after: 12_000 })
  hire('statusline-setup', 'Tidy the settings', 'Edit', 'settings.json', { t: 'end', reason: 'error', after: 15_000 })
}
cycle()
setInterval(cycle, 36_000)
