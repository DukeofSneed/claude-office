// Fires real subagents of the real Claude Code engine; only the model is scripted. No login, no tokens.
// Run: node tests/firing.live.mjs <path to claude.exe>     (about 25 s)
import { createServer } from 'node:http'
import { spawn, execFile } from 'node:child_process'
import { mkdtempSync, existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const exe = process.argv[2], plugin = resolve(import.meta.dirname, '..'), cwd = mkdtempSync(join(tmpdir(), 'office-'))
const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(5), ...a)
const sleep = ms => new Promise(r => setTimeout(r, ms))
const pings = n => new Promise(r => execFile('powershell', ['-NoProfile', '-Command', `@(Get-CimInstance Win32_Process -Filter "Name='PING.EXE'" | Where-Object { $_.CommandLine -match '127\\.0\\.0\\.${n}(\\D|$)' }).Count`], (e, out) => r(+out)))

// --- the scripted model
const ping = (n, times) => ({ name: 'Bash', input: { command: `/c/Windows/System32/PING.EXE -n ${times} 127.0.0.${n}`, timeout: 400000, description: `Ping ${n}` } })
const hire = (description, prompt, background) => ({ name: 'Agent', input: { description, prompt, subagent_type: 'general-purpose', run_in_background: background } })
const told = [], cut = []
const script = body => {
  const words = m => typeof m.content === 'string' ? m.content : m.content.map(p => p.text ?? (p.type === 'tool_result' ? 'RESULT ' + JSON.stringify(p.content) : '')).join('\n')
  const all = body.messages.filter(m => m.role === 'user').map(words), last = all.at(-1)
  const task = /TASK-(\w+)/.exec(all[0])?.[1]
  if (!body.tools?.length) return 'ok'
  if (task) {
    if (task === 'LEFTOVER' && last.includes('RESULT')) return [ping(13, 300)]
    if (task === 'PARENT' && last.includes('RESULT')) return [ping(15, 300)]
    if (last.includes('RESULT')) return `${task} finished`
    return { SLOW: [ping(7, 300)], COUNT: [ping(8, 12)], STORY: 'story', FRONT: [ping(9, 300)], UNDER: [ping(11, 300)], WAIT: [ping(14, 300)], PARENT: [hire('Wait ping', 'TASK-WAIT', false)], LEFTOVER: [{ name: 'Bash', input: { ...ping(12, 300).input, run_in_background: true } }] }[task]
  }
  if (/fired this agent|task-notification|RESULT/.test(last)) told.push(last)
  if (last.includes('GO-BACK')) return [hire('Slow ping', 'TASK-SLOW', true), hire('Long story', 'TASK-STORY', true), hire('Untouched count', 'TASK-COUNT', true)]
  if (last.includes('GO-FRONT')) return [hire('Front ping', 'TASK-FRONT', false)]
  if (last.includes('GO-BOTH')) return [hire('Side ping', 'TASK-COUNT', true), hire('Under ping', 'TASK-UNDER', false)]
  if (last.includes('GO-WAIT')) return [hire('Parent', 'TASK-PARENT', true)]
  if (last.includes('GO-LEFTOVER')) return [hire('Leftover ping', 'TASK-LEFTOVER', true)]
  if (last.includes('GO-MAIN')) return [ping(10, 300)]
  return 'Noted.'
}
const model = createServer(async (req, res) => {
  let raw = ''; for await (const d of req) raw += d
  if (!req.url.includes('/messages') || req.url.includes('count_tokens')) return res.writeHead(200, { 'content-type': 'application/json' }).end('{"input_tokens":1}')
  const body = JSON.parse(raw), answer = script(body)
  const usage = { input_tokens: 1, output_tokens: 1 }
  const blocks = typeof answer === 'string' ? [{ type: 'text', text: answer }] : answer.map((t, i) => ({ type: 'tool_use', id: `toolu_${Date.now()}_${i}`, ...t }))
  const stop_reason = typeof answer === 'string' ? 'end_turn' : 'tool_use'
  const message = { id: `msg_${Date.now()}`, type: 'message', role: 'assistant', model: body.model, content: [], stop_reason: null, stop_sequence: null, usage }
  if (!body.stream) return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ ...message, content: blocks, stop_reason }))
  res.writeHead(200, { 'content-type': 'text/event-stream' })
  const emit = (type, more) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...more })}\n\n`)
  emit('message_start', { message })
  for (const [index, b] of blocks.entries()) {
    if (b.type === 'tool_use') {
      emit('content_block_start', { index, content_block: { ...b, input: {} } })
      emit('content_block_delta', { index, delta: { type: 'input_json_delta', partial_json: JSON.stringify(b.input) } })
    } else {
      emit('content_block_start', { index, content_block: { type: 'text', text: '' } })
      if (answer === 'story') { // a reply that takes two minutes to write
        for (let i = 0; i < 480 && !res.destroyed; i++) { emit('content_block_delta', { index, delta: { type: 'text_delta', text: 'The lamp turned. ' } }); await sleep(250) }
        if (res.destroyed) return void cut.push('story')
      } else emit('content_block_delta', { index, delta: { type: 'text_delta', text: b.text } })
    }
    emit('content_block_stop', { index })
  }
  emit('message_delta', { delta: { stop_reason, stop_sequence: null }, usage }); emit('message_stop', {}); res.end()
})
await new Promise(r => model.listen(0, '127.0.0.1', r))

// --- the chat
const env = { ...process.env, OFFICE_LINK_FILE: join(cwd, 'link.txt'), ANTHROPIC_BASE_URL: `http://127.0.0.1:${model.address().port}`, ANTHROPIC_API_KEY: 'scripted', CLAUDE_CONFIG_DIR: join(cwd, 'config') }
for (const k of Object.keys(env)) if (/^CLAUDECODE$|^CLAUDE_CODE_/.test(k)) delete env[k]
const chat = spawn(exe, ['-p', '--plugin-dir', plugin, '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--allowedTools', 'Bash,Agent', '--debug-file', join(cwd, 'debug.log')], { cwd, env })
const say = content => chat.stdin.write(JSON.stringify({ type: 'user', message: { role: 'user', content } }) + '\n')
chat.stderr.on('data', d => log('stderr', String(d).slice(0, 300)))
let errors = ''; chat.stdout.on('data', d => { if (/"is_error":true/.test(d)) errors += d })
process.on('uncaughtException', e => { log('FAIL', e.message, cwd, errors.slice(0, 600)); chat.kill(); process.exit(1) })
setTimeout(() => { log('TIME LIMIT', cwd, errors.slice(0, 600)); chat.kill(); process.exit(1) }, 70_000)

