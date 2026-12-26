// Every picture in the office, drawn here as pixels.
import { box, canvas, left, onLeft, onRight, right, sprite, top } from './iso.js'

export const ROOM = { w: 192, d: 176, wall: 54 }
// The boss's own office, beside the hall. Its near corner is as far down as the picture goes at 3x in a normal window.
export const SUITE = { x: 192, y: 54, w: 54, d: 96, door: 68, chairX: 208, chairY: 104 }
export const SIZE = { w: ROOM.w + ROOM.d + 16, h: ROOM.wall + (SUITE.x + SUITE.w + SUITE.y + SUITE.d) / 2 + 16 }
export const ORIGIN = { x: ROOM.d + 8, y: ROOM.wall + 9 }
export const DESKS = 9 // on each floor
export const HALL = 178 // the open strip beside the desks, in front of the door
export const CAFE = { x: 47, y: 157 } // where one stands at the coffee bar
const PITCH = 52, X0 = 8, Y0 = 10, LOW = 15

export const deskAt = seat => {
  const col = seat % 3, row = Math.floor(seat / 3) % 3
  const x = X0 + col * PITCH, y = Y0 + row * PITCH
  return { row, x, y, chairX: x + 14, chairY: y + 21, aisle: y + 43 }
}

const INK = '#1d1626'
const WALL = '#7583ad', WALL_DARK = '#5f6c97', WALL_TOP = '#a9b5d8', TRIM = '#454f78'
const PANEL = ['#c3cdea', '#8c99c4', '#7683b0', '#dde4f7']
const DESK = ['#f1e6d4', '#cdb799', '#b59d7e', '#fff8ea']
const DRAWER = ['#d8c6aa', '#b9a183', '#9d8567']
const DARK = ['#4a5070', '#2c3049', '#363b58']

const GOLD = ['#f7d583', '#c5923f', '#e2b561']
const WOOD = ['#a8694a', '#6d3f2f', '#84503a', '#c58a66']

const mugOf = ([light, dark]) => ['#5b3a2c', dark, light]

const random = seed => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// A picture from rows of characters, for the small things.
const grid = (rows, colors) => sprite(rows.join('/') + JSON.stringify(colors), rows[0].length, rows.length, g => {
  rows.forEach((row, y) => [...row].forEach((c, x) => {
    if (!colors[c]) return
    g.fillStyle = colors[c]
    g.fillRect(x, y, 1, 1)
  }))
})

// ---------------------------------------------------------------- the room

// sky from top to bottom, clouds, the far, middle and near buildings, their lights and how many are
// on, the sun or moon (its height, size and two colors), stars, and the light that falls on the floor
const HOURS = {
  dawn: { sky: ['#5b6ea8', '#7f86b8', '#a99bc4', '#d3abc2', '#f0bdb5', '#fbd0ae', '#ffe0b4', '#ffe9c4'], cloud: ['#f3c6c4', '#ffe3d2'], city: ['#b3a3c0', '#8183b0', '#4a5588'], lamp: '#ffe2a0', lit: 0.14, orb: [0.6, 38, '#fff6dc', '#ffe9b8'], stars: 0, floor: '#ffd9a81c' },
  day: { sky: ['#5d9fe0', '#6dabe6', '#80b8ec', '#94c5f1', '#a9d2f5', '#bddef8', '#d0e8fa', '#def0fb'], cloud: ['#dcecfa', '#ffffff'], city: ['#a9c3df', '#839fc7', '#5b77a8'], lamp: '#c4dcf4', lit: 0.4, orb: [0.24, 30, '#fffbe6', '#fff0b0'], stars: 0, floor: '#fff6d826' },
  dusk: { sky: ['#33477c', '#45588f', '#6169a0', '#8a78a6', '#bd8aa0', '#e79c8d', '#f8b48a', '#ffcb94'], cloud: ['#d9a3a8', '#f0bfae'], city: ['#a0789c', '#66639a', '#2a3362'], lamp: '#ffd58c', lit: 0.3, orb: [0.6, 38, '#fff0c9', '#ffe0a6'], stars: 1, floor: '#ffb98a1c' },
  night: { sky: ['#0f1630', '#131b3a', '#182145', '#1e2950', '#25325c', '#2c3a66', '#33426f', '#3b4b79'], cloud: ['#26315a', '#303d69'], city: ['#2b3762', '#202a50', '#141b37'], lamp: '#ffd58c', lit: 0.45, orb: [0.26, 18, '#f6f3df', '#dedbc8'], stars: 4, floor: '#9db4ff12' },
}
// shortcut: fixed hours, take the real sunrise and sunset if summer evenings look wrong.
export const hourOf = now => { const h = new Date(now).getHours(); return h >= 5 && h < 8 ? 'dawn' : h >= 8 && h < 17 ? 'day' : h >= 17 && h < 20 ? 'dusk' : 'night' }

