import { useEffect, useRef, useState } from 'react'
import { traceWordmark } from '@/components/shared/three/wordmark'

/**
 * The G10X mark: glass letterforms, and the one arrow that lights them.
 *
 * Every letter is filled in the logo ramp. The neon over it is not switched on
 * — it is *drawn*: a single arrow walks the outline of the G and the tube burns
 * in behind it, then the 1, then the 0, then the X, until the whole sign is
 * lit. Then it comes round and lays each letter in again, without ever going
 * dark, so the mark is never caught mid-nothing.
 *
 * The letterforms follow the curves and corners of the actual typeface, traced
 * out of the same raster the particle stage is sampled from, so the two can
 * never disagree.
 *
 * It lives beside the canvas rather than inside the hero for one reason. The
 * mark's position and scale are solved every frame against the camera's
 * frustum, and this reads that solve out of the same `focus` object the scene
 * writes it to. Reproducing the projection here would put two copies of it in
 * the codebase, and they would disagree the first time either was touched.
 *
 * After the outline has been traced no React render happens again: the whole
 * animation is transforms, stroke widths and dash offsets written straight to
 * the DOM from one rAF loop.
 */

/**
 * Ink units per SVG user unit.
 *
 * The mark is about eight ink units across. Authored at 1:1 that makes an SVG
 * viewport eight *CSS pixels* wide which then has to be scaled up eighty-fold
 * to reach the page — and at that magnification the sub-pixel rounding of a
 * tiny viewport becomes a visible offset: the painted contour landed some
 * twenty pixels adrift of its own layout box, which is what put it off the
 * letters. Authoring a hundred times larger makes every dimension a round
 * number, leaves the CSS scale below 1, and rasterises far better besides.
 */
const U = 100

/**
 * The tube, in device pixels.
 *
 * Neon is three passes, not one. A wide blurred halo in the letter's own colour
 * is the light thrown onto everything around the glass; a narrower saturated
 * pass is the tube itself; a thin near-white core is the arc burning inside it.
 * A single stroke, however bright, only ever reads as a drawn line — it is the
 * falloff between the three that reads as light.
 *
 * Solved into user units every frame: an ancestor CSS scale is applied after
 * rasterisation, so it takes the stroke with it and `non-scaling-stroke` cannot
 * help here.
 */
const HALO = 24
const TUBE = 7
const CORE = 2.2
/** What each pass sits at when it is fully lit. */
const ALPHA = { halo: 0.55, tube: 0.9, core: 0.95, arrow: 0.95 }

/** How fast the arrow walks a letter, in ink units per second. */
const SPEED = 3.4
/** How long it takes to cross from one letter to the next, in seconds. */
const HOP = 0.4

const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

export function WordmarkTrace({ focus }) {
  // Traced once the face the page will actually render with has arrived.
  // Traced before that, the outline would be the fallback's letterforms sitting
  // over the real ones.
  const [mark, setMark] = useState(null)

  useEffect(() => {
    let live = true
    const trace = () => {
      if (!live) return
      try {
        const traced = traceWordmark('G10X')
        if (traced.letters.length) setMark(traced)
      } catch {
        // A blocked canvas readback is not worth taking the page down for —
        // the particle stage carries the mark perfectly well on its own.
      }
    }
    if (document.fonts?.ready) document.fonts.ready.then(trace)
    else trace()
    return () => {
      live = false
    }
  }, [])

  if (!mark) return null
  return <Trace mark={mark} focus={focus} />
}

