import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { motion, useMotionValueEvent, useReducedMotion, useScroll } from 'framer-motion'
import { useLocation } from 'react-router-dom'
import { EASE } from '@/components/shared/motion'
import { SceneBoundary } from '@/components/ui/SceneBoundary'
import { WordmarkTrace } from '@/components/layout/WordmarkTrace'
import { useTheme } from '@/components/shared/hooks/useTheme'

const Stage = lazy(() => import('@/components/shared/three/Stage'))

/**
 * Mounts the G10X particle stage.
 *
 * This belongs to the Services page and nowhere else. The home page has its own
 * hero corridor, so running both would put two WebGL contexts on one visit and
 * change a page the client has already signed off — the stage is therefore
 * gated on the route and simply does not mount elsewhere.
 *
 * Within Services it sits between the page background and the content: fixed,
 * full-viewport, so the split hero's clear right half is a window straight onto
 * it and the cloud keeps bursting as you scroll the rest of the page.
 *
 * Scroll is written into a plain ref rather than state, so the render loop can
 * read it every frame without React re-rendering anything.
 */
export function StageCanvas() {
  const progress = useRef(0)
  // Where the cloud sits and how big it is, as fractions of the visible frame.
  // `scale` is an upper bound only — the scene shrinks below it if the wordmark
  // would otherwise cross `maxRightFraction`, so asking for 1 means "as large
  // as the frame allows".
  const focus = useRef({
    xFraction: 0,
    yFraction: 0,
    scale: 1,
    maxRightFraction: 0.485,
    // Scroll distance the burst plays out over. Set from the hero's height.
    heroSpan: 0,
    // False until the page it belongs to has been found and measured. The
    // scene stays invisible until then, so it is never seen in the wrong place.
    measured: false,
  })
  const { pathname } = useLocation()
  const onServices = pathname.startsWith('/services')
  const reduceMotion = useReducedMotion()
  const { isLight } = useTheme()
  const [ready, setReady] = useState(false)

  /**
   * Aim the cloud at the element that is supposed to frame it.
   *
   * The services hero is a hard split with an opaque left half, so the wordmark
   * belongs in the middle of the right-hand column — but that column's centre
   * is a layout outcome, not a constant. Measuring the element means the cloud
   * lands on the rings whatever the grid ratio, the header height or the
   * breakpoint happen to be, and it follows the column when it becomes a banner
   * above the copy below `lg`.
   *
   * Coordinates come from the offset chain rather than from a bounding rect,
   * for two reasons. They are layout positions, so the page transition's
   * translate and scale — which are live on an ancestor for most of a second
   * after arrival — cannot corrupt the reading. And they are already in
   * document space, so the wordmark does not climb the screen as you scroll,
   * which is the one thing the burst is doing on purpose.
   */
  useEffect(() => {
    if (!onServices) return undefined

    // Captured once: the ref object itself is stable for the component's life,
    // so cleanup is reaching for the same target it was set up against.
    const aim = focus.current

    const measure = () => {
      const el = document.querySelector('[data-stage-anchor]')
      if (!el) return false

      let x = 0
      let y = 0
      for (let node = el; node; node = node.offsetParent) {
        x += node.offsetLeft
        y += node.offsetTop
      }
      const cx = x + el.offsetWidth / 2
      const cy = y + el.offsetHeight / 2

      aim.xFraction = (cx - window.innerWidth / 2) / window.innerWidth
      aim.yFraction = -(cy - window.innerHeight / 2) / window.innerHeight
      // How far there is to scroll before the hero has gone. The burst and the
      // fade are both measured against this, so the shell throws and clears
      // within the hero rather than over the reading below it.
      aim.heroSpan =
        document.getElementById('top')?.offsetHeight || window.innerHeight
      aim.measured = true
      return true
    }

    /**
     * Watch for the anchor rather than sampling once.
     *
     * On a fresh load the Services hero is already in the document and the
     * first call succeeds. On a click through from another page it is not:
     * `AnimatePresence mode="wait"` holds the incoming route back until the
     * outgoing one has finished exiting, so a single measurement found nothing,
     * fell back to the viewport centre, and left the wordmark sitting behind
     * the opaque half of the split until the next refresh.
     */
    let observer
    if (!measure()) {
      observer = new MutationObserver(() => {
        if (measure()) {
          observer.disconnect()
          observer = undefined
        }
      })
      observer.observe(document.body, { childList: true, subtree: true })
    }

    // Body resizes cover viewport changes and any late reflow — a web font
    // swapping in changes the height of the writing half, and the anchor is
    // centred on a row those two columns share.
    const ro = new ResizeObserver(() => measure())
    ro.observe(document.body)

    return () => {
      observer?.disconnect()
      ro.disconnect()
      aim.measured = false
    }
  }, [onServices, ready])

  /**
   * Progress is measured against the hero, not the document.
   *
   * Page progress made the burst depend on how long the page happened to be:
   * on a long page the shell had barely moved by the time the hero was gone,
   * and the particles then drifted over every section of reading below it.
   * Against the hero's own height the shell throws and clears exactly as the
   * hero leaves, whatever is underneath.
   */
  const { scrollY } = useScroll()
  useMotionValueEvent(scrollY, 'change', (y) => {
    const span = focus.current.heroSpan || window.innerHeight
    progress.current = Math.min(1, Math.max(0, y / span))
  })

  /**
   * Defer the download until the browser is idle — the stage is atmosphere,
   * never content, so it must not compete with first paint.
   *
   * The `timeout` is not optional here. Lenis and Motion both hold a permanent
   * rAF loop, and a page that never stops animating can starve
   * `requestIdleCallback` forever — the callback simply never fires and the
   * scene never mounts. The timeout guarantees it runs regardless.
   */
  useEffect(() => {
    if (reduceMotion || !onServices) return undefined
    let idleId
    const timerId = setTimeout(() => setReady(true), 1600)
    if (window.requestIdleCallback) {
      idleId = window.requestIdleCallback(() => setReady(true), { timeout: 1500 })
    }
    return () => {
      clearTimeout(timerId)
      if (idleId !== undefined) window.cancelIdleCallback?.(idleId)
    }
  }, [reduceMotion, onServices])

  if (reduceMotion || !onServices) return null

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {ready && (
        <SceneBoundary>
          <Suspense fallback={null}>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 2, ease: EASE.expo }}
              className="absolute inset-0"
            >
              <Stage progress={progress} focus={focus} isLight={isLight} />
              {/* Reads the mark's projected box out of `focus`, which the scene
                  writes every frame — so the contour is aligned by the same
                  solve that places the cloud, not by a second copy of it. */}
              <WordmarkTrace focus={focus} />
            </motion.div>
          </Suspense>
        </SceneBoundary>
      )}
    </div>
  )
}
