import * as THREE from 'three'

/**
 * The creation lab's palette and its panel artwork.
 *
 * Two things live here, and they are together because the second is drawn
 * entirely out of the first.
 *
 * ---- The palette ----------------------------------------------------------
 * The room is lit by the logo. Every colour in it is sampled from the G10X
 * mark's own ramp — purple, violet, pink, coral — and the two ends of that ramp
 * are what the lab is built out of: the warm end (coral/pink) carries the
 * metal, the platform rim and the beam the mark hangs in, and the cool end
 * (purple/violet) carries the holograms, the wiring and the rim light behind
 * everything. White is the third light and the only thing not on the ramp.
 *
 * They are named `warm` and `cool` rather than by hue, because the names have
 * to survive a retune. What they must never be is a *fourth* palette: the ramp
 * is the identity, and a hero that introduces its own accent teaches the reader
 * a colour language the rest of the site then contradicts.
 *
 * Every colour the scene uses is in `LAB`. Nothing below reaches for a literal.
 *
 * ---- The artwork ----------------------------------------------------------
 * The brief asks for website mockups, app screens, dashboards, code editors,
 * colour palettes and nine other kinds of interface floating in the room, and
 * explicitly rules out stock imagery. So none of it is imagery: every panel is
 * drawn with the 2D canvas API at mount and uploaded as a texture. That buys
 * three things a set of screenshots could not:
 *
 *   1. Nothing ships. Twelve interface mockups cost zero bytes over the wire.
 *   2. Each kind exists in two states — a grey wireframe and the finished,
 *      coloured interface — off one drawing routine with a `wire` flag. The
 *      panels then cross-fade between the two in the shader as the reader
 *      scrolls, which is the brief's "wireframes transform into fully designed
 *      interfaces" done properly rather than faked with an opacity swap.
 *   3. The mockups are in the lab's own palette, so the room has one colour
 *      story instead of thirteen.
 *
 * They are drawn in a fixed 448×280 design space and the context is scaled to
 * whatever the caller asked for, so every routine below can use plain design
 * units and the whole set can drop to a quarter of the pixels on a phone
 * without a single coordinate changing.
 */

/* ---- Palette -------------------------------------------------------------- */

export const LAB = {
  /* The room. The site's own dark ground, so the hero and the dark theme are
     the same black rather than two blacks a shade apart. */
  void: '#050814',
  fog: '#070a1a',

  /* Warm end of the mark — --color-brand-coral, its deepened stop, and a tint
     of it for anything that has to read as a highlight. */
  warm: '#f0655a',
  warmBright: '#ff9d84',
  warmDeep: '#b93a2b',

  /* Cool end — --color-brand-purple and its deepened stop. Always the quieter
     of the two: the ramp runs *to* the coral, and the room should too. */
  cool: '#7c2ff4',
  coolBright: '#b98bff',
  coolDeep: '#6d21e0',

  /* The ramp's middle stops. Used where a surface has to show the whole mark
     rather than one end of it — the platform, the palette panel's strip. */
  violet: '#a438e8',
  pink: '#df4a94',

  /* Light. Not pure white: a hair of violet in it keeps it from glaring
     against the ramp. */
  white: '#efeaff',

  /* Glass. The body colour of every floating surface in the room. */
  glass: '#0b0a20',
  glassLit: '#151033',
}

/** GLSL's smoothstep, on the CPU side. Used wherever scroll drives a fade. */
export function smoothstep(edge0, edge1, x) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

/* ---- Drawing space -------------------------------------------------------- */

/** The design space every routine below is written in. */
const DW = 448
const DH = 280

/**
 * Ink for the panel interiors.
 *
 * Held apart from `LAB` because these are 2D-canvas colour strings with alpha,
 * consumed only by the drawing routines — the scene itself never sees them.
 */
const INK = {
  base: '#080718',
  surface: 'rgba(255,255,255,0.045)',
  surfaceUp: 'rgba(255,255,255,0.08)',
  hair: 'rgba(235,232,255,0.14)',
  hairStrong: 'rgba(235,232,255,0.26)',
  text: 'rgba(238,236,255,0.82)',
  textDim: 'rgba(238,236,255,0.34)',
  textFaint: 'rgba(238,236,255,0.16)',
  warm: LAB.warm,
  warmSoft: 'rgba(240,101,90,0.30)',
  cool: LAB.cool,
  coolSoft: 'rgba(124,47,244,0.34)',
  /* Wireframe state: one neutral at three weights, and nothing else. A
     wireframe that carries colour is not a wireframe.

     The weights run heavier than a wireframe would on paper. These are read at
     two to nine metres inside a fogged room, through a mip bias, at maybe
     ninety pixels across — at print weights the panels arrived as empty dark
     rectangles and the whole first half of the morph said nothing. */
  wire: 'rgba(200,196,232,0.78)',
  wireDim: 'rgba(200,196,232,0.46)',
  wireFaint: 'rgba(200,196,232,0.24)',
}

