import { useRef } from 'react'
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion'
import { cn } from '@/components/shared/cn'
import { EASE, VIEWPORT, fadeUp, stagger } from '@/components/shared/motion'
import { visionMission } from '@/components/shared/content/aboutPage'
import { SectionShell } from '@/components/ui/SectionShell'
import { ArrowGlyph } from '@/components/ui/ArrowGlyph'
import { useMediaQuery } from '@/components/shared/hooks/useMediaQuery'

/**
 * Two statements that belong together, shown as one object.
 *
 * The panels are hinged on a shared seam and cradle open toward the viewer as
 * the section enters view — real 3D rotation about the seam, not a fake
 * skew — so the pair reads as a single opened thing rather than as two cards
 * that happen to sit side by side.
 *
 * The rotation is disabled outright below `lg`. A rotateY on a full-width
 * column does not read as depth on a phone, it reads as a rendering fault, and
 * without a wide viewport there is no seam for the panels to hinge on anyway.
 */
export function VisionMission() {
  const ref = useRef(null)
  const isDesktop = useMediaQuery('(min-width: 64rem)')
  const reduceMotion = useReducedMotion()
  const hinged = isDesktop && !reduceMotion

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 0.92', 'start 0.28'],
  })
  // Fully folded to nearly flat. It never reaches zero: a few degrees of
  // residual angle is what keeps the pair reading as an object with a spine.
  const open = useTransform(scrollYProgress, [0, 1], [23, 3])
  const seam = useTransform(scrollYProgress, [0, 1], [0.2, 1])

  // No `labelledBy` on the shell: the two statements are separate landmarks
  // with their own H2s, and naming the section after only one of them would be
  // wrong in either direction.
  return (
    <SectionShell className="relative">
      <div
        ref={ref}
        className="relative"
        style={hinged ? { perspective: 1500 } : undefined}
      >
        {/* Hinge glow — sits behind the seam and warms the fold. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-8 left-1/2 hidden w-[24rem] -translate-x-1/2 lg:block"
        >
          <div className="g-gradient size-full opacity-[0.07] blur-[90px]" />
        </div>

        <div className="relative grid gap-6 lg:grid-cols-2 lg:gap-0">
          {visionMission.map((panel, i) => (
            <HingePanel
              key={panel.key}
              panel={panel}
              side={i === 0 ? 'left' : 'right'}
              open={open}
              hinged={hinged}
              headingId={i === 0 ? 'vision-heading' : 'mission-heading'}
            />
          ))}
        </div>

        {/* The seam itself, drawn last so it sits over both folds. */}
        <motion.span
          aria-hidden="true"
          style={hinged ? { scaleY: seam } : undefined}
          className="g-gradient absolute inset-y-10 left-1/2 hidden w-[2px] origin-center -translate-x-1/2 rounded-full lg:block"
        />
      </div>
    </SectionShell>
  )
}

function HingePanel({ panel, side, open, hinged, headingId }) {
  const isLeft = side === 'left'
  // Both outer edges come toward the viewer, so the pair cradles open rather
  // than folding away. Mirrored sign, mirrored origin.
  const rotateY = useTransform(open, (deg) => (isLeft ? deg : -deg))

  return (
    <motion.article
      aria-labelledby={headingId}
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT}
      transition={{ duration: 1, ease: EASE.expo, delay: isLeft ? 0 : 0.1 }}
      style={hinged ? { rotateY, transformStyle: 'preserve-3d' } : undefined}
      className={cn(
        'g-panel relative overflow-hidden rounded-3xl p-8 md:p-10 lg:p-12',
        isLeft
          ? 'origin-right lg:rounded-r-none lg:border-r-0'
          : 'origin-left lg:rounded-l-none lg:border-l-0',
      )}
    >
      {/* Light catching the fold: strongest at the seam edge, gone by the
          outer edge, which is what sells the panel as a tilted surface. */}
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-0 opacity-[0.045]',
          isLeft
            ? 'bg-linear-to-l from-brand-pink to-transparent'
            : 'bg-linear-to-r from-brand-purple to-transparent',
        )}
      />

      <div className="relative">
        <div className="flex items-baseline gap-4">
          <span className="g-gradient-text font-mono text-[0.6875rem] tracking-[0.3em] tabular-nums">
            {panel.index}
          </span>
          <h2
            id={headingId}
            className="text-[clamp(1.5rem,2.6vw,2.125rem)] leading-tight font-black tracking-[-0.035em] text-chalk"
          >
            {panel.heading}
          </h2>
        </div>

        <p className="mt-6 text-[clamp(0.9375rem,1.25vw,1.0625rem)] leading-relaxed text-mist">
          {panel.lead}
        </p>

        <motion.ul
          initial="hidden"
          whileInView="show"
          viewport={VIEWPORT}
          variants={stagger(0.09, 0.2)}
          className="mt-9 flex flex-col"
        >
          {panel.points.map((point, i) => (
            <motion.li
              key={point}
              variants={fadeUp}
              className="group flex items-start gap-4 border-t border-ink/10 py-4"
            >
              {/* The id becomes an SVG `url(#…)` reference, so it has to be
                  index-derived: a slice of the copy carries spaces, which make
                  the reference invalid and silently drop the gradient fill. */}
              <ArrowGlyph
                gradient
                id={`vm-${panel.key}-${i}`}
                className="mt-[0.35rem] size-2.5 shrink-0 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-1"
              />
              <span className="text-[0.9375rem] leading-relaxed text-chalk">
                {point}
              </span>
            </motion.li>
          ))}
        </motion.ul>
      </div>
    </motion.article>
  )
}
