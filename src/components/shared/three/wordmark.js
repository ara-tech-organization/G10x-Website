/**
 * The G10X wordmark, in the two forms the hero needs it.
 *
 * `sampleWordmark` returns a cloud of points for the particle stage.
 * `traceWordmark` returns the outline of every letter as SVG path data.
 *
 * Both are derived from the same offscreen raster of the same string in the
 * same face at the same size, and both are returned in the same units — so the
 * illuminated contour sits exactly on the letters the particles spell, and
 * changing the string, the weight or the metrics moves the two together. Two
 * independently authored descriptions of one mark would be out of register
 * within a week.
 *
 * Nothing here is hand-plotted: the shapes come out of the typeface the page is
 * actually rendering with, including its fallback if the webfont has not
 * arrived — which is the one case where a checked-in vector would be wrong.
 */

/** The raster both representations are read out of, and the units they land in. */
const W = 1024
const H = 320
const SIZE = 200
/** World span of the raster. The pair preserves its 1024:320 aspect. */
const SPAN_X = 15.4
const SPAN_Y = 4.81
const FONT = `900 ${SIZE}px "Open Sauce Sans", system-ui, sans-serif`

/** Opaque, for our purposes, is anything past half alpha. */
const INK = 128

function context() {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.fillStyle = '#fff'
  ctx.textBaseline = 'middle'
  ctx.font = FONT
  return ctx
}

function mask(ctx) {
  const data = ctx.getImageData(0, 0, W, H).data
  const m = new Uint8Array(W * H)
  for (let i = 0; i < W * H; i++) m[i] = data[i * 4 + 3] > INK ? 1 : 0
  return m
}

/** Pixel bounds of the ink, so both forms can be centred on the glyphs.
 *
 *  The raster is centred but the ink is not: `textBaseline: 'middle'` aligns to
 *  the middle of the em box, and a string of caps and digits with no descenders
 *  paints entirely above that line. Uncorrected, the mark rides high of
 *  wherever it is aimed and no amount of positioning outside this file can fix
 *  it, because the offset travels with the geometry. */
function inkBounds(m) {
  let minX = W
  let maxX = -1
  let minY = H
  let maxY = -1
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!m[y * W + x]) continue
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
    }
  }
  return { minX, maxX, minY, maxY }
}

/* -------------------------------------------------------------------------- */

/**
 * Points for the particle stage, in world space — x right, y up.
 *
 * Sampling scans every other pixel, which is dense enough to read cleanly at a
 * few thousand particles, and jitters within the cell so the cloud does not
 * betray the grid it came from.
 */
export function sampleWordmark(count, text) {
  const ctx = context()
  ctx.textAlign = 'center'
  ctx.fillText(text, W / 2, H / 2)

  const m = mask(ctx)
  const hits = []
  for (let y = 0; y < H; y += 2) {
    for (let x = 0; x < W; x += 2) {
      if (m[y * W + x]) hits.push(x, y)
    }
  }

  const out = new Float32Array(count * 3)
  const n = hits.length / 2
  // Nothing sensible to draw if the glyphs rasterise empty.
  if (!n) return { points: out, halfSpan: 1 }

  const b = inkBounds(m)
  console.log('DBG sample bounds', JSON.stringify(b), document.fonts.check('900 200px "Open Sauce Sans"'))
  const midX = (b.minX + b.maxX) / 2
  const midY = (b.minY + b.maxY) / 2

  for (let i = 0; i < count; i++) {
    const k = Math.floor(Math.random() * n) * 2
    const x = hits[k] + Math.random() * 2
    const y = hits[k + 1] + Math.random() * 2
    out[i * 3] = ((x - midX) / W) * SPAN_X
    out[i * 3 + 1] = -((y - midY) / H) * SPAN_Y
    out[i * 3 + 2] = (Math.random() - 0.5) * 0.35
  }

  // How far the widest glyph reaches from the mark's own origin. Measured
  // rather than assumed from the raster width, since the glyphs never fill
  // their raster edge to edge — this is what lets the stage solve its scale
  // against the viewport instead of guessing at it.
  const halfSpan =
    (Math.max(Math.abs(b.minX - midX), Math.abs(b.maxX - midX)) / W) * SPAN_X

  return { points: out, halfSpan: halfSpan || 1 }
}

/* ---- Contours ------------------------------------------------------------ */