/* ---- Primitives ----------------------------------------------------------- */

/**
 * Rounded-rectangle path.
 *
 * Written out with `arcTo` rather than calling `ctx.roundRect`, which Safari
 * only shipped in 16. This is decoration on a hero — it must not be the reason
 * an older browser renders a blank panel.
 */
function rr(ctx, x, y, w, h, r = 4) {
  const k = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + k, y)
  ctx.arcTo(x + w, y, x + w, y + h, k)
  ctx.arcTo(x + w, y + h, x, y + h, k)
  ctx.arcTo(x, y + h, x, y, k)
  ctx.arcTo(x, y, x + w, y, k)
  ctx.closePath()
}

function fill(ctx, x, y, w, h, r, color) {
  rr(ctx, x, y, w, h, r)
  ctx.fillStyle = color
  ctx.fill()
}

function stroke(ctx, x, y, w, h, r, color, lw = 1) {
  rr(ctx, x, y, w, h, r)
  ctx.strokeStyle = color
  ctx.lineWidth = lw
  ctx.stroke()
}

/**
 * A box in either state: filled surface when designed, hairline outline when
 * wireframed. This one helper is what lets a routine describe a layout once and
 * get both states out of it.
 */
function box(ctx, wire, x, y, w, h, r = 5, color = INK.surface) {
  if (wire) stroke(ctx, x, y, w, h, r, INK.wireDim, 1)
  else fill(ctx, x, y, w, h, r, color)
}

/** A run of text, as a bar. At this scale real glyphs are noise; bars are not. */
function line(ctx, wire, x, y, w, h = 4, color = INK.textDim) {
  fill(ctx, x, y, w, h, h / 2, wire ? INK.wireFaint : color)
}

/** Several such runs, stacked, with the last one short the way real text is. */
function lines(ctx, wire, x, y, w, count, gap = 9, color = INK.textDim) {
  for (let i = 0; i < count; i++) {
    const last = i === count - 1
    line(ctx, wire, x, y + i * gap, last ? w * 0.62 : w, 4, color)
  }
}

function dot(ctx, x, y, r, color) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
}

/**
 * The cross a wireframe puts through an image slot. Drawn only in the wire
 * state — it is the single clearest signal that a box is a placeholder, and it
 * is what makes the morph to the designed state legible as a *transformation*.
 */
function placeholder(ctx, x, y, w, h, r = 5) {
  stroke(ctx, x, y, w, h, r, INK.wireDim, 1)
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x + w, y + h)
  ctx.moveTo(x + w, y)
  ctx.lineTo(x, y + h)
  ctx.strokeStyle = INK.wireFaint
  ctx.lineWidth = 1
  ctx.stroke()
}

/** Left-to-right accent wash, used for anything that should read as "hero". */
function accentFill(ctx, x, y, w, h, r, from, to) {
  const g = ctx.createLinearGradient(x, y, x + w, y + h)
  g.addColorStop(0, from)
  g.addColorStop(1, to)
  fill(ctx, x, y, w, h, r, g)
}

/** Window furniture: the three dots every application chrome has. */
function trafficLights(ctx, wire, x, y) {
  const c = wire
    ? [INK.wireDim, INK.wireDim, INK.wireDim]
    : ['rgba(240, 101, 90,0.75)', 'rgba(238, 236, 255,0.35)', 'rgba(124, 47, 244,0.7)']
  for (let i = 0; i < 3; i++) dot(ctx, x + i * 11, y, 3.2, c[i])
}

/* ---- The twelve interfaces ------------------------------------------------ */

/**
 * One routine per kind named in the brief. Each is written as a layout, not as
 * a picture: the same coordinates produce the wireframe and the finished screen
 * because every primitive above already knows how to render itself in both.
 */