function city(w, h, seed, at, { sky, cloud, city, lamp, lit, orb, stars }) {
  const img = canvas(w, h), g = img.getContext('2d'), rand = random(seed)
  const dot = (x, y, ww, hh, color) => { g.fillStyle = color; g.fillRect(x, y, ww, hh) }
  for (let y = 0; y < h; y++) dot(0, y, w, 1, sky[Math.min(sky.length - 1, Math.floor((y / h) * 11))])
  for (let i = 0; i < (w / 9) * stars; i++) dot(Math.floor(rand() * w), Math.floor(rand() * h * (stars > 1 ? 0.55 : 0.25)), 1, 1, '#c9d3f5')
  for (let i = 0; i < w / 22; i++) {
    const x = Math.floor(i * 22 + rand() * 12), y = Math.floor(h * (0.18 + rand() * 0.2)), n = 8 + Math.floor(rand() * 8)
    dot(x, y, n, 1, cloud[0])
    dot(x + 3, y - 1, n - 6, 1, cloud[1])
  }
  const [high, size, light, dim] = orb
  if (at) for (let y = -6; y <= 6; y++) if (y * y <= size) { const r = Math.floor(Math.sqrt(size - y * y)); dot(at - r, Math.floor(h * high) + y, 2 * r + 1, 1, y < -1 ? light : dim) }
  const row = (low, high, color, light) => {
    for (let x = -2; x < w;) {
      const ww = 5 + Math.floor(rand() * 7), hh = Math.floor(h * (low + rand() * (high - low)))
      dot(x, h - hh, ww, hh, color)
      if (rand() < 0.2) dot(x + Math.floor(ww / 2), h - hh - 3, 1, 3, color)
      if (light) for (let wy = h - hh + 2; wy < h - 1; wy += 3) for (let wx = x + 1; wx < x + ww - 1; wx += 2) if (rand() < lit) dot(wx, wy, 1, 1, lamp)
      x += ww + (rand() < 0.3 ? 1 : 0)
    }
  }
  row(0.3, 0.6, city[0])
  row(0.2, 0.48, city[1])
  row(0.1, 0.38, city[2], true)
  return img
}

// A band of windows: the city behind panes, with a frame.
function windows(w, h, seed, at, hour) {
  const img = city(w, h, seed, at, HOURS[hour]), g = img.getContext('2d')
  const line = (x, y, ww, hh, color) => { g.fillStyle = color; g.fillRect(x, y, ww, hh) }
  for (let x = 0; x + 22 <= w; x += 22) {
    for (let i = 0; i < 9; i++) line(x + 14 - i, 4 + i * 2, 2, 2, '#ffffff1f')
    line(x, 0, 2, h, TRIM)
    line(x + 2, 0, 1, h, '#2d3557')
  }
  line(w - 2, 0, 2, h, TRIM)
  line(0, 0, w, 2, TRIM)
  line(0, h - 2, w, 2, '#bcc7e6')
  return img
}

const PICTURE = ['ffffffffffffffff', 'fwwwwwwwwwwwwwwf', 'fwssssssssssssWf', 'fwssssssosssssWf', 'fwsssssoooosssWf', 'fwsssssoooosssWf', 'fwssmsssoosssmWf', 'fwsmmmssssssmmWf', 'fwmmmmmssssmmmWf', 'fwgmmmmmssmmmmWf', 'fwgggmmmmmmmggWf', 'fwggggggmggggGWf', 'fwwwwwwwwwwwwwwf', 'ffffffffffffffff']

