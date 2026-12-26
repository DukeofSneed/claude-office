// THE NAMES. Change, add or remove any: one on each line, in quotes, with a comma after it.
// Then press F5 in the office window. Changing how many there are gives most workers another name.
const NAMES = [
  'Sean',
  'Jugo',
  'Gerard',
  'Bambi',
  'Mini',
  'Josh',
  'Jersh',
  'Sneeds',
  'Chuck',
  'Bob',
  'Moss',
  'Gus',
  'Noodle',
  'Ooperator',
  'Basil',
  'Dot',
  'Chester',
  'Maple',
  'Cob',
  'Mateo',
  'Birch',
  'Percy',
  'Claude-man',
  'Toshi',
  'Yorick',
  'Rufus',
  'Jack',
  'Stanley',
  'Kiwi',
  'Christian',
]

// Who each worker is. The same kind of agent is always the same character, and the main agent
// is the same one every time this chat is opened. All lines are written here: no model is asked.

const SHADES = ['clay', 'peach', 'rust', 'sand', 'rose']
const HATS = ['cap', 'glasses', 'headphones', 'sprout', 'beanie', 'bow', 'party', 'tophat', 'none']
const THINGS = ['plant', 'duck', 'cactus', 'lamp', 'books', 'fish', 'photo']
const SUITS = ['navy', 'wine', 'forest', 'plum', 'teal']
const HABITS = ['sip', 'spin', 'nap', 'hum', 'stretch', 'look']
const MUGS = [['#6fcab6', '#3f9484'], ['#f0cd78', '#c29a3e'], ['#e07a92', '#a8465f'], ['#8fa3ee', '#5a6dbb'], ['#f7f3ea', '#c9c3b5']]

const TEMPERS = [
  { name: 'cheerful', promoted: 'Me? The boss? Yes!', hired: 'Morning, everyone!', done: 'Done! That was fun.', fired: 'I had a great time anyway!', stopped: 'Oh! Okay, stopping.', error: 'Oops. That broke.', poke: 'Hi there!', idle: ['I love this chair.', 'What are we making next?'] },
  { name: 'grumpy', promoted: 'More work, then.', hired: 'Fine. I am here.', done: 'There. Finished.', fired: 'I quit first.', stopped: 'I was nearly done.', error: 'I knew it.', poke: 'Do not poke me.', idle: ['It is too bright in here.', 'Who took my stapler?'] },
  { name: 'sleepy', promoted: 'Does it have a couch?', hired: 'Is it morning yet?', done: 'All done. Nap time.', fired: 'So I can go to bed?', stopped: 'Mm? Stopping.', error: 'Maybe it was a dream.', poke: 'Huh? I was awake!', idle: ['Five more minutes.', 'Zzz. I am awake!'] },
  { name: 'fancy', promoted: 'At last, a proper office.', hired: 'Good day, colleagues.', done: 'Exquisite, if I may say so.', fired: 'How very dramatic.', stopped: 'As you wish.', error: 'How embarrassing.', poke: 'One does not poke.', idle: ['One does enjoy the view.', 'More tea, I think.'] },
  { name: 'nervous', promoted: 'The boss? Me? Oh no.', hired: 'Is this my desk? Is it?', done: 'I did it! Did I do it?', fired: 'I knew the plant hated me.', stopped: 'Was it me? It was me.', error: 'Please do not be mad.', poke: 'Eek! What did I do?', idle: ['Should I be doing something?', 'I checked the door twice.'] },
  { name: 'show-off', promoted: 'About time.', hired: 'The expert has arrived.', done: 'Too easy.', fired: 'You will miss me.', stopped: 'Saving my best for later.', error: 'That was the computer.', poke: 'Autographs later.', idle: ['I type with no hands.', 'Ask me anything.'] },
  { name: 'curious', promoted: 'Ooh, my own office!', hired: 'Ooh, what does this do?', done: 'Found it all!', fired: 'What is outside, though?', stopped: 'But I just got to the good part.', error: 'Huh. Interesting.', poke: 'Ooh, a giant hand!', idle: ['Who lives in that tower?', 'I wonder what is on floor 2.'] },
]

const hash = text => {
  let h = 2166136261
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619)
  return h >>> 0
}
const pick = (list, seed, salt) => list[hash(`${salt}${seed}`) % list.length]

export function person(seed) {
  return {
    seed,
    name: pick(NAMES, seed, 'name'), shade: pick(SHADES, seed, 'shade'), hat: pick(HATS, seed, 'hat'), suit: pick(SUITS, seed, 'suit'), thing: pick(THINGS, seed, 'thing'),
    habit: pick(HABITS, seed, 'habit'), mug: pick(MUGS, seed, 'mug'), temper: pick(TEMPERS, seed, 'temper'),
    beat: hash(seed) % 1000, // so that no two of them blink together
  }
}

// Gives each worker a person, once. A second one of a kind gets the next free character.
// seeds: who got which one before the page was loaded again.
const known = new Map()
export function meet(workers, chat, seeds = {}) {
  for (const id of known.keys()) if (!workers.some(w => w.id === id)) known.delete(id)
  for (const w of workers) {
    if (known.has(w.id)) continue
    const taken = new Set([...known.values()].map(p => p.name))
    let p = seeds[w.id] && person(seeds[w.id]), n = 0
    while (!p || (taken.has(p.name) && n < 200)) p = person((w.id === 'main' ? `main ${chat}` : w.type) + (n++ || ''))
    seeds[w.id] = p.seed
    known.set(w.id, { ...p, tie: w.id === 'main' })
  }
  return known
}
