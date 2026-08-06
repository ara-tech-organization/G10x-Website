import { useEffect, useRef, useState } from 'react'
import { traceWordmark } from '@/components/shared/three/wordmark'

/**
 * The illuminated contour on the G10X mark, and the laser that draws it.
 *
 * A thin gradient outline sits on every letter — following the curves and the
 * corners of the actual typeface, because the paths are traced out of the same
 * raster the particles are sampled from. A small arrow then rides that outline,
 * letter by letter: the whole of the G, then the 1, then the 0, then the X, and
 * round again, dragging a glowing trail that fades behind it.
 *
 * It lives beside the canvas rather than inside the hero for one reason. The
 * mark's position and scale are solved every frame against the camera's
 * frustum, and this reads that solve out of the same `focus` object the scene
 * writes it to. Reproducing the projection here would put two copies of it in
 * the codebase, and they would disagree the first time either was touched.
 *
 * Everything that moves is written straight to the DOM from one rAF loop —
 * transforms, stroke widths and dash offsets. No React render happens after the
 * outline has been traced.
 */

/** How fast the laser travels, in ink units per second. */
const SPEED = 6.4
/** How long it takes to cross the gap from one letter to the next, in seconds. */
const HOP = 0.45
/** The lit segment behind the head, in ink units. */
const TRAIL = 1.6
/** Contour and laser weights, in device pixels. Solved into ink units per
 *  frame: an ancestor CSS scale is applied after rasterisation, so it takes the
 *  stroke with it and `non-scaling-stroke` cannot help here. */