say('/office')
while (!existsSync(env.OFFICE_LINK_FILE)) await sleep(100)
await sleep(100)
const link = readFileSync(env.OFFICE_LINK_FILE, 'utf8'), home = new URL(link).origin
const cookie = (await fetch(link, { redirect: 'manual' })).headers.get('set-cookie').split(';')[0]
let workers = [], seen = new Map()
const fired = new Set() // also those who were fired for a blink only: news of it can put the main agent back to work at once
;(async () => {
  let b = ''
  for await (const d of (await fetch(home + '/events', { headers: { cookie } })).body) {
    b += new TextDecoder().decode(d); const l = b.split('\n\n'); b = l.pop()
    for (const x of l) for (const w of workers = JSON.parse(x.slice(6)).workers) {
      const line = `${w.type} "${w.job}" ${w.status} ${w.tool} ${w.note}`
      if (seen.get(w.id) !== line) log('  desk', w.seat, line)
      seen.set(w.id, line)
      if (w.status === 'fired') fired.add(w.id)
    }
  }
})().catch(() => {})
const until = async (what, test) => { for (let i = 0; i < 120; i++) { const got = test(); if (got) return got; await sleep(100) } throw new Error('never: ' + what) }
const by = job => workers.find(w => job === 'main' ? w.id === 'main' : w.job === job)
let failed = 0
const check = (name, ok, more = '') => { if (!ok) failed++; log(ok ? 'PASS' : 'FAIL', name, more) }
const fire = async (job, n) => {
  if (n) check(`${job}: its command is running`, await pings(n) > 0)
  const from = Date.now(), { id } = by(job)
  fired.delete(id)
  await fetch(`${home}/fire?id=${id}`, { method: 'POST', headers: { cookie, origin: home } })
  await until(job + ' fired', () => fired.has(id))
  check(`${job}: gone within 5 s`, Date.now() - from < 5000, `(${((Date.now() - from) / 1000).toFixed(2)} s)`)
  if (n) { await sleep(500); check(`${job}: its command is gone`, await pings(n) === 0) }
}

