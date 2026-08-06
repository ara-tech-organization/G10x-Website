import { motion } from 'framer-motion'
import { EASE } from '@/components/shared/motion'

/**
 * Route transition: a perspective push, and nothing else.
 *
 * There was a full-viewport gradient panel over this that wiped down on every
 * navigation. It read as a coloured screen slamming shut and reopening, which
 * hid the incoming page for the better part of a second and made a two-click
 * journey feel slower than a page reload. The page's own push carries the
 * change on its own, so the curtain is gone and the motion stays.
 *
 * The transition language is defined once, here — every route is wrapped in it.
 */
export function PageTransition({ children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 26, scale: 0.994, filter: 'blur(6px)' }}
      animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
      exit={{ opacity: 0, y: -18, scale: 0.996, filter: 'blur(6px)' }}
      transition={{ duration: 0.8, ease: EASE.expo }}
    >
      {children}
    </motion.div>
  )
}
