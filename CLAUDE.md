# Claude Office

A pixel art office window for one Claude Code chat: a mini Claude for the main agent and for each
subagent. README.md says how to run and test it, PLAN.md what it should become.

- `hooks/register.js`: the mod. Reports the chat's agents, fires them. No Node or DOM in there, only `$`.
- `server.mjs` + `roster.mjs`: the mod starts the server and talks to it over its pipes. The roster turns events into who is doing what.
- `web/`: `iso.js` draws boxes, `art.js` all pictures, `people.js` who is who, `life.js` what a worker does at a given time, `office.js` the page.

## Rules

- The office is the product, not a status list. The view is from above at an angle, with city windows, desks and name tags.
- Plain JavaScript, Node's standard library, no dependencies, no build step. PC only for now.
- A chat that never ran `/office` must behave as if the plugin were not there: record nothing, and hook `tool.run` only for the two command tools (a hook on every tool turns off background web fetches).
- A failure here must never break or slow a chat.
- Firing stops the agent at once, its running command included. Run `tests/firing.live.mjs` after any change to `hooks/`. Goal: under 5 seconds, it takes about 0.1.
- The main agent is the boss while any subagent is there (`trips` in `roster.mjs`). Firing the boss fires every subagent.
- Never end the chat's own process, and never delete a chat, worktree or file.
- The server listens on 127.0.0.1 only, checks Host and Origin, and wants the key from the link on every request.
- Jobs, notes and questions come from prompts and agents: show them with `textContent`, never as HTML.
- What workers say is written in `people.js`. Never ask a model for it.
- Test on a throwaway chat or the scripted model, never on a chat the user is using.
- The workers are our own drawings of Anthropic's character. This repo is public: keep the credit in README.md, and put no real chat, path or name in files or screenshots.
