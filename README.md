# Claude Office

![The office: mini Claudes at their desks and their boss in the executive office, with a city at dusk outside](docs/office.png)

A small pixel art office in its own window. Hook it to a Claude Code chat and every agent working on
that chat is a mini Claude at a desk: the main agent and each subagent. You see what each one is
working on, for how long, and whether it needs you, hit an error or went quiet. You can fire one, and
it stops at once.

Windows only for now. Needs Node, Microsoft Edge and Claude Code 2.1.358 or newer (2.1.322 is too old).

## Install once

    claude plugin marketplace add "<path to this folder>"
    claude plugin install office@claude-office

## Use

- `/office` in any chat opens its office. Type it again to bring back a window you closed.
- `/office close` unhooks the chat.
- The workers' names are the list at the top of `web/people.js`. Change them, then press F5 in the office.
- The window is named after the folder the chat works in: `claude-office` gives "Claude Office Project's Office".
- Click a worker, or its name tag, for details and the Fire button. Point at a tag to read the whole job.
- "Went home" lists the last 30 who left: their job, how it ended and how long it took. It is gone
  when the chat ends.
- When the main agent has subagents it is the boss: it gets promoted, puts on a suit and moves into the
  executive office. Firing the boss fires the whole team. When the last one leaves, it goes back to its desk.
- The city outside follows the clock of this computer. The main agent fetches a coffee when it has
  nothing to do, and runs back when you send something.

After an update, start a new chat: a chat that is already open keeps the version it started with.

If you move this folder, add the marketplace again with the new path.

A chat where you never type `/office` sends and records nothing. Nothing is written to disk and
nothing leaves this computer.

## Work on it

    node --test tests/*.test.mjs
    node tests/firing.live.mjs <path to claude.exe>
    node tests/demo.mjs

The second fires real subagents of the real engine with a scripted model: no login, no tokens.
The third opens an office with made-up workers in every state.

## Credit

An unofficial fan project, not made or endorsed by Anthropic. Claude and its character belong to Anthropic.