export const room = (hour, suite = true) => sprite(`room ${hour} ${suite}`, SIZE.w, SIZE.h, g => {
  const { w, d, wall } = ROOM
  g.translate(ORIGIN.x, ORIGIN.y)
  // floor
  left(g, 0, d, -6, w, 6, '#2e3554')
  right(g, w, 0, -6, d, 6, '#262c48')
  for (let x = 0; x < w; x += 16) for (let y = 0; y < d; y += 16) top(g, x, y, 0, Math.min(16, w - x), Math.min(16, d - y), (x + y) % 32 ? '#565f87' : '#5b658e')
  left(g, 0, d, -1, w, 1, '#6e79a6')
  right(g, w, 0, -1, d, 1, '#6e79a6')
  // walls
  left(g, 0, 0, 0, w, wall, WALL)
  right(g, 0, 0, 0, d, wall, WALL_DARK)
  left(g, 0, 0, 0, w, 3, TRIM)
  right(g, 0, 0, 0, d, 3, '#3b446b')
  top(g, -4, -4, wall, w + 4, 4, WALL_TOP)
  top(g, -4, 0, wall, 4, d, WALL_TOP)
  right(g, w, -4, -6, 4, wall + 6, '#8996c0')
  left(g, -4, d, -6, 4, wall + 6, '#8996c0')
  onLeft(g, windows(156, 34, 7, 96, hour), 5, 0, 14)
  onRight(g, windows(134, 34, 21, 0, hour), 0, 6, 14)
  // the light from outside on the floor
  for (let x = 8; x < 156; x += 22) top(g, x + 3, 2, 0, 15, 30, HOURS[hour].floor)
  // the door, with its light on
  onLeft(g, sprite('door', 20, 40, s => {
    const r = (x, y, ww, h, c) => { s.fillStyle = c; s.fillRect(x, y, ww, h) }
    r(4, 0, 12, 5, '#2f6f5e'); r(6, 2, 8, 1, '#c9ffe9')
    r(0, 7, 20, 33, TRIM); r(2, 9, 16, 31, '#b98a63'); r(4, 11, 12, 13, '#8a6246'); r(5, 12, 10, 11, '#ffd9a0'); r(5, 12, 4, 11, '#ffe7bf'); r(4, 27, 12, 10, '#a67850'); r(15, 26, 2, 2, '#f7e3a1')
  }), 168, 0, 0)
  top(g, 169, 1, 0, 18, 12, '#3c4468')
  top(g, 171, 2, 0, 14, 9, '#c4623f')
  // the end of the other wall
  onRight(g, grid(PICTURE, { f: '#3a3150', w: '#f4efe4', W: '#f4efe4', s: '#f3b68f', o: '#fff0c4', m: '#6f6a9f', g: '#4d8d7f', G: '#4d8d7f' }), 0, 150, 22)
  plant(g, 9, 163, 0, 2)
  if (!suite) return
  const s = SUITE
  left(g, s.x, s.y + s.d, -6, s.w, 6, '#3d2a35')
  right(g, s.x + s.w, s.y, -6, s.d, 6, '#33232d')
  for (let i = 0; i < s.d; i += 8) top(g, s.x, s.y + i, 0, s.w, 8, i % 16 ? '#8b5f4c' : '#946753')
  left(g, s.x, s.y + s.d, -1, s.w, 1, GOLD[0])
  right(g, s.x + s.w, s.y, -1, s.d, 1, GOLD[0])
  top(g, s.x + 5, s.y + 28, 0, 45, 46, GOLD[1])
  top(g, s.x + 7, s.y + 30, 0, 41, 42, '#7d3148')
})

function plant(g, x, y, z, size) {
  const pot = ['#f0ede6', '#cfc9bd', '#b8b1a4']
  const [w, h] = size === 2 ? [10, 9] : [6, 5]
  top(g, x - w / 2 - 2, y - w / 2 - 2, z, w + 5, w + 5, '#00000026')
  box(g, x - w / 2, y - w / 2, z, w, w, h, pot)
  top(g, x - w / 2 + 1, y - w / 2 + 1, z + h, w - 2, w - 2, '#4f3a35')
  const leaf = size === 2
    ? ['......l......', '..l..lLl..l..', '.lLl.lLl.lLl.', '.lLLllLllLLl.', '..lLLlLlLLl..', 'll.lLLLLLl.ll', 'lLlllLLLlllLl', '.lLLLlLlLLLl.', '..lllLLLlll..', '.lLLLlLlLLLl.', '..ll.lLl.ll..', '.....lLl.....']
    : ['...l...', '.l.L.l.', '.LlLlL.', 'l.LLL.l', 'LLlLlLL', '.lLLLl.', '...L...']
  const img = grid(leaf, { l: '#3f9a7c', L: '#74cfa4' })
  g.drawImage(img, x - y - Math.floor(img.width / 2), (x + y) / 2 - z - h - img.height + 2)
}

// The suite's glass walls with the way in, and the cabinet with the trophy.
export const suiteBack = () => sprite('suite back', SIZE.w, SIZE.h, g => {
  g.translate(ORIGIN.x, ORIGIN.y)
  const s = SUITE, high = 28, gap = [s.door - 11, s.door + 11], end = s.y + s.d
  for (const [y, to] of [[s.y, gap[0]], [gap[1], end]]) {
    right(g, s.x, y, 0, to - y, high, '#cfe6ff2b')
    right(g, s.x, y, 0, to - y, 4, WOOD[2])
  }
  for (const y of [s.y, gap[0] - 2, gap[1], 114, end - 2]) right(g, s.x, y, 0, 2, high, GOLD[1])
  right(g, s.x, s.y, high, s.d, 2, GOLD[2])
  left(g, s.x, s.y, 0, s.w, high, '#cfe6ff38')
  left(g, s.x, s.y, 0, s.w, 4, WOOD[1])
  for (const x of [s.x, s.x + 26, s.x + s.w - 2]) left(g, x, s.y, 0, 2, high, GOLD[1])
  left(g, s.x, s.y, high, s.w, 2, GOLD[0])
  box(g, 222, 56, 0, 20, 7, 13, WOOD)
  left(g, 224, 63, 2, 7, 9, WOOD[2]); left(g, 233, 63, 2, 7, 9, WOOD[2])
  left(g, 229, 63, 6, 1, 2, GOLD[0]); left(g, 234, 63, 6, 1, 2, GOLD[0])
  box(g, 229, 58, 13, 5, 4, 2, DARK); box(g, 231, 59, 15, 1, 2, 3, GOLD); box(g, 229, 58, 18, 5, 4, 5, GOLD)
})