const HAIRLINE = 1.15
const BLOOM = 5
const LASER = 2.3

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
        // the particles carry the mark perfectly well on their own.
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
  const weights = useRef({})
  const trails = useRef([])

  useEffect(() => {
    const box = frame.current
    const paths = trails.current.filter(Boolean)
    if (!box || paths.length !== mark.letters.length) return undefined

    // Measured once: `getTotalLength` walks the path data, which is not
    // something to be asking for sixty times a second.
    const legs = paths.map((path) => {
      const len = path.getTotalLength()
      return { path, len, run: len / SPEED }
    })
    const cycle = legs.reduce((t, leg) => t + leg.run + HOP, 0)

    // Dashed in each path's own units, so the lit segment is the same length on
    // every letter however long that letter's outline happens to be.
    for (const leg of legs) {
      leg.path.style.strokeDasharray = `${TRAIL} ${leg.len + TRAIL}`
      leg.path.style.strokeDashoffset = String(leg.len)
      leg.path.style.opacity = '0'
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
      box.style.transform = `translate3d(${at.x}px, ${at.y}px, 0) scale(${at.k})`

      const w = weights.current
      w.edge.style.strokeWidth = String(HAIRLINE / at.k)
      w.bloom.style.strokeWidth = String(BLOOM / at.k)
      w.laser.style.strokeWidth = String(LASER / at.k)

      /* ---- Where the laser is ----------------------------------------- */
      let t = ((now - start) / 1000) % cycle
      for (let i = 0; i < legs.length; i++) {
        const leg = legs[i]

        if (t < leg.run) {
          // Drawing this letter, at constant arc-length speed. A laser that
          // eased within a stroke reads as hesitant rather than as precise.
          const head = (t / leg.run) * leg.len
          leg.path.style.strokeDashoffset = String(leg.len - head)
          decay(legs, i, 1)
          const p = leg.path.getPointAtLength(head)
          move(arrow.current, p.x, p.y, heading(leg.path, head, leg.len))
          return
        }
        t -= leg.run

        if (t < HOP) {
          // Crossing to the next letter. The head is off the outlines
          // entirely, so it is eased between the end of one and the start of
          // the next — which is what stops the loop ever reading as a jump.
          const k = easeIO(t / HOP)
          const next = legs[(i + 1) % legs.length]
          const from = leg.path.getPointAtLength(leg.len)
          const to = next.path.getPointAtLength(0)
          const a = heading(leg.path, leg.len, leg.len)
          const b = heading(next.path, 0, next.len)
          move(
            arrow.current,
            from.x + (to.x - from.x) * k,
            from.y + (to.y - from.y) * k,
            a + shortest(b - a) * k,
          )
          leg.path.style.strokeDashoffset = '0'
          decay(legs, i, 1 - k)
          return
        }
        t -= HOP
      }
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [mark, focus])

  const { box } = mark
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
      {/* Authored in ink units — the mark is about eight of them across — and
          offset so the origin of that space lands on the wrapper's origin,
          which is the point the transform above aims at.

          The size is set in `style`, not as `width`/`height` attributes. Those
          are presentation attributes, and preflight's replaced-element sizing
          clamps them against the containing block — which here is a zero-width
          point, so the attribute width resolved to nothing and the viewBox's
          origin offset was silently dropped along with it. */}
      <svg
        className="absolute overflow-visible"
        style={{
          left: `${box.x}px`,
          top: `${box.y}px`,
          width: `${box.w}px`,
          height: `${box.h}px`,
          maxWidth: 'none',
        }}
        viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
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

          <linearGradient
            id="g10x-laser"
            gradientUnits="userSpaceOnUse"
            x1={box.x}
            x2={box.x + box.w}
            y1="0"
            y2="0"
          >
            <stop offset="0%" stopColor="#d7b4ff" />
            <stop offset="50%" stopColor="#ffeec2" />
            <stop offset="100%" stopColor="#ffbe9c" />
          </linearGradient>

          <radialGradient id="g10x-head">
            <stop offset="0%" stopColor="#fff6dd" stopOpacity="0.9" />
            <stop offset="40%" stopColor="#ffd07a" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#ffb03a" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* The glow: the same contour, wide and faint. A second stroke rather
            than a filter on the real one — it costs nothing, it cannot clip
            against a filter region, and the hairline over it stays crisp
            instead of being softened along with it. */}
        <g
          ref={(n) => {
            weights.current.bloom = n
          }}
          fill="none"
          stroke="url(#g10x-contour)"
          strokeLinejoin="round"
          opacity="0.2"
        >
          {mark.letters.map((l) => (
            <path key={`bloom-${l.char}`} d={l.d} />
          ))}
        </g>

        {/* The contour itself. */}
        <g
          ref={(n) => {
            weights.current.edge = n
          }}
          fill="none"
          stroke="url(#g10x-contour)"
          strokeLinejoin="round"
          opacity="0.9"
        >
          {mark.letters.map((l) => (
            <path key={`edge-${l.char}`} d={l.d} />
          ))}
        </g>

        {/* The trail. The silhouette only, so the laser draws the letter rather
            than wandering off into its counter. */}
        <g
          ref={(n) => {
            weights.current.laser = n
          }}
          fill="none"
          stroke="url(#g10x-laser)"
          strokeLinecap="round"
        >
          {mark.letters.map((l, i) => (
            <path
              key={`trail-${l.char}`}
              ref={(n) => {
                trails.current[i] = n
              }}
              d={l.outer}
            />
          ))}
        </g>

        <g ref={arrow}>
          <circle r="0.34" fill="url(#g10x-head)" />
          <path
            d="M12 50 L88 18 L56 94 L46 58 Z"
            fill="#ffeec2"
            transform="rotate(44) scale(0.0038) translate(-50 -55)"
          />
        </g>
      </svg>
    </div>
  )
}

/* ---- Head placement ------------------------------------------------------ */

/** Angle of the path at `len`, in degrees, from a short chord either side. */
function heading(path, len, total) {
  const step = Math.min(0.5, total / 40)
  const a = path.getPointAtLength(Math.max(0, len - step))
  const b = path.getPointAtLength(Math.min(total, len + step))
  return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
}

/** Nearest equivalent turn, so a heading never spins the long way round. */
function shortest(delta) {
  return ((((delta + 180) % 360) + 360) % 360) - 180
}

function move(node, x, y, angle) {
  if (node) node.setAttribute('transform', `translate(${x} ${y}) rotate(${angle})`)
}

/** Whatever the laser has left behind dims out rather than switching off. */
function decay(legs, current, held) {
  for (let i = 0; i < legs.length; i++) {
    if (i === current) continue
    const style = legs[i].path.style
    const now = Number(style.opacity || 0)
    if (now > 0.002) style.opacity = String(now * 0.9)
  }
  legs[current].path.style.opacity = String(Math.max(0, held))
}
