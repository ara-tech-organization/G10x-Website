import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from 'framer-motion'
import { EASE } from '@/components/shared/motion'
import { SceneBoundary } from '@/components/ui/SceneBoundary'

const CreationLab = lazy(() => import('@/components/shared/three/CreationLab'))

/**
 * Mounts the creation lab inside the About hero.
 *
 * Scoped to the hero rather than fixed to the viewport: the lab is that
 * section's argument, so it belongs to it and should leave with it. Only one
 * WebGL context is ever live on this route.
 *
 * Scroll and pointer are written into plain refs, never state, so the render
 * loop reads them every frame without React re-rendering anything.
 *
 * Unlike the rest of the site the scene does not follow the theme. The lab is
 * a dark room by definition — a light-themed version of it would be a different
 * scene, not a recoloured one — so the hero declares a dark subtree around
 * itself instead and the scene is built for that ground only.
 */
export function LabCanvas({ target, className }) {
  const scroll = useRef(0)
  const pointer = useRef({ x: 0, y: 0 })
  const [ready, setReady] = useState(false)
  const [active, setActive] = useState(true)
  const holder = useRef(null)
  const reduceMotion = useReducedMotion()

  /**
   * Progress across the hero's pinned range.
   *
   * This must be the *same* mapping the hero's own DOM choreography uses —
   * `['start start', 'end end']`, ending when the section's bottom edge meets
   * the bottom of the viewport, which is where the sticky frame unpins.
   *
   * It was `'end start'`, which ends when the section has fully left. On a
   * 100vh hero the two are identical and the difference never showed; once the
   * section grew to 220svh to make room for the sequence, the scene was
   * suddenly reading progress at a little over half the rate the copy was, so
   * the mark was still flying toward its resting place while the headline it
   * was supposed to be sitting above had already arrived underneath it.
   */
  const { scrollYProgress } = useScroll({
    target,
    offset: ['start start', 'end end'],
  })
  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    scroll.current = v
  })

  const quality = useMemo(() => pickQuality(), [])

  useEffect(() => {
    if (reduceMotion) return undefined
    // Parallax is meaningless without a precise pointer, and on touch the
    // listener would only cost battery.
    if (!window.matchMedia('(pointer: fine)').matches) return undefined

    const onMove = (e) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [reduceMotion])

  /**
   * Stop the render loop once the hero has left.
   *
   * This is the single most valuable line in the file. The lab is the most
   * expensive thing on the site, and without this it would keep drawing —
   * reflection pass and all — behind every section below it, for the entire
   * length of the page.
   */
  useEffect(() => {
    if (!ready || !holder.current) return undefined
    const io = new IntersectionObserver(
      ([entry]) => setActive(entry.isIntersecting),
      { rootMargin: '120px' },
    )
    io.observe(holder.current)
    return () => io.disconnect()
  }, [ready])

  /**
   * Defer the download until the browser is idle — the lab is atmosphere, never
   * content, so it must not compete with first paint.
   *
   * The `timeout` is not optional. Lenis and Motion both hold a permanent rAF
   * loop, and a page that never stops animating can starve
   * `requestIdleCallback` indefinitely; the timer guarantees it runs anyway.
   */
  useEffect(() => {
    if (reduceMotion) return undefined
    let idleId
    const timerId = setTimeout(() => setReady(true), 1500)
    if (window.requestIdleCallback) {
      idleId = window.requestIdleCallback(() => setReady(true), { timeout: 1300 })
    }
    return () => {
      clearTimeout(timerId)
      if (idleId !== undefined) window.cancelIdleCallback?.(idleId)
    }
  }, [reduceMotion])

  if (reduceMotion) return null

  return (
    <div ref={holder} aria-hidden="true" className={className}>
      {ready && (
        <SceneBoundary>
          <Suspense fallback={null}>
            {/* Two and a half seconds, and asymmetric on purpose: the room has
                to assemble around the copy rather than cut to it, and the copy
                has already finished arriving by the time this is halfway. */}
            <motion.div
              initial={{ opacity: 0, scale: 1.06 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 2.4, ease: EASE.expo }}
              className="absolute inset-0"
            >
              <CreationLab
                scroll={scroll}
                pointer={pointer}
                quality={quality}
                active={active}
              />
            </motion.div>
          </Suspense>
        </SceneBoundary>
      )}
    </div>
  )
}

/**
 * Two rigs, chosen once at mount.
 *
 * The lab has three genuinely expensive parts — the floor reflection (a second
 * render of the room), twenty-four panel textures, and a thousand additive
 * points — and on a phone all three have to go or none of them matter. Rather
 * than scale each by a fraction, the lean path drops the outer ring of panels
 * entirely, quarters the artwork, and replaces the reflection with the light
 * the platform already pools on the floor. What is left is the same room, shot
 * closer in.
 *
 * `hardwareConcurrency` is a weak signal on its own, which is why it only
 * counts alongside a coarse pointer or a narrow viewport.
 */
function pickQuality() {
  const narrow = window.innerWidth < 900
  const coarse = !window.matchMedia('(pointer: fine)').matches
  const fewCores = (navigator.hardwareConcurrency ?? 8) <= 4
  const lean = coarse || narrow || fewCores

  return lean
    ? {
        dpr: [1, 1.4],
        antialias: false,
        texWidth: 256,
        platformTex: 256,
        envRes: 64,
        rings: 2,
        motes: 420,
        reflective: false,
      }
    : {
        dpr: [1, 1.7],
        antialias: true,
        texWidth: 448,
        platformTex: 512,
        envRes: 128,
        rings: 3,
        motes: 1100,
        reflective: true,
      }
}