export const suiteFront = screen => sprite(`suite front ${screen.key}`, SIZE.w, SIZE.h, g => {
  g.translate(ORIGIN.x, ORIGIN.y)
  box(g, 219, 84, 0, 19, 40, 9, WOOD)
  box(g, 217, 82, 9, 24, 44, 2, ['#b87653', '#7a4735', '#935a41', '#dca17c'])
  right(g, 238, 88, 3, 32, 1, GOLD[1])
  box(g, 227, 86, 11, 5, 3, 2, DARK)
  box(g, 219, 86, 13, 20, 2, 14, GOLD)
  onLeft(g, screen.img, 220, 88, 14)
  box(g, 233, 98, 11, 3, 12, 3, GOLD) // the name plate
  box(g, 224, 114, 11, 7, 8, 2, ['#f7f3ea', '#c9c3b5', '#ddd7ca'])
  plant(g, 236, 140, 0, 2)
})

// The coffee bar by the front edge. The middle stays empty, so that the face of the one behind it shows.
export const cafe = () => sprite('cafe', 90, 70, g => {
  g.translate(CAFE_FROM.x, CAFE_FROM.y)
  box(g, 0, 0, 0, 44, 9, 8, DRAWER)
  box(g, -1, -1, 8, 46, 11, 2, DESK)
  box(g, 2, 1, 10, 9, 6, 11, DARK)
  box(g, 2, 1, 21, 9, 6, 2, ['#e98c86', '#b04c56', '#c9606a'])
  left(g, 4, 7, 17, 2, 2, '#ffd166'); left(g, 7, 7, 17, 2, 2, '#6fd3b8')
  left(g, 4, 7, 11, 5, 4, '#14182a'); left(g, 5, 7, 11, 3, 3, '#f7f3ea')
  box(g, 13, 2, 10, 3, 3, 4, mugOf(['#6fcab6', '#3f9484'])); box(g, 17, 4, 10, 3, 3, 4, mugOf(['#f0cd78', '#c29a3e']))
  box(g, 38, 1, 10, 5, 6, 2, ['#f7f3ea', '#c9c3b5', '#ddd7ca']); box(g, 39, 2, 12, 3, 4, 2, ['#e6b07a', '#b98a56', '#cda06c'])
})
export const CAFE_FROM = { x: 16, y: 34 }
export const BAR = { x: 24, y: 166 }

// ---------------------------------------------------------------- a desk

const DESK_BOX = { w: 116, h: 100, x: 48, y: 42 }
export const blit = (g, img, x, y, from) => g.drawImage(img, x - y - from.x, Math.floor((x + y) / 2) - from.y)

export const cubicle = () => sprite('cubicle', DESK_BOX.w, DESK_BOX.h, g => {
  g.translate(DESK_BOX.x, DESK_BOX.y)
  top(g, 2, 2, 0, 48, 34, '#0e122a2b')
  box(g, 0, 0, 0, 50, 2, LOW, PANEL)
  box(g, 0, 2, 0, 2, 32, LOW, PANEL)
})

const thingOnDesk = {
  plant: g => plant(g, 42, 27, 14, 1),
  cactus: g => { box(g, 40, 25, 14, 5, 5, 3, ['#e08a6a', '#b8603f', '#c97250']); box(g, 41, 26, 17, 3, 3, 7, ['#7fd0a0', '#3f9a74', '#58b588']); box(g, 41, 29, 19, 2, 2, 2, ['#7fd0a0', '#3f9a74', '#58b588']); box(g, 42, 27, 24, 1, 1, 1, ['#ff9fb5', '#ff9fb5', '#ff9fb5']) },
  duck: g => { box(g, 39, 25, 14, 6, 4, 3, ['#ffe27a', '#e0b13c', '#f3c94f']); box(g, 42, 25, 17, 3, 4, 3, ['#ffe27a', '#e0b13c', '#f3c94f']); right(g, 45, 26, 18, 2, 1, '#ef7f3a'); right(g, 45, 28, 19, 1, 1, INK) },
  lamp: g => { box(g, 40, 25, 14, 5, 5, 1, DARK); box(g, 42, 27, 15, 1, 1, 8, DARK); box(g, 38, 25, 22, 7, 5, 3, ['#ffe7a8', '#f0b95c', '#f7cd78']); top(g, 37, 24, 14, 9, 8, '#ffe7a833') },
  books: g => { box(g, 38, 24, 14, 8, 6, 2, ['#e98c86', '#b04c56', '#c9606a']); box(g, 39, 24, 16, 7, 6, 2, ['#9ec7ec', '#4c78b5', '#6592cc']); box(g, 38, 25, 18, 7, 5, 2, ['#ffe0a0', '#c99a48', '#e2b561']) },
  fish: g => { box(g, 39, 24, 14, 7, 6, 7, ['#d8f4fb', '#6db6d6', '#86cbe6']); left(g, 41, 30, 16, 3, 2, '#ff9d5c'); right(g, 46, 25, 17, 2, 1, '#ff9d5c') },
  photo: g => { box(g, 42, 24, 14, 1, 7, 7, ['#6a4b3c', '#57392c', '#6a4b3c']); right(g, 43, 25, 15, 5, 5, '#f7d9b5'); right(g, 43, 26, 16, 3, 3, '#d97757') },
}

