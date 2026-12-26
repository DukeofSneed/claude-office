// Pixel art seen from above at an angle. x runs down to the right, y down to the left, z up.
// Everything is drawn in whole pixels, column by column, so the slanted edges stay crisp.

export const canvas = (w, h) => new OffscreenCanvas(w, h)
export const spot = (x, y, z = 0) => [Math.round(x - y), Math.floor((x + y) / 2 - z)]

// A side that faces right: the plane at x, from y to y + d.
export function right(g, x, y, z, d, h, color) {
  g.fillStyle = color
  for (let i = 0; i < d; i++) g.fillRect(x - y - i - 1, Math.floor((x + y + i) / 2) - z - h, 1, h)
}

// A side that faces left: the plane at y, from x to x + w.
export function left(g, x, y, z, w, h, color) {
  g.fillStyle = color
  for (let i = 0; i < w; i++) g.fillRect(x + i - y, Math.floor((x + i + y) / 2) - z - h, 1, h)
}

export function top(g, x, y, z, w, d, color) {
  g.fillStyle = color
  for (let c = x - y - d; c < x + w - y; c++) {
    const from = Math.floor((c < x - y ? 2 * x - 1 - c : c + 2 * y) / 2)
    const to = Math.floor((c < x + w - y - d ? c + 2 * (y + d) : 2 * (x + w) - 1 - c) / 2)
    g.fillRect(c, from - z, 1, to - from)
  }
}

// colors: top, left side, right side, and optionally a light rim along the front edges.
export function box(g, x, y, z, w, d, h, [t, l, r, rim]) {
  top(g, x, y, z + h, w, d, t)
  left(g, x, y + d, z, w, h, l)
  right(g, x + w, y, z, d, h, r)
  if (rim) {
    left(g, x, y + d, z + h - 1, w, 1, rim)
    right(g, x + w, y, z + h - 1, d, 1, rim)
  }
}

// A flat picture put on a side that faces left, or right. z is its lower edge.
export function onLeft(g, img, x, y, z) {
  for (let i = 0; i < img.width; i++) g.drawImage(img, i, 0, 1, img.height, x + i - y, Math.floor((x + i + y) / 2) - z - img.height, 1, img.height)
}
export function onRight(g, img, x, y, z) {
  const d = img.width
  for (let i = 0; i < d; i++) g.drawImage(img, i, 0, 1, img.height, x - y - d + i, Math.floor((x + y + d - 1 - i) / 2) - z - img.height, 1, img.height)
}

// Draws once and keeps the result. With ink, it gets an outline of one pixel.
const kept = new Map()
export function sprite(key, w, h, draw, ink) {
  let img = kept.get(key)
  if (img) return img
  const flat = canvas(w, h), g = flat.getContext('2d')
  draw(g)
  img = flat
  if (ink) {
    const shape = canvas(w, h), s = shape.getContext('2d')
    s.drawImage(flat, 0, 0)
    s.globalCompositeOperation = 'source-in'
    s.fillStyle = ink
    s.fillRect(0, 0, w, h)
    img = canvas(w, h)
    const o = img.getContext('2d')
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) o.drawImage(shape, x, y)
    o.drawImage(flat, 0, 0)
  }
  // shortcut: never emptied, there are a few hundred small pictures at most; cap it if looks become free-form.
  kept.set(key, img)
  return img
}