function Trace({ mark, focus }) {
  const frame = useRef(null)
  const arrow = useRef(null)
  const groups = useRef({})
  const rails = useRef([])
  const tubes = useRef({ halo: [], tube: [], core: [] })

  useEffect(() => {
    const box = frame.current
    const paths = rails.current.filter(Boolean)
    const count = mark.letters.length
    if (!box || paths.length !== count) return undefined

    /**
     * Measured once. `getTotalLength` walks the path data and is not something
     * to be asking for sixty times a second.
     *
     * Two lengths per letter, and they are not the same number. The arrow rides
     * the silhouette; the tube is drawn on the full contour, counters included.
     * So the arrow's progress along its rail is carried across as a *fraction*
     * and each tube is scrubbed by that — which is also what lights the bowl of
     * the G and the middle of the 0 towards the end of their own letter rather
     * than at some unrelated moment.
     */
    const legs = paths.map((path, i) => {
      const rail = path.getTotalLength()
      const lit = tubes.current.halo[i]?.getTotalLength() ?? rail
      return { path, rail, lit, run: rail / SPEED }
    })
    const cycle = legs.reduce((t, leg) => t + leg.run + HOP, 0)

    /**
     * Scrub every tube to where the arrow has got to.
     *
     * Behind the arrow the letters are drawn. Ahead of it they are drawn too —
     * from the lap before — which is what keeps the sign alight instead of
     * going dark and starting over: the arrow simply comes round and lays each
     * letter in again. Only on the very first lap is there nothing there yet.
     */
    const scrub = (active, fraction, ahead) => {
      for (let i = 0; i < count; i++) {
        const f = i === active ? fraction : i < active ? 1 : ahead
        const dash = `${legs[i].lit} ${legs[i].lit}`
        const off = String(legs[i].lit * (1 - f))
        for (const layer of ['halo', 'tube', 'core']) {
          const node = tubes.current[layer][i]
          if (!node) continue
          node.style.strokeDasharray = dash
          node.style.strokeDashoffset = off
        }
      }
    }

    const place = (path, at, total) => {
      // A short chord either side gives the heading; its midpoint is the
      // position, which saves a third lookup and differs by well under a pixel.
      const step = Math.min(0.06, total / 60)
      const a = path.getPointAtLength(Math.max(0, at - step))
      const b = path.getPointAtLength(Math.min(total, at + step))
      arrow.current.setAttribute(
        'transform',
        `translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2}) rotate(${
          (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
        })`,
      )
    }

    let raf = 0
    let start = 0

    const tick = (now) => {
      raf = requestAnimationFrame(tick)
      if (!start) start = now

      /* ---- Where the mark is ------------------------------------------ */
      const at = focus.current.screen
      if (!at || at.on <= 0.002) {
        box.style.opacity = '0'
        return
      }
      box.style.opacity = String(at.on)
      // Translate, then scale. The group is authored around the mark's own
      // centre, so this is the whole of the alignment.
      box.style.transform = `translate3d(${at.x}px, ${at.y}px, 0) scale(${at.k / U})`

      // The strokes live inside the hundred-fold group, so their user space is
      // ink units and the total magnification to the screen is `at.k`.
      const g = groups.current
      g.halo.style.strokeWidth = String(HALO / at.k)
      g.tube.style.strokeWidth = String(TUBE / at.k)
      g.core.style.strokeWidth = String(CORE / at.k)

      /* ---- Where the arrow is ----------------------------------------- */
      const elapsed = (now - start) / 1000
      // Nothing is lit ahead of the arrow until it has been round once.
      const ahead = elapsed < cycle ? 0 : 1
      let t = elapsed % cycle

      for (let i = 0; i < count; i++) {
        const leg = legs[i]

        if (t < leg.run) {
          // Walking this letter, at constant arc-length speed. An arrow that
          // eased within a stroke would read as hesitant rather than as drawn.
          const head = (t / leg.run) * leg.rail
          scrub(i, t / leg.run, ahead)
          place(leg.path, head, leg.rail)
          return
        }
        t -= leg.run

        if (t < HOP) {
          // Crossing to the next letter. The arrow is off the outlines
          // entirely, so it is eased between the end of one and the start of
          // the next — which is what stops the step ever reading as a jump.
          const k = easeIO(t / HOP)
          const next = legs[(i + 1) % count]
          const from = leg.path.getPointAtLength(leg.rail)
          const to = next.path.getPointAtLength(0)
          scrub(i, 1, ahead)
          arrow.current.setAttribute(
            'transform',
            `translate(${from.x + (to.x - from.x) * k} ${
              from.y + (to.y - from.y) * k
            }) rotate(${aim(leg, next, k)})`,
          )
          return
        }
        t -= HOP
      }
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [mark, focus])

  const { box, letters } = mark
  // Whole numbers throughout, with a margin for the strokes to spill into, so
  // the viewport and the viewBox agree exactly and neither is rounded.
  const pad = 8
  const left = Math.round(box.x * U) - pad
  const top = Math.round(box.y * U) - pad
  const width = Math.round(box.w * U) + pad * 2
  const height = Math.round(box.h * U) + pad * 2

  /** One neon pass: the same letters, at a different weight and blur. */
  const pass = (name, extra) => (
    <g
      ref={(n) => {
        groups.current[name] = n
      }}
      fill="none"
      stroke="url(#g10x-contour)"
      strokeLinejoin="round"
      strokeLinecap="round"
      opacity={ALPHA[name]}
      {...extra}
    >
      {letters.map((l, i) => (
        <path
          key={`${name}-${l.char}`}
          ref={(n) => {
            tubes.current[name][i] = n
          }}
          d={l.d}
        />
      ))}
    </g>
  )

  return (
    <div
      ref={frame}
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-0 opacity-0 will-change-transform"
      // The wrapper is a bare point — no width, no height — so scaling it has
      // to happen about that point rather than about the middle of a box that
      // does not exist.
      style={{ transformOrigin: '0 0' }}
    >
      <svg
        className="absolute overflow-visible"
        style={{ left: `${left}px`, top: `${top}px`, maxWidth: 'none' }}
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="presentation"
      >
        <defs>
          {/* The mark's own ramp, laid across the mark's own width, so each
              letter is lit in the colour it is built from rather than every
              letter carrying the whole gradient. */}
          <linearGradient
            id="g10x-contour"
            gradientUnits="userSpaceOnUse"
            x1={box.x}
            x2={box.x + box.w}
            y1="0"
            y2="0"
          >
            <stop offset="0%" stopColor="#8b45ff" />
            <stop offset="34%" stopColor="#b455f2" />
            <stop offset="66%" stopColor="#ef5fa4" />
            <stop offset="100%" stopColor="#ff7a63" />
          </linearGradient>

          {/* The body of the letters. Short of opaque on purpose — the mark is
              glass, so the ground reads faintly through it and it sits in the
              page rather than on top of it. */}
          <linearGradient
            id="g10x-glass"
            gradientUnits="userSpaceOnUse"
            x1={box.x}
            x2={box.x + box.w}
            y1="0"
            y2="0"
          >
            <stop offset="0%" stopColor="#7c2ff4" stopOpacity="0.82" />
            <stop offset="34%" stopColor="#a438e8" stopOpacity="0.82" />
            <stop offset="66%" stopColor="#df4a94" stopOpacity="0.82" />
            <stop offset="100%" stopColor="#f0655a" stopOpacity="0.82" />
          </linearGradient>

          {/* Light gathering along the top edge, nothing through the middle, a
              shade pooling at the foot. Neutral at both ends so it reads on
              either ground — a white-only sheen vanishes on the light theme. */}
          <linearGradient
            id="g10x-sheen"
            gradientUnits="userSpaceOnUse"
            x1="0"
            x2="0"
            y1={box.y}
            y2={box.y + box.h}
          >
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.5" />
            <stop offset="26%" stopColor="#ffffff" stopOpacity="0.14" />
            <stop offset="55%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="82%" stopColor="#0a1024" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#0a1024" stopOpacity="0.2" />
          </linearGradient>

          {/* Neon is a blurred thing. Both regions are opened well past the
              default -10%/120% so the wide pass has room to spread rather than
              being cut off square at the letter's bounding box. Deviations are
              in ink units — the space the strokes are authored in. */}
          <filter
            id="g10x-halo"
            x="-70%"
            y="-70%"
            width="240%"
            height="240%"
            colorInterpolationFilters="sRGB"
          >
            <feGaussianBlur stdDeviation="0.07" />
          </filter>
          <filter
            id="g10x-tube"
            x="-30%"
            y="-30%"
            width="160%"
            height="160%"
            colorInterpolationFilters="sRGB"
          >
            <feGaussianBlur stdDeviation="0.016" />
          </filter>
        </defs>

        {/* Ink units into this hundred-times-larger space, with the mark's own
            box brought to the padded corner. Read right to left: scale, then
            offset. */}
        <g transform={`translate(${-left} ${-top}) scale(${U})`}>
          {pass('halo', { filter: 'url(#g10x-halo)' })}

          {/* The glass. `evenodd` is what turns the counters — the bowl of the
              G, the middle of the 0 — into holes: each letter's `d` is its
              silhouette followed by its inner rings, and without it they would
              fill solid. */}
          <g fillRule="evenodd" stroke="none">
            {letters.map((l) => (
              <path key={`glass-${l.char}`} d={l.d} fill="url(#g10x-glass)" />
            ))}
            {letters.map((l) => (
              <path key={`sheen-${l.char}`} d={l.d} fill="url(#g10x-sheen)" />
            ))}
          </g>

          {/* Tube and arc, laid over the glass so the light reads as running
              along the edge of the letter rather than behind it. */}
          {pass('tube', { filter: 'url(#g10x-tube)' })}
          {pass('core', { stroke: '#fff6ff' })}

          {/* Not painted: these carry the geometry the arrow is measured
              against. The silhouette only, so it walks the letter rather than
              wandering off into its counter. */}
          <g fill="none" stroke="none">
            {letters.map((l, i) => (
              <path
                key={`rail-${l.char}`}
                ref={(n) => {
                  rails.current[i] = n
                }}
                d={l.outer}
              />
            ))}
          </g>

          {/* The head. Two levels, and they are not interchangeable: the outer
              group is what the loop rewrites every frame, and the glyph's own
              aiming — centred on itself, scaled down, then turned so it points
              along +x — lives on the path inside, where nothing overwrites it. */}
          <g ref={arrow} fill="#fff6ff">
            <path
              d="M12 50 L88 18 L56 94 L46 58 Z"
              transform="rotate(44) scale(0.0042) translate(-50 -55)"
            />
          </g>
        </g>
      </svg>
    </div>
  )
}

/** Heading through a hop: the tangent leaving one letter, turned the short way
 *  into the tangent arriving at the next. */
function aim(leg, next, k) {
  const a = tangent(leg.path, leg.rail, leg.rail)
  const b = tangent(next.path, 0, next.rail)
  const turn = ((((b - a + 180) % 360) + 360) % 360) - 180
  return a + turn * k
}

function tangent(path, at, total) {
  const step = Math.min(0.06, total / 60)
  const a = path.getPointAtLength(Math.max(0, at - step))
  const b = path.getPointAtLength(Math.min(total, at + step))
  return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
}
