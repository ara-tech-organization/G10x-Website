import { useRef } from 'react'
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion'
import { cn } from '@/components/shared/cn'
import { VIEWPORT, fadeUp, stagger } from '@/components/shared/motion'
import { aboutManifesto } from '@/components/shared/content/aboutPage'
import { SectionShell } from '@/components/ui/SectionShell'
import { ArrowGlyph } from '@/components/ui/ArrowGlyph'

/**
 * The only place on the site that says what G10X means, so it is given a whole
 * section and one idea: text that inks in as you read it.
 *
 * Behind it, the three parts of the mark drift at three different rates. That
 * is the section's whole reason for a parallax — "G", "10" and "X" separating
 * as you pass is the compounding idea again, at typographic scale.
 */
export function NameManifesto() {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  })

  // Three rates, fastest on the last glyph.
  const yG = useTransform(scrollYProgress, [0, 1], ['12%', '-12%'])
  const y10 = useTransform(scrollYProgress, [0, 1], ['20%', '-20%'])
  const yX = useTransform(scrollYProgress, [0, 1], ['30%', '-30%'])
  const drifts = [yG, y10, yX]

  return (
    <SectionShell
      // The hero's "Explore Our Journey" lands here — the first thing the page
      // has to say once you are out of the room.
      id="story"
      labelledBy="manifesto-heading"
      className="relative overflow-hidden"
    >
      <div ref={ref} className="relative">
        {/* ---- Drifting wordmark ------------------------------------- */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
        >
          <div className="flex items-center gap-[0.02em] text-[clamp(7rem,22vw,17rem)] leading-none font-black tracking-[-0.06em] opacity-[0.05]">
            {aboutManifesto.mark.map((part, i) => (
              <motion.span
                key={part}
                style={{ y: drifts[i] }}
                className="g-gradient-text block"
              >
                {part}
              </motion.span>
            ))}
          </div>
        </div>

        {/* ---- The paragraph, inking in ------------------------------ */}
        <div className="relative mx-auto max-w-3xl text-center">
          <motion.span
            initial="hidden"
            whileInView="show"
            viewport={VIEWPORT}
            variants={stagger(0.06)}
            className="flex items-center justify-center gap-3"
          >
            <motion.span variants={fadeUp}>
              <ArrowGlyph gradient id="about-manifesto" className="size-3" />
            </motion.span>
            <motion.span variants={fadeUp} className="g-label text-accent">
              {aboutManifesto.eyebrow}
            </motion.span>
          </motion.span>

          <h2 id="manifesto-heading" className="sr-only">
            What G10X means
          </h2>

          <div className="mt-10 flex flex-col gap-7">
            {aboutManifesto.body.map((para, i) => (
              <InkParagraph
                key={i}
                text={para}
                className={cn(
                  'font-semibold tracking-[-0.02em] text-chalk',
                  i === 0
                    ? 'text-[clamp(1.25rem,2.7vw,2.125rem)] leading-[1.28]'
                    : 'text-[clamp(1.0625rem,1.9vw,1.4375rem)] leading-[1.4]',
                )}
              />
            ))}
          </div>
        </div>
      </div>
    </SectionShell>
  )
}

/**
 * A paragraph that inks in word by word against scroll position.
 *
 * The words are laid out normally and only their opacity is animated, so the
 * line breaks are the browser's own and nothing reflows as it fills — which is
 * what separates this from the versions of the effect that jitter. Each word is
 * `inline-block` purely so it cannot be broken across a line mid-animation.
 *
 * Under `prefers-reduced-motion` the whole mechanism is skipped and the plain
 * string is rendered, because a paragraph you have to scroll to read is a
 * readability regression, not a flourish.
 */
function InkParagraph({ text, className }) {
  const ref = useRef(null)
  const reduceMotion = useReducedMotion()
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 0.88', 'end 0.45'],
  })

  if (reduceMotion) return <p className={className}>{text}</p>

  const words = text.split(' ')

  return (
    <p ref={ref} className={className}>
      {words.map((word, i) => (
        <InkWord
          key={`${word}-${i}`}
          progress={scrollYProgress}
          // Words overlap slightly with their neighbour, so the fill reads as a
          // wave crossing the line rather than as a row of switches.
          range={[i / words.length, (i + 1.6) / words.length]}
        >
          {word}
        </InkWord>
      ))}
    </p>
  )
}

function InkWord({ children, progress, range }) {
  const opacity = useTransform(progress, range, [0.16, 1])
  return (
    <motion.span style={{ opacity }} className="inline-block me-[0.26em]">
      {children}
    </motion.span>
  )
}
