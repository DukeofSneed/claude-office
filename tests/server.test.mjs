// The real server on a copy of the project: it must serve all the page needs, and an update must not break an open office.
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('an open office keeps its page through an update, but takes new names', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'office-server-')), link = join(dir, 'link.txt')
  for (const f of ['server.mjs', 'roster.mjs', 'web']) cpSync(join(import.meta.dirname, '..', f), join(dir, f), { recursive: true })
  const server = spawn('node', [join(dir, 'server.mjs')], { env: { ...process.env, OFFICE_LINK_FILE: link }, stdio: ['pipe', 'pipe', 'inherit'] })
  try {
    await new Promise(resolve => server.stdout.once('data', resolve))
    const url = new URL(readFileSync(link, 'utf8'))
    const cookie = (await fetch(url, { redirect: 'manual' })).headers.get('set-cookie').split(';')[0]
    const get = path => fetch(new URL(path, url), { headers: { cookie } })

    const seen = new Set(), todo = ['/office.html']
    for (const path of todo) {
      if (seen.has(path)) continue
      seen.add(path)
      const answer = await get(path)
      assert.equal(answer.status, 200, path)
      if (path.endsWith('.png')) continue
      for (const [, next] of (await answer.text()).matchAll(/(?:^import .* from '|(?:src|href)=")([^'"]+)/gm)) todo.push(new URL(next, new URL(path, url)).pathname)
    }
    assert.ok(seen.has('/roster.mjs') && seen.has('/icon.png'))

    for (const f of ['office.js', 'people.js']) writeFileSync(join(dir, 'web', f), '// new')
    assert.notEqual(await (await get('/office.js')).text(), '// new')
    assert.equal(await (await get('/people.js')).text(), '// new')
    assert.equal((await fetch(new URL('/office.js', url))).status, 403)
    assert.equal((await fetch(url.origin + '//')).status, 400)
    assert.equal((await get('/server.mjs')).status, 404)
  } finally {
    const gone = new Promise(resolve => server.on('exit', resolve))
    server.stdin.end()
    await gone
    rmSync(dir, { recursive: true })
  }
})