say('GO-BACK')
await until('all at work', () => by('Slow ping')?.tool && by('Untouched count')?.tool && by('Long story'))
await sleep(2000)
await fire('Slow ping', 7)
await fire('Long story')
await until('the story stops', () => cut.length).then(() => check('Long story: the reply was cut off', true), () => check('Long story: the reply was cut off', false))
check('the untouched one is still at work', by('Untouched count')?.status === 'working' && await pings(8) > 0)
await until('the main agent is told', () => told.filter(t => t.includes('fired this agent')).length >= 2).then(() => check('the main agent was told about both', true), () => check('the main agent was told about both', false, JSON.stringify(told).slice(0, 1500)))
await until('the untouched one finishes', () => by('Untouched count')?.status === 'done').then(() => check('the untouched one finished its job', true), () => check('the untouched one finished its job', false))
say('GO-FRONT')
await until('front', () => by('Front ping')?.tool); await sleep(1500)
await fire('Front ping', 9)
await until('main carries on', () => by('main').status === 'idle').then(() => check('the main agent carried on after a foreground agent was fired', true), () => check('the main agent carried on after a foreground agent was fired', false))
say('GO-MAIN')
await until('main ping', () => by('main')?.tool === 'Bash'); await sleep(1500)
await fire('main', 10)
await sleep(500)
say('GO-LEFTOVER')
await until('leftover', () => by('Leftover ping')?.note === 'Ping 13'); await sleep(1500)
check('Leftover ping: its background command is running', await pings(12) > 0)
await fire('Leftover ping', 13)
check('Leftover ping: its background command is gone too', await pings(12) === 0)
await sleep(300)
say('GO-BOTH')
await until('both', () => by('Under ping')?.tool && by('Side ping')?.tool); await sleep(1500)
await fire('main', 11)
check('a fired boss takes the one it waits for with it', by('Under ping')?.status !== 'working', by('Under ping')?.status)
check('a fired boss takes the background agent with it', by('Side ping')?.status !== 'working' && await pings(8) === 0, by('Side ping')?.status)
await until('main rests', () => ['idle', 'fired'].includes(by('main').status)); await sleep(1500)
say('GO-WAIT')
await until('boss waits', () => by('Wait ping')?.tool && by('main').status === 'idle'); await sleep(1500)
check('Wait ping: its command is running', await pings(14) > 0)
await fetch(`${home}/fire?id=main`, { method: 'POST', headers: { cookie, origin: home } })
await until('the team of a waiting boss', () => by('Wait ping')?.status === 'fired'); await sleep(1000)
check('a boss who only waits can be fired, and the team goes', await pings(14) === 0)
check('an agent that waits for its own agent goes with the boss, and does nothing more', by('Parent')?.status === 'fired' && await pings(15) === 0, by('Parent')?.status)
let open = true
const ended = fetch(home + '/events', { headers: { cookie } }).then(async r => { for await (const _ of r.body); }).catch(() => {}).then(() => { open = false })
await sleep(200)
say('/office close')
await Promise.race([ended, sleep(3000)])
check('/office close ends the office server', !open)
log('--- what the main agent was told:'); for (const t of told.filter(t => t.includes('fired this agent'))) log(JSON.stringify(t.slice(0, 700)))
chat.kill(); log(failed ? `${failed} FAILED` : 'ALL PASSED', cwd); process.exit(failed ? 1 : 0)