// A desk with its screen and, when someone works here, their own things.
export const desk = (screen, person) => sprite(`desk ${screen.key} ${person?.thing} ${person?.mug}`, DESK_BOX.w, DESK_BOX.h, g => {
  g.translate(DESK_BOX.x, DESK_BOX.y)
  box(g, 25, 4, 0, 21, 2, 12, DRAWER)
  box(g, 35, 20, 0, 11, 11, 12, DRAWER)
  left(g, 37, 31, 7, 7, 1, '#7d684f'); left(g, 37, 31, 3, 7, 1, '#7d684f')
  box(g, 24, 3, 12, 23, 29, 2, DESK)
  // the screen
  top(g, 27, 6, 14, 17, 7, '#00000022')
  box(g, 33, 7, 14, 5, 3, 3, DARK)
  box(g, 25, 7, 17, 20, 2, 14, ['#5a6185', '#1f2338', '#363b58'])
  onLeft(g, screen.img, 26, 9, 18)
  if (screen.glow) top(g, 27, 10, 14, 16, 5, screen.glow)
  // keyboard, mouse
  box(g, 26, 14, 14, 5, 13, 1, ['#e9edf8', '#a9b1cc', '#98a1c0'])
  for (let y = 15; y < 26; y += 2) top(g, 27, y, 15, 3, 1, '#b5bdd6')
  if (!person) return
  box(g, 34, 17, 14, 4, 4, 5, mugOf(person.mug))
  thingOnDesk[person.thing](g)
})
export const DESK_FROM = DESK_BOX

export const chair = dir => sprite(`chair ${dir}`, 40, 44, g => {
  g.translate(20, 28)
  top(g, -7, -7, 0, 14, 14, '#0e122a33')
  box(g, -7, -1, 0, 14, 2, 1, DARK)
  box(g, -1, -7, 0, 2, 14, 1, DARK)
  box(g, -1, -1, 1, 2, 2, 5, DARK)
  box(g, -6, -6, 6, 12, 12, 2, ['#6a72a0', '#3f4569', '#4c537c'])
  chairBack(g, dir)
})
const chairBack = (g, dir) => {
  const colors = ['#7a83b3', '#444b73', '#535b88']
  if (dir === 'x') box(g, -8, -6, 8, 2, 12, 8, colors)
  if (dir === 'y') box(g, -6, -8, 8, 12, 2, 8, colors)
  if (dir === '-x') box(g, 6, -6, 8, 2, 12, 8, colors)
  if (dir === '-y') box(g, -6, 6, 8, 12, 2, 8, colors)
}
// Seen from behind, the back of the chair hides the one who sits in it.
export const chairFront = dir => sprite(`chairfront ${dir}`, 40, 44, g => { g.translate(20, 28); chairBack(g, dir) })
export const CHAIR_FROM = { x: 20, y: 28 }

// ---------------------------------------------------------------- what is on a screen

const SCREEN = { w: 18, h: 12 }
const PAGES = {
  off: ['#262b42'], code: ['#1c2440', '#6fd3b8', '#f2a583', '#8fb1f5', '#e6c36a'], doc: ['#f2eee4', '#7c86ad', '#7c86ad', '#c4623f'],
  web: ['#e9f2fb', '#5b8def', '#9fb6d9', '#f2a583'], term: ['#10201d', '#63e6a4', '#3aa97a', '#c8ffe2'], graph: ['#1c2440', '#6fd3b8', '#e6c36a'],
  error: ['#5a1f33', '#ff8a8a'], pause: ['#2b3150', '#aab4d8'], ask: ['#3d3320', '#ffd166'], hire: ['#1c2440', '#d97757', '#8fb1f5'],
}
const GLOW = { code: '#6fd3b814', term: '#63e6a41c', error: '#ff6b6b2b', ask: '#ffd1662b', web: '#ffffff18', doc: '#ffffff18' }