const DRAW = {
  /** Modern website UI mockup — nav, hero, three-card row. */
  site(ctx, wire) {
    box(ctx, wire, 0, 0, DW, 34, 0, INK.surface)
    if (!wire) fill(ctx, 26, 13, 30, 8, 4, INK.warm)
    else stroke(ctx, 26, 13, 30, 8, 4, INK.wire, 1)
    for (let i = 0; i < 4; i++) line(ctx, wire, 148 + i * 46, 15, 30, 4)
    box(ctx, wire, 380, 11, 44, 13, 6.5, INK.surfaceUp)

    lines(ctx, wire, 26, 64, 250, 2, 22, INK.text)
    line(ctx, wire, 26, 112, 190, 4)
    line(ctx, wire, 26, 122, 150, 4)
    if (wire) placeholder(ctx, 300, 58, 122, 78, 6)
    else accentFill(ctx, 300, 58, 122, 78, 6, 'rgba(240, 101, 90,0.28)', 'rgba(124, 47, 244,0.22)')
    if (!wire) fill(ctx, 26, 144, 74, 20, 10, INK.warm)
    else stroke(ctx, 26, 144, 74, 20, 10, INK.wire, 1)

    for (let i = 0; i < 3; i++) {
      const x = 26 + i * 134
      box(ctx, wire, x, 190, 118, 66, 6, INK.surface)
      if (!wire) fill(ctx, x + 12, 202, 16, 16, 4, INK.coolSoft)
      else stroke(ctx, x + 12, 202, 16, 16, 4, INK.wireDim, 1)
      lines(ctx, wire, x + 12, 228, 82, 2, 9)
    }
  },

  /** Mobile app screen, shown in its device, flanked by two cards behind it. */
  app(ctx, wire) {
    box(ctx, wire, 24, 46, 96, 200, 10, INK.surface)
    box(ctx, wire, 328, 46, 96, 200, 10, INK.surface)

    const x = 154
    const w = 140
    box(ctx, wire, x, 22, w, 240, 18, INK.surfaceUp)
    if (!wire) fill(ctx, x + w / 2 - 16, 30, 32, 5, 2.5, INK.textFaint)

    line(ctx, wire, x + 14, 52, 46, 4, INK.textDim)
    if (!wire) dot(ctx, x + w - 22, 54, 4, INK.warm)
    else stroke(ctx, x + w - 26, 50, 8, 8, 4, INK.wireDim, 1)

    if (wire) placeholder(ctx, x + 14, 68, w - 28, 52, 8)
    else accentFill(ctx, x + 14, 68, w - 28, 52, 8, 'rgba(124, 47, 244,0.30)', 'rgba(240, 101, 90,0.20)')

    for (let i = 0; i < 3; i++) {
      const y = 132 + i * 32
      if (!wire) dot(ctx, x + 24, y + 10, 8, INK.coolSoft)
      else stroke(ctx, x + 16, y + 2, 16, 16, 8, INK.wireDim, 1)
      lines(ctx, wire, x + 40, y + 4, 74, 2, 9)
    }

    box(ctx, wire, x + 10, 232, w - 20, 22, 11, INK.surface)
    for (let i = 0; i < 4; i++) {
      const cx = x + 26 + i * 30
      if (!wire) dot(ctx, cx, 243, 3.4, i === 0 ? INK.warm : INK.textFaint)
      else dot(ctx, cx, 243, 3.4, INK.wireDim)
    }
  },

  /** Dashboard — rail, KPI tiles, area chart, donut. */
  dash(ctx, wire) {
    box(ctx, wire, 0, 0, 46, DH, 0, INK.surface)
    for (let i = 0; i < 5; i++) {
      const y = 34 + i * 26
      if (!wire) fill(ctx, 15, y, 16, 4, 2, i === 0 ? INK.warm : INK.textFaint)
      else stroke(ctx, 15, y, 16, 4, 2, INK.wireDim, 1)
    }

    line(ctx, wire, 66, 22, 92, 6, INK.text)
    box(ctx, wire, 356, 16, 68, 18, 9, INK.surfaceUp)

    for (let i = 0; i < 3; i++) {
      const x = 66 + i * 122
      box(ctx, wire, x, 48, 106, 54, 6, INK.surface)
      line(ctx, wire, x + 12, 60, 34, 4, INK.textFaint)
      if (!wire) fill(ctx, x + 12, 72, 46, 10, 3, i === 0 ? INK.warm : INK.cool)
      else line(ctx, wire, x + 12, 72, 46, 10)
    }

    /* Area chart. The fill under the line is what makes it read as a real
       analytics surface rather than as a zig-zag. */
    const cx = 66
    const cy = 122
    const cw = 228
    const ch = 128
    box(ctx, wire, cx, cy, cw, ch, 6, INK.surface)
    const pts = [0.42, 0.3, 0.55, 0.38, 0.66, 0.5, 0.78, 0.62, 0.9]
    const px = (i) => cx + 14 + (i * (cw - 28)) / (pts.length - 1)
    const py = (v) => cy + ch - 18 - v * (ch - 44)
    ctx.beginPath()
    ctx.moveTo(px(0), py(pts[0]))
    for (let i = 1; i < pts.length; i++) ctx.lineTo(px(i), py(pts[i]))
    if (!wire) {
      ctx.lineTo(px(pts.length - 1), cy + ch - 14)
      ctx.lineTo(px(0), cy + ch - 14)
      ctx.closePath()
      const g = ctx.createLinearGradient(0, cy, 0, cy + ch)
      g.addColorStop(0, 'rgba(240, 101, 90,0.34)')
      g.addColorStop(1, 'rgba(240, 101, 90,0)')
      ctx.fillStyle = g
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(px(0), py(pts[0]))
      for (let i = 1; i < pts.length; i++) ctx.lineTo(px(i), py(pts[i]))
    }
    ctx.strokeStyle = wire ? INK.wireDim : INK.warm
    ctx.lineWidth = wire ? 1 : 2
    ctx.stroke()

    /* Donut. Two arcs, so the gap itself carries the reading. */
    const dx = 360
    const dy = 186
    ctx.lineWidth = 12
    ctx.beginPath()
    ctx.arc(dx, dy, 34, 0, Math.PI * 2)
    ctx.strokeStyle = wire ? INK.wireFaint : 'rgba(255,255,255,0.07)'
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(dx, dy, 34, -Math.PI / 2, Math.PI * 0.72)
    ctx.strokeStyle = wire ? INK.wireDim : INK.cool
    ctx.stroke()
  },

  /** Browser window — chrome, URL bar, article body. */
  browser(ctx, wire) {
    box(ctx, wire, 0, 0, DW, 40, 0, INK.surfaceUp)
    trafficLights(ctx, wire, 24, 20)
    box(ctx, wire, 70, 12, 250, 16, 8, wire ? 'transparent' : 'rgba(255,255,255,0.06)')
    if (!wire) dot(ctx, 84, 20, 3, INK.warm)
    line(ctx, wire, 96, 18, 120, 4)
    for (let i = 0; i < 3; i++) dot(ctx, 392 + i * 14, 20, 2.4, wire ? INK.wireDim : INK.textFaint)

    lines(ctx, wire, 28, 62, 210, 2, 16, INK.text)
    lines(ctx, wire, 28, 108, 200, 5, 13)
    if (wire) placeholder(ctx, 262, 62, 158, 104, 6)
    else accentFill(ctx, 262, 62, 158, 104, 6, 'rgba(124, 47, 244,0.26)', 'rgba(240, 101, 90,0.16)')
    lines(ctx, wire, 262, 182, 158, 3, 13)
    box(ctx, wire, 28, 196, 96, 22, 11, wire ? 'transparent' : INK.warmSoft)
  },

  /** Figma-style design frame — toolbar, layer list, artboard, selection. */
  figma(ctx, wire) {
    box(ctx, wire, 0, 0, DW, 28, 0, INK.surfaceUp)
    for (let i = 0; i < 6; i++) {
      const x = 18 + i * 22
      if (!wire) fill(ctx, x, 10, 10, 9, 2, i === 1 ? INK.cool : INK.textFaint)
      else stroke(ctx, x, 10, 10, 9, 2, INK.wireDim, 1)
    }
    box(ctx, wire, 0, 28, 78, DH - 28, 0, INK.surface)
    for (let i = 0; i < 6; i++) lines(ctx, wire, 14, 48 + i * 22, 50, 1, 0)

    /* The artboard, with its name above it and eight selection handles on it —
       the detail that says "design tool" faster than any icon could. */
    const ax = 118
    const ay = 62
    const aw = 226
    const ah = 150
    line(ctx, wire, ax, ay - 14, 52, 4, wire ? INK.wireDim : INK.cool)
    if (wire) {
      stroke(ctx, ax, ay, aw, ah, 2, INK.wireDim, 1)
      placeholder(ctx, ax + 18, ay + 18, 76, 54, 3)
      lines(ctx, wire, ax + 110, ay + 22, 96, 4, 12)
    } else {
      fill(ctx, ax, ay, aw, ah, 2, 'rgba(255,255,255,0.05)')
      accentFill(ctx, ax + 18, ay + 18, 76, 54, 3, 'rgba(240, 101, 90,0.34)', 'rgba(240, 101, 90,0.10)')
      lines(ctx, wire, ax + 110, ay + 22, 96, 4, 12, INK.text)
      fill(ctx, ax + 110, ay + 78, 54, 16, 8, INK.coolSoft)
    }
    stroke(ctx, ax, ay, aw, ah, 2, wire ? INK.wireDim : INK.cool, 1)
    for (let i = 0; i < 8; i++) {
      const hx = ax + (i % 3) * (aw / 2) - 3
      const hy = ay + Math.floor(i / 3) * (ah / 2) - 3
      if (i === 4) continue
      fill(ctx, hx, hy, 6, 6, 1, wire ? INK.wire : LAB.coolBright)
    }
  },

  /** Code editor — gutter, indented token runs, a highlighted caret line. */
  code(ctx, wire) {
    box(ctx, wire, 0, 0, DW, 26, 0, INK.surfaceUp)
    trafficLights(ctx, wire, 20, 13)
    line(ctx, wire, 62, 11, 58, 4)
    box(ctx, wire, 0, 26, 30, DH - 26, 0, INK.surface)

    /* Indent depth, then a token run per line. Colouring keywords gold and
       identifiers blue is what makes it read as syntax rather than as noise. */
    const rows = [
      [0, [26, 40, 30]],
      [1, [22, 54]],
      [1, [34, 26, 44]],
      [2, [30, 62, 24]],
      [2, [46, 34]],
      [1, [28, 50, 30]],
      [0, [24]],
      [1, [38, 44, 28]],
      [1, [30, 58]],
    ]
    const tone = [INK.warm, INK.cool, INK.text, 'rgba(185, 139, 255,0.62)']
    rows.forEach(([indent, runs], r) => {
      const y = 42 + r * 23
      line(ctx, wire, 12, y + 1, 10, 3, INK.textFaint)
      if (!wire && r === 3) fill(ctx, 30, y - 6, DW - 30, 17, 0, 'rgba(124, 47, 244,0.09)')
      let x = 44 + indent * 18
      runs.forEach((w, i) => {
        line(ctx, wire, x, y, w, 5, tone[(r + i) % tone.length])
        x += w + 8
      })
      if (!wire && r === 3) fill(ctx, x + 2, y - 4, 1.6, 13, 0, INK.warm)
    })
  },

  /** Floating colour palette — swatch column per stop, with its hex beneath. */
  palette(ctx, wire) {
    line(ctx, wire, 26, 26, 96, 6, INK.text)
    line(ctx, wire, 26, 40, 60, 4)

    /* The G10X ramp itself, in order, with its real hex values under it. This
       is the one panel in the room that is literally about the brand — a
       colour card showing invented swatches would have been the only dishonest
       thing in the scene. */
    const swatches = [
      [LAB.cool, '7C2FF4'],
      [LAB.violet, 'A438E8'],
      [LAB.pink, 'DF4A94'],
      [LAB.warm, 'F0655A'],
      [LAB.white, 'EFEAFF'],
    ]
    const w = 68
    const gap = 12
    const x0 = (DW - (swatches.length * w + (swatches.length - 1) * gap)) / 2
    ctx.font = '600 9px ui-monospace, Menlo, monospace'
    ctx.textAlign = 'center'
    swatches.forEach(([hex, label], i) => {
      const x = x0 + i * (w + gap)
      if (wire) {
        placeholder(ctx, x, 66, w, 110, 5)
      } else {
        fill(ctx, x, 66, w, 110, 5, hex)
        /* A soft top highlight on each chip, so they read as physical
           surfaces catching the room's light rather than as flat swatches. */
        const g = ctx.createLinearGradient(x, 66, x, 176)
        g.addColorStop(0, 'rgba(255,255,255,0.22)')
        g.addColorStop(0.5, 'rgba(255,255,255,0)')
        ctx.fillStyle = g
        rr(ctx, x, 66, w, 110, 5)
        ctx.fill()
      }
      ctx.fillStyle = wire ? INK.wireDim : INK.textDim
      ctx.fillText(wire ? '——————' : label, x + w / 2, 194)
    })
    ctx.textAlign = 'left'

    /* The ramp the swatches are sampled from, as one continuous strip. */
    if (wire) {
      stroke(ctx, 26, 216, DW - 52, 20, 10, INK.wireDim, 1)
    } else {
      // Same four stops, same order, same percentages as `.g-gradient` in the
      // stylesheet — this strip and every gradient on the site are the one ramp.
      const g = ctx.createLinearGradient(26, 0, DW - 26, 0)
      g.addColorStop(0, LAB.cool)
      g.addColorStop(0.34, LAB.violet)
      g.addColorStop(0.66, LAB.pink)
      g.addColorStop(1, LAB.warm)
      fill(ctx, 26, 216, DW - 52, 20, 10, g)
    }
  },

  /** Typography card — the specimen, then the scale it belongs to. */
  type(ctx, wire) {
    if (wire) {
      placeholder(ctx, 26, 40, 150, 150, 6)
      line(ctx, wire, 26, 202, 110, 5)
    } else {
      ctx.font = '800 128px "Open Sauce Sans", ui-sans-serif, system-ui, sans-serif'
      ctx.textBaseline = 'alphabetic'
      const g = ctx.createLinearGradient(26, 60, 176, 190)
      g.addColorStop(0, LAB.white)
      g.addColorStop(1, LAB.warm)
      ctx.fillStyle = g
      ctx.fillText('Aa', 22, 168)
      ctx.font = '600 11px ui-monospace, Menlo, monospace'
      ctx.fillStyle = INK.textDim
      ctx.fillText('OPEN SAUCE SANS', 26, 202)
    }

    /* The scale, as a ladder: each rung is the width and weight its step would
       actually set at, so the card states a system rather than a sample. */
    const steps = [
      [96, 7],
      [72, 6],
      [56, 5],
      [42, 4],
      [32, 3.5],
    ]
    let y = 46
    steps.forEach(([w, h], i) => {
      line(ctx, wire, 216, y, w * 1.55, h, i === 0 ? INK.warm : INK.textDim)
      line(ctx, wire, 216 + w * 1.55 + 10, y + h / 2 - 1.5, 22, 3, INK.textFaint)
      y += h + 30
    })

    box(ctx, wire, 26, 226, DW - 52, 26, 6, INK.surface)
    lines(ctx, wire, 38, 236, 200, 1, 0)
  },

  /** Pure wireframe layout — the one kind that stays a wireframe on both sides. */
  wireframe(ctx, wire) {
    /* Its designed state is not a different screen; it is the same skeleton
       resolved — the outline warms to gold and the placeholders fill in. So it
       reads as the diagram of the morph the rest of the room is performing. */
    const c = wire ? INK.wireDim : INK.warmSoft
    const cs = wire ? INK.wire : INK.warm
    stroke(ctx, 20, 18, DW - 40, DH - 36, 6, c, 1)
    stroke(ctx, 34, 32, DW - 68, 24, 3, cs, 1)
    for (let i = 0; i < 3; i++) line(ctx, wire, 300 + i * 34, 42, 22, 3, cs)

    if (wire) placeholder(ctx, 34, 70, 170, 104, 3)
    else accentFill(ctx, 34, 70, 170, 104, 3, 'rgba(240, 101, 90,0.30)', 'rgba(240, 101, 90,0.06)')

    lines(ctx, wire, 220, 74, 190, 5, 15, wire ? INK.wireFaint : INK.textDim)
    stroke(ctx, 220, 152, 80, 22, 11, cs, 1)

    for (let i = 0; i < 3; i++) {
      const x = 34 + i * 128
      stroke(ctx, x, 190, 112, 56, 3, c, 1)
      line(ctx, wire, x + 12, 204, 60, 3, cs)
      line(ctx, wire, x + 12, 216, 84, 3, wire ? INK.wireFaint : INK.textFaint)
    }
  },

  /** Design-system sheet — buttons, input, toggle, chips, states. */
  system(ctx, wire) {
    line(ctx, wire, 26, 24, 84, 5, INK.text)
    line(ctx, wire, 26, 36, 52, 3)

    if (!wire) {
      accentFill(ctx, 26, 58, 92, 28, 14, LAB.warm, LAB.warmDeep)
      stroke(ctx, 130, 58, 92, 28, 14, INK.warmSoft, 1.4)
      fill(ctx, 234, 58, 92, 28, 14, 'rgba(255,255,255,0.06)')
    } else {
      for (let i = 0; i < 3; i++) stroke(ctx, 26 + i * 104, 58, 92, 28, 14, INK.wireDim, 1)
    }

    box(ctx, wire, 26, 102, 200, 30, 6, INK.surface)
    line(ctx, wire, 40, 114, 74, 4)
    if (!wire) fill(ctx, 210, 108, 1.6, 18, 0, INK.warm)

    /* Toggle, on. The knob sitting hard right is the whole read. */
    if (wire) {
      stroke(ctx, 242, 104, 52, 26, 13, INK.wireDim, 1)
      stroke(ctx, 246, 108, 18, 18, 9, INK.wireDim, 1)
    } else {
      fill(ctx, 242, 104, 52, 26, 13, INK.warmSoft)
      fill(ctx, 272, 108, 18, 18, 9, LAB.warmBright)
    }
    if (!wire) dot(ctx, 320, 117, 8, INK.coolSoft)
    else stroke(ctx, 312, 109, 16, 16, 8, INK.wireDim, 1)

    for (let i = 0; i < 4; i++) {
      const x = 26 + i * 76
      if (!wire) fill(ctx, x, 152, 64, 22, 11, i === 0 ? INK.coolSoft : 'rgba(255,255,255,0.06)')
      else stroke(ctx, x, 152, 64, 22, 11, INK.wireDim, 1)
    }

    for (let i = 0; i < 3; i++) {
      const x = 26 + i * 134
      box(ctx, wire, x, 192, 118, 62, 6, INK.surface)
      if (!wire) dot(ctx, x + 18, 210, 6, [INK.warm, INK.cool, INK.textFaint][i])
      else stroke(ctx, x + 12, 204, 12, 12, 6, INK.wireDim, 1)
      lines(ctx, wire, x + 12, 226, 82, 2, 10)
    }
  },

  /** Analytics widget — headline number, delta, sparkline, bar row. */
  analytics(ctx, wire) {
    line(ctx, wire, 26, 26, 74, 4)
    if (wire) {
      line(ctx, wire, 26, 44, 128, 22)
      stroke(ctx, 174, 46, 56, 20, 10, INK.wireDim, 1)
    } else {
      ctx.font = '800 40px "Open Sauce Sans", ui-sans-serif, system-ui, sans-serif'
      ctx.fillStyle = LAB.white
      ctx.fillText('184.6K', 26, 74)
      fill(ctx, 190, 50, 58, 22, 11, INK.warmSoft)
      ctx.font = '700 11px ui-monospace, Menlo, monospace'
      ctx.fillStyle = LAB.warmBright
      ctx.fillText('+38.2%', 198, 65)
    }

    /* Sparkline with a marked latest point — the dot is what stops it reading
       as an abstract squiggle. */
    const pts = [0.28, 0.4, 0.34, 0.52, 0.46, 0.64, 0.58, 0.76, 0.7, 0.88]
    const px = (i) => 26 + (i * (DW - 68)) / (pts.length - 1)
    const py = (v) => 190 - v * 88
    ctx.beginPath()
    ctx.moveTo(px(0), py(pts[0]))
    for (let i = 1; i < pts.length; i++) {
      /* Smoothed with a midpoint quadratic, so the trend line reads as data
         rather than as a polyline. */
      const mx = (px(i - 1) + px(i)) / 2
      ctx.quadraticCurveTo(mx, py(pts[i - 1]), px(i), py(pts[i]))
    }
    if (!wire) {
      ctx.strokeStyle = LAB.warm
      ctx.lineWidth = 2.4
    } else {
      ctx.strokeStyle = INK.wireDim
      ctx.lineWidth = 1
    }
    ctx.stroke()
    if (!wire) {
      dot(ctx, px(pts.length - 1), py(pts[pts.length - 1]), 7, 'rgba(240, 101, 90,0.28)')
      dot(ctx, px(pts.length - 1), py(pts[pts.length - 1]), 3.2, LAB.warmBright)
    }

    const bars = [0.4, 0.62, 0.5, 0.86, 0.7, 0.94, 0.58]
    bars.forEach((v, i) => {
      const x = 26 + i * 58
      const h = 42 * v
      if (!wire) fill(ctx, x, 250 - h, 34, h, 3, i === 5 ? INK.cool : 'rgba(124, 47, 244,0.28)')
      else stroke(ctx, x, 250 - h, 34, h, 3, INK.wireDim, 1)
    })
  },

  /** AI workflow card — a node graph with one step running. */
  ai(ctx, wire) {
    line(ctx, wire, 26, 24, 96, 5, INK.text)
    if (!wire) {
      fill(ctx, 348, 18, 76, 20, 10, INK.coolSoft)
      ctx.font = '700 9px ui-monospace, Menlo, monospace'
      ctx.fillStyle = LAB.coolBright
      ctx.fillText('RUNNING', 362, 32)
    } else stroke(ctx, 348, 18, 76, 20, 10, INK.wireDim, 1)

    const nodes = [
      [30, 70, 'in'],
      [168, 70, 'on'],
      [168, 168, 'off'],
      [306, 118, 'out'],
    ]
    const NW = 112
    const NH = 58

    /* Connectors first, so the nodes sit on top of them. Drawn as elbows
       rather than straight lines — a graph with square routing reads as a
       pipeline, and a graph with diagonals reads as a diagram. */
    ctx.lineWidth = wire ? 1 : 1.6
    ctx.strokeStyle = wire ? INK.wireDim : INK.warmSoft
    const elbow = (a, b) => {
      const ax = a[0] + NW
      const ay = a[1] + NH / 2
      const bx = b[0]
      const by = b[1] + NH / 2
      const mx = (ax + bx) / 2
      ctx.beginPath()
      ctx.moveTo(ax, ay)
      ctx.lineTo(mx, ay)
      ctx.lineTo(mx, by)
      ctx.lineTo(bx, by)
      ctx.stroke()
    }
    elbow(nodes[0], nodes[1])
    elbow(nodes[0], nodes[2])
    elbow(nodes[1], nodes[3])
    elbow(nodes[2], nodes[3])

    nodes.forEach(([x, y, state], i) => {
      const live = state === 'on'
      if (wire) {
        stroke(ctx, x, y, NW, NH, 8, INK.wireDim, 1)
      } else {
        fill(ctx, x, y, NW, NH, 8, live ? 'rgba(240, 101, 90,0.14)' : INK.surface)
        stroke(ctx, x, y, NW, NH, 8, live ? INK.warm : INK.hair, live ? 1.6 : 1)
      }
      if (!wire) dot(ctx, x + 16, y + 18, 4.5, live ? LAB.warmBright : [INK.cool, INK.warm, INK.textFaint, INK.cool][i])
      else stroke(ctx, x + 11, y + 13, 10, 10, 5, INK.wireDim, 1)
      line(ctx, wire, x + 28, y + 15, 46, 4, INK.textDim)
      line(ctx, wire, x + 14, y + 34, NW - 40, 3, INK.textFaint)
      line(ctx, wire, x + 14, y + 43, NW - 62, 3, INK.textFaint)
    })
  },
}

