import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from 'framer-motion'
import { EASE } from '@/components/shared/motion'
import { SceneBoundary } from '@/components/ui/SceneBoundary'
import { useTheme } from '@/components/shared/hooks/useTheme'

const GrowthField = lazy(() => import('@/components/shared/three/GrowthField'))

/**
 * Mounts the About page's compounding field inside its hero.
 *
 * Scoped to the hero rather than fixed to the viewport, which is the opposite
 * of how the Services stage works and is the right call here: this scene is a
 * diagram of the page's opening argument, so it belongs to the section that
 * makes it and should leave with it. Only one WebGL context is ever live —
 * `StageCanvas` returns null off the Services route.
 *
 * Scroll and pointer are written into plain refs, never state, so the render
 * loop can read them every frame without React re-rendering anything.
 */
export function GrowthCanvas({ target, className }) {
  const scroll = useRef(0)
  const pointer = useRef({ x: 0, y: 0 })
  const [ready, setReady] = useState(false)
  const reduceMotion = useReducedMotion()
  const { isLight } = useTheme()

  // Progress across the hero's own height, not the document's — the field's
  // steepening has to finish as the hero leaves, whatever is below it.
  const { scrollYProgress } = useScroll({
    target,
    offset: ['start start', 'end start'],
  })
  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    scroll.current = v
  })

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
   * Defer the download until the browser is idle — the field is atmosphere,
   * never content, so it must not compete with first paint.
   *
   * The `timeout` is not optional. Lenis and Motion both hold a permanent rAF
   * loop, and a page that never stops animating can starve
   * `requestIdleCallback` indefinitely; the timer guarantees it runs anyway.
   */
  useEffect(() => {
    if (reduceMotion) return undefined
    let idleId
    const timerId = setTimeout(() => setReady(true), 1400)
    if (window.requestIdleCallback) {
      idleId = window.requestIdleCallback(() => setReady(true), {
        timeout: 1200,
      })
    }
    return () => {
      clearTimeout(timerId)
      if (idleId !== undefined) window.cancelIdleCallback?.(idleId)
    }
  }, [reduceMotion])

  if (reduceMotion) return null

  return (
    <div aria-hidden="true" className={className}>
      {ready && (
        <SceneBoundary>
          <Suspense fallback={null}>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1.8, ease: EASE.expo }}
              className="absolute inset-0"
            >
              <GrowthField
                scroll={scroll}
                pointer={pointer}
                isLight={isLight}
              />
            </motion.div>
          </Suspense>
        </SceneBoundary>
      )}
    </div>
  )
}