export function screen(kind, frame = 0) {
  const steps = { code: 12, doc: 10, web: 8, term: 12, graph: 12, error: 2, ask: 2, hire: 4 }[kind] ?? 1
  const f = frame % steps, key = `${kind}${f}`, { w, h } = SCREEN, [back, a, b, c, d] = PAGES[kind]
  const img = sprite(`screen ${key}`, w, h, g => {
    const r = (x, y, ww, hh, color) => { g.fillStyle = color; g.fillRect(x, y, ww, hh) }
    r(0, 0, w, h, back)
    const rand = random(kind.length * 97), lines = Array.from({ length: 12 }, () => [Math.floor(rand() * 4), 3 + Math.floor(rand() * 9), Math.floor(rand() * 4)])
    if (kind === 'code' || kind === 'term') for (let y = 0; y < 5; y++) {
      const [indent, long, color] = lines[(y + f) % 12], x = kind === 'term' ? 1 : 1 + indent
      r(x, 1 + y * 2, y === 4 ? Math.min(long, 4) : long, 1, [a, b, c, d ?? a][color])
      if (kind === 'code') r(x + long + 1, 1 + y * 2, 2, 1, c)
      if (y === 4) r(x + 5, 1 + y * 2, 1, 1, '#ffffff')
    }
    if (kind === 'doc') for (let y = 0; y < 5; y++) r(2, 1 + y * 2, 14 - lines[y][0], 1, y * 2 === f - (f % 2) ? c : a)
    if (kind === 'web') { r(0, 0, w, 2, b); r(1, 0, 1, 1, c); r(4, 0, 11, 1, '#ffffff'); r(2, 4, 6, 5, a); r(3, 5, 2, 2, '#ffffff'); for (let y = 0; y < 3; y++) r(10, 4 + y * 2, 6 - lines[y][0], 1, b); r(5 + f, 8 - (f % 3), 1, 2, INK) }
    if (kind === 'graph') { r(1, 10, 16, 1, '#3a4570'); for (let x = 0; x < 15; x++) { const y = 6 - Math.round(3 * Math.sin((x + f) * 0.52) + Math.sin((x + f) * 1.05)); r(1 + x, y, 1, 1, a); r(1 + x, y + 1, 1, 10 - y - 1, '#6fd3b826') } }
    if (kind === 'hire') { r(7, 1, 4, 3, a); r(8, 2, 1, 1, INK); r(10, 2, 1, 1, INK); r(9, 4, 1, 2, b); r(3, 6, 13, 1, b); for (let i = 0; i < 3; i++) if (i < f) r(2 + i * 5, 8, 4, 3, a) }
    if (kind === 'error') { r(8, 2, 2, 5, f ? a : '#ffd0d0'); r(8, 8, 2, 2, f ? a : '#ffd0d0') }
    if (kind === 'ask') { r(6, 2, 5, 1, a); r(10, 3, 1, 3, a); r(8, 5, 2, 2, a); if (!f) r(8, 9, 2, 2, a) }
    if (kind === 'pause') { r(6, 3, 2, 6, a); r(10, 3, 2, 6, a) }
    if (kind !== 'off') r(0, 0, w, 1, '#ffffff14')
  })
  return { key, img, glow: GLOW[kind] }
}

// ---------------------------------------------------------------- a mini Claude

// top, the side in shadow, the face
const SKIN = {
  clay: ['#f0a285', '#b9593a', '#d97757'], peach: ['#f9bd9b', '#cb7750', '#e8956c'], rust: ['#dc8567', '#96452b', '#bd6040'],
  sand: ['#f7cda4', '#c18a58', '#e0a878'], rose: ['#f4a99c', '#b7574f', '#dc7d70'],
}
// top, the side in shadow, the front
const SUIT = { navy: ['#4a68b0', '#243766', '#334c8a'], wine: ['#a84a62', '#5e2136', '#823149'], forest: ['#46936f', '#1e5140', '#2f7057'], plum: ['#8a63b3', '#472e68', '#654589'], teal: ['#3f97a6', '#1b525e', '#2b7280'] }
const CARD = ['#e6c08e', '#b98a56', '#cda06c']
const FROM = { x: 30, y: 46 }
export const PERSON_FROM = FROM