/**
 * Marching squares over the ink mask.
 *
 * Each cell of the grid is classified by its four corners and contributes zero,
 * one or two segments between the midpoints of its edges; the segments are then
 * linked end to end into closed loops. Endpoints land on exact half-integers,
 * so they are keyed as doubled integers and match without any tolerance —
 * floating-point keys would drop a join here and there and leave the contour
 * open, which shows immediately as a gap in a stroked outline.
 *
 * Both saddle cases are resolved the same way every time. Consistency is all
 * that matters: the loops are stroked, never filled, so their winding is moot.
 */
function contours(m, x0, x1, y0, y1) {
  const at = (x, y) =>
    x < 0 || y < 0 || x >= W || y >= H ? 0 : m[y * W + x]

  /** Doubled coordinates, so every edge midpoint is an integer pair. */
  const T = (x, y) => (2 * x + 1) * 100000 + 2 * y
  const R = (x, y) => (2 * x + 2) * 100000 + (2 * y + 1)
  const B = (x, y) => (2 * x + 1) * 100000 + (2 * y + 2)
  const L = (x, y) => 2 * x * 100000 + (2 * y + 1)

  const links = new Map()
  const join = (a, b) => {
    if (!links.has(a)) links.set(a, [])
    if (!links.has(b)) links.set(b, [])
    links.get(a).push(b)
    links.get(b).push(a)
  }

  for (let y = y0 - 1; y <= y1; y++) {
    for (let x = x0 - 1; x <= x1; x++) {
      const code =
        at(x, y) * 8 + at(x + 1, y) * 4 + at(x + 1, y + 1) * 2 + at(x, y + 1)
      switch (code) {
        case 1:
        case 14:
          join(L(x, y), B(x, y))
          break
        case 2:
        case 13:
          join(B(x, y), R(x, y))
          break
        case 3:
        case 12:
          join(L(x, y), R(x, y))
          break
        case 4:
        case 11:
          join(T(x, y), R(x, y))
          break
        case 6:
        case 9:
          join(T(x, y), B(x, y))
          break
        case 7:
        case 8:
          join(L(x, y), T(x, y))
          break
        case 5:
          join(L(x, y), T(x, y))
          join(B(x, y), R(x, y))
          break
        case 10:
          join(T(x, y), R(x, y))
          join(L(x, y), B(x, y))
          break
        default:
          break
      }
    }
  }

  // Walk each loop, consuming links as it goes.
  const loops = []
  const seen = new Set()
  for (const start of links.keys()) {
    if (seen.has(start)) continue
    const loop = []
    let node = start
    let prev = null
    while (node !== undefined && !seen.has(node)) {
      seen.add(node)
      loop.push([Math.floor(node / 100000) / 2, (node % 100000) / 2])
      const next = links.get(node).find((n) => n !== prev && !seen.has(n))
      prev = node
      node = next
    }
    // Two points describe no area; anything shorter than a few cells is
    // rasteriser noise rather than a counter.
    if (loop.length > 8) loops.push(loop)
  }
  return loops
}

/**
 * Ramer–Douglas–Peucker on a *closed* ring.
 *
 * The algorithm anchors on the two endpoints of an open chain and a ring has
 * none: run it on the raw loop and the anchor segment is the near-zero-length
 * hop from the last point back to the first, against which every vertex
 * measures about the same distance. The recursion then splits arbitrarily and
 * throws away the shape — which is what turned the 1 and the X into their own
 * bounding boxes.
 *
 * Cutting the ring at the vertex farthest from the first gives two genuine open
 * chains, each with two anchors that are actually far apart.
 */
function simplifyLoop(pts, eps) {
  const n = pts.length
  if (n < 8) return pts
  let far = 0
  let best = -1
  for (let i = 1; i < n; i++) {
    const d = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1])
    if (d > best) {
      best = d
      far = i
    }
  }
  const head = simplify(pts.slice(0, far + 1), eps)
  const tail = simplify(pts.slice(far), eps)
  // Drop each chain's closing vertex: the ring rejoins them.
  return head.slice(0, -1).concat(tail.slice(0, -1))
}

/** Ramer–Douglas–Peucker over an open chain, iterative. Straight runs of
 *  staircase collapse; the vertices that carry the shape survive. */
function simplify(pts, eps) {
  const n = pts.length
  if (n < 4) return pts
  const keep = new Uint8Array(n)
  keep[0] = 1
  keep[n - 1] = 1
  const stack = [[0, n - 1]]

  while (stack.length) {
    const [a, b] = stack.pop()
    const [ax, ay] = pts[a]
    const [bx, by] = pts[b]
    const dx = bx - ax
    const dy = by - ay
    const len = Math.hypot(dx, dy) || 1
    let far = -1
    let best = eps
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / len
      if (d > best) {
        best = d
        far = i
      }
    }
    if (far > 0) {
      keep[far] = 1
      stack.push([a, far], [far, b])
    }
  }

  const out = []
  for (let i = 0; i < n; i++) if (keep[i]) out.push(pts[i])
  return out
}