/**
 * The kinds, in the order the brief names them. `label` is the caption the
 * panel carries in the room; `weight` decides how prominent a slot it earns
 * when the orbits are laid out — the interfaces a visitor recognises instantly
 * (a site, an app, a dashboard) belong on the near ring where they are read,
 * and the abstract ones can sit further out.
 */
export const PANEL_KINDS = [
  { kind: 'site', label: 'Web UI', weight: 3 },
  { kind: 'app', label: 'App Screens', weight: 3 },
  { kind: 'dash', label: 'Dashboards', weight: 3 },
  { kind: 'browser', label: 'Browser', weight: 2 },
  { kind: 'figma', label: 'Design Frames', weight: 3 },
  { kind: 'code', label: 'Engineering', weight: 3 },
  { kind: 'palette', label: 'Colour', weight: 1 },
  { kind: 'type', label: 'Typography', weight: 1 },
  { kind: 'wireframe', label: 'Wireframes', weight: 2 },
  { kind: 'system', label: 'Design System', weight: 2 },
  { kind: 'analytics', label: 'Analytics', weight: 2 },
  { kind: 'ai', label: 'AI Workflows', weight: 2 },
]

/* ---- Texture assembly ----------------------------------------------------- */

/**
 * Draw one interface and hand back a texture.
 *
 * The panel body, its rounded corners and its rim are all the shader's job —
 * this only draws the interface itself onto a transparent-free dark ground, so
 * the same artwork works at any corner radius the scene decides on.
 */
