// Reports this chat's agents to the office server and fires them when it asks.
// Until /office is run in the chat, nothing is recorded or sent.

const MAIN = 'main'
const ASKS = { AskUserQuestion: 'I have a question', ExitPlanMode: 'Look at my plan' }
const FIRED_NOTE =
  'The user fired this agent from the office. Its task is cancelled: do not wait for it, ' +
  'and do not start a replacement unless the user asks. Tell the user in one line what was left unfinished.'

let office // the server's pipes while the office is open
let heard // tells /office whether the window opened
let mainTurn // the id of the main agent's running turn
const fired = new Set()
const commands = new Map() // the main agent's running commands, by call: how to cut each one off

function send($, event) {
  if (!office) return
  // A send from a step that was just cancelled fails, and that says nothing about the office:
  // only listen() decides that it has closed.
  // These two characters end a line for the server, but JSON leaves them as they are.
  $.process.send({ token: office, text: JSON.stringify(event).replace(/[\u2028\u2029]/g, ' ') + '\n' }).catch(() => {})
}

// What a tool call is about, in a few words.
function hint(input = {}) {
  const path = input.file_path ?? input.notebook_path
  const text = input.description ?? (path && path.split(/[\\/]/).pop()) ?? input.pattern ?? input.query ?? input.url ?? input.skill ?? ''
  return String(text).split('\n')[0].slice(0, 80)
}

function sendTool($, e) {
  const at = { id: e.agentId ?? MAIN, call: e.tool_use_id, tool: e.tool }
  if (ASKS[e.tool]) send($, { t: 'needs', ...at, what: ASKS[e.tool] })
  else send($, { t: 'tool', ...at, hint: hint(e.input ?? e) })
}

// One that waits for an agent of its own is at work too.
const atWork = async $ => (await $.agent.list()).filter(a => ['running', 'waiting'].includes(a.status))

async function sendStart($, id) {
  const agent = (await $.agent.list()).find(a => a.id === id)
  send($, { t: 'start', id, type: agent?.type, job: agent?.description, boss: agent?.parentId })
}

// Firing the main agent fires everyone who works for it, whether it is in a turn itself or waiting.
async function fireAll($) {
  const working = mainTurn !== undefined
  await Promise.all((await atWork($)).map(a => fire($, a.id)))
  if (working) await fire($, MAIN)
  // One that was being hired just then.
  await Promise.all((await atWork($)).map(a => fire($, a.id)))
}

async function fire($, id) {
  try {
    if (id === MAIN) {
      const ended = [...commands.values()].map(c => {
        c.cut({ deny: 'The user stopped this from the office.' })
        return c.ended
      })
      await Promise.race([Promise.all(ended), $.clock.sleep(2000)])
      if (mainTurn) await $.turn.abort({ turnId: mainTurn })
    } else {
      fired.add(id)
      const { deny } = await $.tool.call({ tool: 'TaskStop', task_id: id })
      if (deny) throw new Error(deny)
    }
    send($, { t: 'fired', id })
  } catch (error) {
    fired.delete(id)
    send($, { t: 'fire-failed', id, why: String(error?.message ?? error).slice(0, 200) })
  }
}

// Runs for as long as the office is open: one JSON line for each request from the page.
async function listen($, token) {
  let rest = ''
  try {
    for (;;) {
      const piece = await $.process.read({ token })
      if (piece.exit) break
      if (piece.stream !== 'stdout') continue
      const lines = (rest + piece.text).split('\n')
      rest = lines.pop()
      for (const line of lines) {
        const news = JSON.parse(line)
        if (news.fire) void (news.fire === MAIN ? fireAll($).catch(() => {}) : fire($, news.fire))
        if (news.window) heard?.(news.window)
      }
    }
  } catch {
    // The pipe is gone: the office is closed.
  }
  if (office === token) office = undefined
  heard?.('The office closed right away.')
}

async function windowOpened($) {
  const news = await Promise.race([new Promise(resolve => { heard = resolve }), $.clock.sleep(5000)])
  heard = undefined
  return news === 'open' ? 'The office is open. Everyone working on this chat shows up there.' : news ?? 'The office did not answer.'
}