// pose: dir (x, y, -x, -y: which way it faces), eyes, look (-1 to 1), arms, step (0 to 3 when it
// walks), sit, hold, up (how far off the ground).
export function worker(p, { dir = 'x', eyes = 'open', look = 0, arms = 'down', beat = 0, step = -1, sit = false, hold = '', up = 0, suit = false }) {
  const key = ['p', p.shade, p.hat, p.tie, dir, eyes, look, arms, beat, step, sit, hold, up, suit && p.suit, hold === 'mug' && p.mug]
  return sprite(key.join(), 60, 64, g => {
    g.translate(FROM.x, FROM.y - up)
    const [t, dark, face] = SKIN[p.shade]
    const skin = dir === 'y' ? [t, face, dark] : [t, dark, face]
    const [st, sd, sf] = SUIT[p.suit], cloth = suit ? (dir === 'y' ? [st, sf, sd] : [st, sd, sf]) : skin
    const parts = []
    // s runs across the body, f from back to front
    const put = (s, f, z, ws, wf, h, colors) => {
      const [x, y, w, d] = dir === 'x' ? [f, s, wf, ws] : dir === '-x' ? [-f - wf, s, wf, ws] : dir === 'y' ? [s, f, ws, wf] : [s, -f - wf, ws, wf]
      parts.push([x + y + (w + d) / 2 + z + h / 2, () => box(g, x, y, z, w, d, h, colors)])
    }
    const seen = dir === 'x' || dir === 'y'
    const mark = (s, z, ws, h, color, f = 4) => { if (dir === 'x') right(g, f, s, z, ws, h, color); else if (dir === 'y') left(g, s, f, z, ws, h, color) }
    const flush = () => { for (const [, draw] of parts.sort((a, b) => a[0] - b[0])) draw(); parts.length = 0 }

    const z = sit ? 8 : 4
    let flushLater
    if (sit) for (const s of [-7, -3, 1, 5]) put(s, 3, z - 3, 2, 4, 3, cloth)
    else [-7, -4, 2, 5].forEach((s, i) => {
      const lift = step >= 0 && (i + step) % 2 === 0 ? 1 : 0
      put(s, step >= 0 ? (lift ? 0 : -3) : -2, lift, 2, 4, 4 - lift, cloth)
    })
    put(-8, -4, z, 16, 8, 11, skin)
    if (suit) { put(-9, -5, z, 18, 10, 4, cloth); if (seen) flushLater = () => { mark(-3, z, 6, 4, '#fffaf0', 5); mark(-1, z, 2, 4, '#e2b561', 5) } }
    const stub = s => put(s < 0 ? -11 : 8, -2, z + (suit ? 2 : 4), 3, 4, 3, cloth)
    const raised = (s, h) => {
      const at = s < 0 ? -11 : 8
      if (!suit) return put(at, -1, z + 5, 3, 3, 10 + h, skin)
      // A sleeve, a white cuff and a hand.
      put(at, -1, z + 5, 3, 3, 5 + h, cloth); put(at, -1, z + 10 + h, 3, 3, 1, ['#fffaf0', '#cfc8b8', '#e4ddcd']); put(at - 1, -2, z + 11 + h, 5, 4, 4, skin)
    }
    const front = []
    const reach = (side, zz, long = 3) => put(side < 0 ? -11 : 8, -1, zz, 3, 5 + long, 3, cloth)
    if (arms === 'down') { stub(-1); stub(1) }
    if (arms === 'type') { reach(-1, z + 2 + beat); reach(1, z + 3 - beat) }
    if (arms === 'mouse') { stub(-1); reach(1, z + 2, 4 + beat) }
    if (arms === 'up') { raised(-1, beat); raised(1, beat) }
    if (arms === 'wave') { stub(-1); raised(1, beat * 4) }
    if (arms === 'chin') { stub(-1); front.push(() => put(3, 4, z, 3, 2, 3, skin)) }
    if (arms === 'hold') { reach(-1, z + 2, 3); reach(1, z + 2, 3) }
    if (arms === 'sip') { stub(-1); reach(1, z + 1 + beat, 3) }
    hats[p.hat]?.(put, z + 11, z)
    const carry = () => {
      if (hold === 'box') { put(-8, 5, z + 1, 16, 8, 6, CARD); flush(); put(-4, 7, z + 7, 3, 3, 4, ['#74cfa4', '#3f9a7c', '#58b588']); put(1, 7, z + 7, 4, 2, 3, ['#9ec7ec', '#4c78b5', '#6592cc']) }
      if (hold === 'paper') { put(-6, 7, z - 1, 12, 1, 6, ['#ffffff', '#f7f3ea', '#f7f3ea']); flush(); if (seen) for (const l of [0, 2]) mark(-4, z + 1 + l, 8, 1, '#9aa3c4', 8) }
      if (hold === 'mug') { put(8, 5, z + 2 + beat, 4, 4, 5, mugOf(p.mug)); put(6, 6, z + 3 + beat, 2, 2, 3, mugOf(p.mug)) }
      flush()
    }
    if (!seen && hold) { const body = parts.splice(0); carry(); parts.push(...body) }
    flush()

    flushLater?.()
    // the face
    const y = z + 5
    if (seen) {
      for (const s of [-5, 3]) {
        const at = s + look
        if (eyes === 'open') mark(at, y, 2, 4, INK)
        if (eyes === 'blink') mark(at, y + 1, 2, 1, INK)
        if (eyes === 'wide') { mark(at - 1, y - 1, 4, 6, '#fff6ea'); mark(at, y, 2, 4, INK) }
        if (eyes === 'sleepy') mark(at, y, 2, 2, INK)
        if (eyes === 'happy') { mark(at - 1, y + 1, 1, 1, INK); mark(at, y + 2, 2, 1, INK); mark(at + 2, y + 1, 1, 1, INK) }
        if (eyes === 'cross') { mark(at - 1, y, 1, 1, INK); mark(at - 1, y + 2, 1, 1, INK); mark(at, y + 1, 1, 1, INK); mark(at + 1, y, 1, 1, INK); mark(at + 1, y + 2, 1, 1, INK) }
        if (p.hat === 'glasses') { mark(s - 1, y + 4, 5, 1, '#2b2f4a'); mark(s - 1, y - 1, 5, 1, '#2b2f4a'); mark(s - 1, y, 1, 4, '#2b2f4a'); mark(s + 3, y, 1, 4, '#2b2f4a'); mark(s, y + 3, 1, 1, '#ffffff88') }
      }
      if (p.hat === 'glasses') mark(-2, y + 2, 4, 1, '#2b2f4a')
      if (p.tie && !suit) { mark(-1, z + 2, 2, 2, '#3f6fd1'); mark(-1, z, 2, 2, '#2f57ad') }
    }
    for (const draw of front) draw()
    flush()
    if (seen) carry()
  }, INK)
}