/**
 * A closed polygon as smooth path data.
 *
 * Quadratics are laid through the midpoints of the edges, which rounds the
 * chain into the curve it was sampled from — but only where the turn is
 * shallow. Past `SHARP` the vertex is a real corner of the letterform (the
 * junctions of an X, the terminals of a G) and is emitted as a corner, because
 * smoothing those is what makes traced type read as a soft imitation of itself.
 */
const SHARP = Math.cos((46 * Math.PI) / 180)

function toPath(pts, map) {
  const n = pts.length
  if (n < 3) return ''
  const P = pts.map(map)
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const f = (v) => Math.round(v * 1000) / 1000

  let m = mid(P[n - 1], P[0])
  let d = `M${f(m[0])} ${f(m[1])}`
  for (let i = 0; i < n; i++) {
    const p = P[i]
    const prev = P[(i - 1 + n) % n]
    const next = P[(i + 1) % n]
    const ax = p[0] - prev[0]
    const ay = p[1] - prev[1]
    const bx = next[0] - p[0]
    const by = next[1] - p[1]
    const dot =
      (ax * bx + ay * by) / ((Math.hypot(ax, ay) || 1) * (Math.hypot(bx, by) || 1))
    m = mid(p, next)
    d +=
      dot < SHARP
        ? `L${f(p[0])} ${f(p[1])}L${f(m[0])} ${f(m[1])}`
        : `Q${f(p[0])} ${f(p[1])} ${f(m[0])} ${f(m[1])}`
  }
  return `${d}Z`
}

/**
 * The outline of every letter, in the particle cloud's own units but with y
 * pointing down, ready to drop into an SVG.
 *
 * Letters are rasterised one at a time at the position they occupy in the
 * centred string, which groups each glyph's contours without any connected-
 * component labelling — and keeps a counter (the bowl of a G, the middle of a
 * 0) attached to the letter it belongs to rather than floating free.
 */
export function traceWordmark(text) {
  const ctx = context()
  ctx.textAlign = 'center'
  ctx.fillText(text, W / 2, H / 2)
  const whole = mask(ctx)
  const b = inkBounds(whole)
  if (b.maxX < 0) return { letters: [], box: null }

  console.log('DBG trace bounds', JSON.stringify(b), document.fonts.check('900 200px "Open Sauce Sans"'))
  const midX = (b.minX + b.maxX) / 2
  const midY = (b.minY + b.maxY) / 2
  // Raster pixels to ink units. Y is *not* flipped: this is SVG space.
  const map = ([x, y]) => [
    ((x - midX) / W) * SPAN_X,
    ((y - midY) / H) * SPAN_Y,
  ]

  ctx.textAlign = 'left'
  const chars = [...text]
  const total = ctx.measureText(text).width
  let pen = W / 2 - total / 2

  const letters = []
  for (const char of chars) {
    const advance = ctx.measureText(char).width
    ctx.clearRect(0, 0, W, H)
    ctx.fillText(char, pen, H / 2)
    const m = mask(ctx)
    const lb = inkBounds(m)
    pen += advance
    if (lb.maxX < 0) continue

    // Traced at ~0.9px, which keeps the curves honest while dropping the
    // single-pixel staircase the marching grid inevitably produces.
    const loops = contours(m, lb.minX, lb.maxX, lb.minY, lb.maxY)
      .map((loop) => simplifyLoop(loop, 0.9))
      .filter((loop) => loop.length > 3)
      // Outermost first, so the letter's silhouette is the path the laser
      // rides and the counters are along for the ring.
      .sort((p, q) => span(q) - span(p))

    if (!loops.length) continue
    letters.push({
      char,
      outer: toPath(loops[0], map),
      d: loops.map((loop) => toPath(loop, map)).join(''),
    })
  }

  return {
    letters,
    box: {
      x: ((b.minX - midX) / W) * SPAN_X,
      y: ((b.minY - midY) / H) * SPAN_Y,
      w: ((b.maxX - b.minX) / W) * SPAN_X,
      h: ((b.maxY - b.minY) / H) * SPAN_Y,
    },
  }
}

/** Bounding-box diagonal — enough to rank an outline against its counters. */
function span(loop) {
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const [x, y] of loop) {
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  }
  return Math.hypot(maxX - minX, maxY - minY)
}