function createPanelTexture(kind, wire, width) {
  const height = Math.round((width * DH) / DW)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height

  const ctx = canvas.getContext('2d')
  ctx.scale(width / DW, height / DH)

  /* Ground. The designed state gets a lit top-left corner; the wireframe gets a
     flat one, because a wireframe with lighting in it is a mockup. */
  ctx.fillStyle = INK.base
  ctx.fillRect(0, 0, DW, DH)
  if (!wire) {
    const g = ctx.createLinearGradient(0, 0, DW * 0.7, DH)
    g.addColorStop(0, 'rgba(124, 47, 244,0.10)')
    g.addColorStop(0.55, 'rgba(255,255,255,0.012)')
    g.addColorStop(1, 'rgba(240, 101, 90,0.045)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, DW, DH)
  }

  ctx.textBaseline = 'alphabetic'
  DRAW[kind]?.(ctx, wire)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  /* Mipmaps are not optional here: the panels are read at every depth in the
     room, and the depth-of-field in the panel shader is a mip bias. Without a
     chain there is nothing to blur toward. */
  texture.generateMipmaps = true
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.anisotropy = 4
  return texture
}

/**
 * Both states of every kind, built once.
 *
 * Returns a map keyed by kind, each holding `{ wire, real }`. The caller owns
 * the result and must call `disposePanelTextures` on unmount — these are
 * created outside the reconciler, so r3f will not release them.
 */
export function buildPanelTextures(width = 448) {
  const out = {}
  for (const { kind } of PANEL_KINDS) {
    out[kind] = {
      wire: createPanelTexture(kind, true, width),
      real: createPanelTexture(kind, false, width),
    }
  }
  return out
}

export function disposePanelTextures(map) {
  if (!map) return
  for (const pair of Object.values(map)) {
    pair.wire.dispose()
    pair.real.dispose()
  }
}

/**
 * The holographic platform's surface, as a texture.
 *
 * Concentric rings and radial spokes on a transparent ground — drawn rather
 * than built from geometry because a hundred hairlines cost one draw call this
 * way and about forty as meshes.
 */
export function createPlatformTexture(size = 512) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const c = size / 2

  /* Core glow, so the platform is brightest directly under the mark. */
  const glow = ctx.createRadialGradient(c, c, 0, c, c, c)
  glow.addColorStop(0, 'rgba(240, 101, 90,0.34)')
  glow.addColorStop(0.22, 'rgba(240, 101, 90,0.10)')
  glow.addColorStop(0.62, 'rgba(124, 47, 244,0.055)')
  glow.addColorStop(1, 'rgba(124, 47, 244,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, size, size)

  /* Rings. Thickness alternates so the disc has a readable hierarchy instead
     of reading as a single moiré. */
  for (let i = 1; i <= 14; i++) {
    const r = (i / 14) * c * 0.96
    const major = i % 4 === 0
    ctx.beginPath()
    ctx.arc(c, c, r, 0, Math.PI * 2)
    ctx.strokeStyle = major ? 'rgba(240, 101, 90,0.42)' : 'rgba(185, 139, 255,0.14)'
    ctx.lineWidth = major ? 2 : 1
    ctx.stroke()
  }

  /* Spokes, stopping short of the centre so they do not collapse into a blot. */
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2
    const long = i % 4 === 0
    const r0 = c * 0.2
    const r1 = c * (long ? 0.96 : 0.62)
    ctx.beginPath()
    ctx.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0)
    ctx.lineTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1)
    ctx.strokeStyle = long ? 'rgba(240, 101, 90,0.26)' : 'rgba(185, 139, 255,0.10)'
    ctx.lineWidth = 1
    ctx.stroke()
  }

  /* Outer rim — the platform's edge, and the brightest line on it. */
  ctx.beginPath()
  ctx.arc(c, c, c * 0.965, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(255, 157, 132,0.85)'
  ctx.lineWidth = 3
  ctx.stroke()

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/**
 * A round, soft-edged sprite. Used for the volumetric bloom behind the mark and
 * for the light pooled on the floor.
 */
export function createGlowTexture(size = 256) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const c = size / 2
  const g = ctx.createRadialGradient(c, c, 0, c, c, c)
  /* Four stops rather than two: a linear falloff reads as a disc with a hard
     shoulder, and this is meant to read as light. */
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.12, 'rgba(255, 190, 170,0.62)')
  g.addColorStop(0.36, 'rgba(240, 101, 90,0.20)')
  g.addColorStop(1, 'rgba(240, 101, 90,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}
