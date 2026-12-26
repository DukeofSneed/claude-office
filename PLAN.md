# Claude Office: plan

Sixth version, 2026-12-26. Built and tested on the engine of the desktop app. The user likes the
look. Not yet tried in a real chat.

## What it is

Type `/office` in a chat and a pixel art office opens in its own window. Everyone working on that chat
is in it: the main agent and one worker for each subagent. They walk in when they start, work at a
desk, react when something happens, and leave when they finish.

## What you see

| In the chat | In the office |
|---|---|
| A subagent starts | A worker walks in through the door and takes a desk. Its tag has a name, a clock and its job |
| Writes, reads, searches, runs commands, thinks | Typing, eyes on a page, a browser, a terminal with a drink in hand, three dots |
| Hands out work | Holds up a sheet of paper |
| Needs permission or an answer | Turns to you and waves, with what it needs in a yellow bubble |
| Error | Smoke, a red screen |
| No news for 3 minutes | "Quiet for 4 min" with a question mark. It may be a long build, so it does not say "stuck" |
| Finishes | Cheers, hands its paper to the main agent, leaves. It stays about 20 seconds, so short jobs are seen |
| Stopped or fired | Sits back, or packs a box, and leaves |
| Has subagents | The main agent is promoted: confetti, a suit, and a walk to the executive office. It goes back to its desk, suit on, when the last one leaves |
| Nothing to do | The main agent naps, hums, spins its chair, stretches, and walks to the coffee bar. It runs back when work comes in |
| You click a worker | It hops, looks at you and has something to say |

The city outside shows dawn, day, dusk or night by the clock. "Went home" lists the last 30 who left.

Nine desks to a floor. More workers open another floor, and the arrow lights up when someone there needs you.

## Personality

Name, color, hat, mug, a thing on the desk, a habit and a temper with its own lines. The main agent's
come from the chat, a subagent's from its type, so the web reader is always the same character. Two of
a kind at once are two characters. All lines are prewritten and cost no tokens.

## Firing

Click a worker, Fire, confirm. Measured with `tests/firing.live.mjs`, about 0.1 seconds each:

- in the middle of a command: the command ends too, also one it started in the background;
- in the middle of writing a long reply: the reply is cut off;
- an agent the main agent waits for: the main agent carries on;
- the boss (the main agent): the whole team stops, background agents too, and its own turn and command end.
  It can be fired while it only waits for its team.

The main agent is told that the task is cancelled, not to wait and not to hire a replacement. That costs
one short turn. File changes already made stay, and a file being written can be left half done.

## Next

1. The user installs it and tries it in a real chat.
2. Ideas, only if asked for: a sound when someone needs you, more break spots.

## Left out

One office for all chats, cloud chats, sound, history and charts, hiring from the office, Mac and Linux.

iPhone: dropped by the user on 2026-12-26.

## Risks

- The mod system of Claude Code is new. An app update can change it: run the firing test after one.