async function openOffice($) {
  if (office) {
    send($, { t: 'show' })
    return windowOpened($)
  }
  let token
  try {
    ;({ token } = await $.process.open({ argv: ['node', `${$.plugin.root}/server.mjs`] }))
  } catch (error) {
    return `The office needs Node, and it did not start: ${error?.message ?? error}`
  }
  const text = windowOpened($)
  office = token
  void listen($, token)
  const cwd = await $.session.cwd()
  send($, { t: 'open', chat: await $.session.id(), place: cwd.split(/[\\/]/).pop(), busy: mainTurn !== undefined })
  for (const agent of await atWork($)) await sendStart($, agent.id)
  return text
}

/** @type {import('claude-code').Register} */
export const register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'office', description: "Open the office and watch this chat's agents work", argumentHint: '[close]', immediate: true })
    return next(e)
  })

  on('command.run', { command: 'office' }, async ($, e) => {
    if (e.args.trim() === 'close') {
      if (office) await $.process.close({ token: office })
      office = undefined
      return { text: 'The office is closed.' }
    }
    return { text: await openOffice($) }
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      mainTurn = e.turnId
      // A turn that an agent's report started is still about the user's last request.
      const job = /^\s*<[a-z-]+>/.test(e.text) ? '' : e.text.trim().split('\n')[0].slice(0, 120)
      send($, { t: 'start', id: MAIN, job })
    } else if (office) {
      await sendStart($, e.agentId)
    }
    return next(e)
  })

  on('turn.complete', ($, e, next) => {
    if (e.agentId === undefined) mainTurn = undefined
    send($, { t: 'end', id: e.agentId ?? MAIN, reason: e.reason })
    return next(e)
  })

  // tool.check and the classic events only listen. Hooking tool.call for every tool would switch
  // off background web fetches in chats that never open the office.
  on('tool.check', ($, e, next) => {
    if (e.tool_use_id) sendTool($, e)
    return next(e)
  })

  // Aborting the main agent's turn leaves its running command alive, so firing it answers the
  // command itself first. A stopped subagent's command ends with it.
  on('tool.run', { tool: ['Bash', 'PowerShell'] }, async ($, e, next) => {
    sendTool($, e) // the user may just have allowed it
    const run = next(e)
    if (e.agentId !== undefined) return run
    const cut = new Promise(resolve => commands.set(e.tool_use_id, { cut: resolve, ended: run.catch(() => {}) }))
    try {
      return await Promise.race([run, cut])
    } finally {
      commands.delete(e.tool_use_id)
    }
  })

  on('classic.PermissionRequest', ($, e, next) => {
    send($, { t: 'needs', id: e.agent_id ?? MAIN, tool: e.tool_name, what: `Can I use ${e.tool_name.split('__').pop()}?` })
    return next(e)
  })

  on('classic.PostToolUse', ($, e, next) => {
    send($, { t: 'tool-end', id: e.agent_id ?? MAIN, call: e.tool_use_id, tool: e.tool_name })
    return next(e)
  })

  on('classic.PostToolUseFailure', ($, e, next) => {
    send($, { t: 'tool-end', id: e.agent_id ?? MAIN, call: e.tool_use_id, tool: e.tool_name })
    return next(e)
  })

  // All tools of a step have ended, also one that the user refused: that one has no news of its own.
  on('classic.PostToolBatch', ($, e, next) => {
    send($, { t: 'step', id: e.agent_id ?? MAIN })
    return next(e)
  })

  // What the main agent is told when one of its agents ends.
  on('agent.report', async ($, e, next) => {
    const report = await next(e)
    send($, { t: 'left', id: e.agentId, status: fired.has(e.agentId) ? 'fired' : e.status })
    if (!fired.delete(e.agentId)) return report
    return { ...report, text: FIRED_NOTE + (e.text ? `\n\nWhat it had written so far:\n${e.text}` : '') }
  })
}