const hats = {
  cap: (put, z) => { put(-7, -4, z, 14, 8, 3, ['#6f9bea', '#3a5fae', '#4f7bd0']); put(-7, 4, z, 14, 4, 1, ['#5b86d8', '#3a5fae', '#3f68ba']) },
  beanie: (put, z) => { put(-8, -4, z, 16, 8, 2, ['#f4efe4', '#cfc8b8', '#e4ddcd']); put(-7, -3, z + 2, 14, 6, 3, ['#4fb39a', '#2c7d69', '#3c9a83']); put(-1, -1, z + 5, 3, 3, 2, ['#ffffff', '#d8d2c4', '#eee8da']) },
  headphones: (put, z, low) => { put(-9, -1, z, 18, 2, 1, ['#6a73a5', '#2a2f4c', '#3a4068']); put(-11, -3, low + 6, 3, 6, 5, ['#7fe0cf', '#3b9f8f', '#56c1af']); put(8, -3, low + 6, 3, 6, 5, ['#7fe0cf', '#3b9f8f', '#56c1af']) },
  sprout: (put, z) => { put(0, 0, z, 1, 1, 4, ['#58b588', '#3f9a7c', '#58b588']); put(1, 0, z + 3, 4, 2, 1, ['#8fe0b4', '#3f9a7c', '#58b588']); put(-4, 0, z + 4, 4, 2, 1, ['#8fe0b4', '#3f9a7c', '#58b588']) },
  bow: (put, z) => { put(2, 1, z, 3, 2, 4, ['#ff9fb5', '#c94f72', '#e76d8f']); put(5, 1, z + 1, 2, 2, 2, ['#c94f72', '#a03857', '#c94f72']); put(7, 1, z, 3, 2, 4, ['#ff9fb5', '#c94f72', '#e76d8f']) },
  party: (put, z) => { put(-4, -4, z, 8, 8, 2, ['#ffe08a', '#d39a2f', '#f0b94a']); put(-3, -3, z + 2, 6, 6, 2, ['#f58fb0', '#b54a72', '#dc6a92']); put(-2, -2, z + 4, 4, 4, 2, ['#ffe08a', '#d39a2f', '#f0b94a']); put(-1, -1, z + 6, 2, 2, 3, ['#f58fb0', '#b54a72', '#dc6a92']) },
  tophat: (put, z) => { put(-7, -5, z, 14, 10, 1, ['#5d6285', '#23263b', '#33374f']); put(-5, -3, z + 1, 10, 6, 2, ['#d1637c', '#8f3450', '#b84a68']); put(-5, -3, z + 3, 10, 6, 6, ['#4b4f6d', '#23263b', '#33374f']) },
}

// ---------------------------------------------------------------- signs over a head

export const SIGNS = {
  alert: grid(['.yyy.', '.yyy.', '.yyy.', '.yyy.', '..y..', '.....', '.yyy.', '.yyy.'], { y: '#ffd166' }),
  quiet: grid(['.www.', 'w...w', '....w', '...w.', '..w..', '.....', '..w..'], { w: '#c9d3f5' }),
  dots: [1, 2, 3].map(n => grid(['.www....www....www.'.replace(/w/g, (_, i) => (i < n * 7 - 2 ? 'w' : '.')), 'wwwww..wwwww..wwwww'.replace(/w/g, (_, i) => (i < n * 7 - 1 ? 'w' : '.')), '.www....www....www.'.replace(/w/g, (_, i) => (i < n * 7 - 2 ? 'w' : '.'))].map(r => r.slice(0, 19)), { w: '#dfe6fb' })),
  zzz: [grid(['www', '..w', '.w.', 'www'].map(r => r + '......'), { w: '#c9d3f5' }), grid(['....wwww', '......w.', '.....w..', '....wwww', '........', 'www.....', '..w.....', '.w......', 'www.....'], { w: '#c9d3f5' })],
  note: grid(['..nnn', '..n.n', '..n.n', 'nnn.n', 'nnnnn', '...nn'], { n: '#9fe3d2' }),
  puff: [grid(['.ss.', 'ssss', '.ss.'], { s: '#8d93ad' }), grid(['..ss..', '.ssss.', 'ssssss', '.sss..'], { s: '#7a809bcc' })],
}
export const signed = (img) => sprite(`ink ${[...Object.values(SIGNS).flat()].indexOf(img)}`, img.width + 2, img.height + 2, g => g.drawImage(img, 1, 1), INK)
