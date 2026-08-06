import './OriginHero.css'
import { useRef } from 'react'
import { motion } from 'framer-motion'
import { cn } from '@/components/shared/cn'
import { EASE, fadeUp, stagger, wordReveal } from '@/components/shared/motion'
import { aboutHero } from '@/components/shared/content/aboutPage'
import { Button } from '@/components/ui/Button'
import { ArrowGlyph } from '@/components/ui/ArrowGlyph'
import { GrowthCanvas } from '@/components/layout/GrowthCanvas'

/**
 * The hero, as a horizontal split: writing above, instrument below.
 *
 * Home overlays its type on a corridor and Services cuts a vertical split, so
 * this page takes the axis neither of them uses. The hero is exactly one screen
 * tall and divided into three rows — copy, field, axis — with the field taking
 * whatever height the copy leaves it. That single decision is what makes the
 * composition identical on a 390px phone and a 1920px desktop, and it is the
 * fix for the version this replaces: that one put the field *behind* the copy,
 * which on a phone pushed the hero to 1192px and left the entire scene below
 * the fold, seen by nobody.
 *
 * The field itself is the page's opening argument drawn rather than stated. It
 * assembles out of scattered particles into a dead-flat line — one-off
 * campaigns — and then lifts into a compounding curve as you scroll, so the
 * payoff belongs to the reader's own first scroll rather than to a timer.
 */
export function OriginHero() {
  const heroRef = useRef(null)

  return (
    <section
      id="top"
      ref={heroRef}
      aria-labelledby="about-h1"
      // `grid-rows-[auto_minmax(…,1fr)_auto]` is the whole layout: the copy and
      // the axis take exactly what they need and the field gets the remainder,
      // so it can never be squeezed out of the first screen nor push the hero
      // past it.
      //
      // `min-h` rather than `h`, with a floor on the field's row: on a 320×640
      // screen the copy alone very nearly fills the viewport, and a hard height
      // would have collapsed the field to a sliver rather than let the hero run
      // the extra hundred pixels it needs.
      className="relative isolate grid min-h-[100svh] grid-rows-[auto_minmax(7rem,1fr)_auto] overflow-hidden"
    >
      {/* Backlight. Painted in CSS so the hero is complete before — and
          without — WebGL: the field is deferred to idle and never mounts under
          `prefers-reduced-motion`, and this is what stands in for it. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <div className="g-gradient absolute -right-[12%] bottom-0 size-[34rem] rounded-full opacity-[0.11] blur-[130px] lg:size-[48rem]" />
        <div className="g-gradient absolute -left-[16%] top-[10%] size-[24rem] rounded-full opacity-[0.05] blur-[120px]" />
      </div>

      {/* ---- Row 1: the writing ----------------------------------------- */}
      <div className="relative z-10 mx-auto w-full max-w-[86rem] px-6 pt-24 sm:pt-28 md:px-10 lg:px-14 lg:pt-32">
        <motion.div
          initial="hidden"
          animate="show"
          variants={stagger(0.085, 0.15)}
          // Two columns from `lg`: the lockup holds the left, the story and the
          // buttons the right, tops aligned. Stacked, the headline would eat
          // the height the field needs.
          //
          // They were bottom-aligned, which sounds like the elegant choice and
          // is not: the lockup is the shorter of the two, so aligning their
          // bottoms hung a column of nothing above the word "About" and left
          // the middle of the hero empty.
          className="grid gap-9 lg:grid-cols-[1.05fr_1fr] lg:items-start lg:gap-16"
        >
          {/* ---- Lockup ------------------------------------------------ */}
          <div className="min-w-0">
            <motion.span
              variants={fadeUp}
              className="g-label flex items-center gap-3 text-accent"
            >
              <ArrowGlyph gradient id="about-eyebrow" className="size-3" />
              {aboutHero.eyebrow}
            </motion.span>

            {/* The lockup is set as a two-line stack at poster scale rather
                than as one line at heading scale. That is what gives the left
                column a body: on a wide screen a single 88px line left two
                thirds of its own column empty, and the hero read as a caption
                floating in a field.

                Each word is masked by its own overflow box so it rises out of
                the baseline rather than fading in on the spot. They are
                separate block elements, which means there is no whitespace text
                node between them and the heading's accessible name would come
                out as "AboutUs" — so the visual pair is hidden and the real
                string carried alongside it. */}
            <h1
              id="about-h1"
              className="mt-5 text-[clamp(3.25rem,8.8vw,10rem)] leading-[0.92] font-extrabold tracking-[-0.055em] text-chalk lg:leading-[0.84]"
            >
              <span className="sr-only">{aboutHero.h1}</span>
              {['About', 'Us'].map((word, i) => (
                <span
                  key={word}
                  aria-hidden="true"
                  className="block overflow-hidden pb-[0.04em]"
                >
                  <motion.span
                    variants={wordReveal}
                    className={cn(
                      'block',
                      // "Us" is two letters wide; the full ramp clipped to it
                      // shows almost nothing but purple.
                      i === 1 && 'g-gradient-text-short',
                    )}
                  >
                    {word}
                  </motion.span>
                </span>
              ))}
            </h1>

            {/* Hairline that draws itself out from under the headline once the
                words have landed — the page's own signature, used once. It runs
                to the full width of the lockup rather than a fixed 7rem, so it
                reads as the lockup's own baseline instead of a loose dash. */}
            <motion.span
              aria-hidden="true"
              variants={{
                hidden: { scaleX: 0 },
                show: {
                  scaleX: 1,
                  transition: { duration: 1.4, ease: EASE.expo, delay: 0.35 },
                },
              }}
              className="g-gradient mt-7 block h-[3px] w-full max-w-[22rem] origin-left rounded-full"
            />
          </div>

          {/* ---- Story ------------------------------------------------- */}
          <div className="min-w-0 lg:pb-2">
            <motion.p
              variants={fadeUp}
              className="text-lead leading-relaxed font-medium text-balance text-chalk"
            >
              {aboutHero.lead}
            </motion.p>

            {/* Held back below `md`: on a short phone this second paragraph is
                the difference between a field you can see and one you cannot.
                It is not lost — it opens the section immediately below. */}
            <motion.p
              variants={fadeUp}
              className="mt-4 hidden text-[0.9375rem] leading-relaxed text-mist md:block md:text-base"
            >
              {aboutHero.leadRest}
            </motion.p>

            <motion.div
              variants={fadeUp}
              className="mt-7 flex flex-wrap items-center gap-3"
            >
              {aboutHero.ctas.map((cta) => (
                <Button
                  key={cta.label}
                  href={cta.href}
                  size="md"
                  variant={cta.primary ? 'primary' : 'outline'}
                >
                  {cta.label}
                </Button>
              ))}
            </motion.div>
          </div>
        </motion.div>
      </div>

      {/* ---- Row 2: the field ------------------------------------------- */}
      <div className="relative min-h-0">
        <GrowthCanvas
          target={heroRef}
          className="g-field-mask pointer-events-none absolute inset-0 z-0"
        />
      </div>

      {/* ---- Row 3: the axis -------------------------------------------- */}
      <PlotAxis />
    </section>
  )
}

/**
 * The curve's axis.
 *
 * An annotation on the diagram — it names the two ends of the field the way an
 * axis names a chart, and the ticks thicken toward the right so the rule itself
 * accelerates. It makes no claim of its own, so it is hidden from assistive
 * technology rather than read out as a stray pair of fragments.
 */
function PlotAxis() {
  return (
    <div aria-hidden="true" className="relative z-10">
      <div className="mx-auto w-full max-w-[86rem] px-6 pb-7 md:px-10 lg:px-14 lg:pb-9">
        {/* Label — rule — label on one line from `sm`. Below it the two labels
            alone are wider than a 320px gutter allows, so the rule drops to its
            own row (`basis-full` is what forces the wrap) and the labels take
            the ends of the row above it. The `order` classes are what let one
            piece of markup produce both arrangements.

            Tracking steps down as well: it is what makes a monospaced label
            wide, and at full tracking the right-hand one ran 71px past the edge
            of a 320px screen — clipped rather than scrolling, so it failed
            silently. */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-3 text-[0.625rem] tracking-[0.16em] sm:gap-x-4 sm:text-[0.6875rem] sm:tracking-[0.34em]">
          <span className="g-label order-1 shrink-0 text-[inherit] tracking-[inherit] text-dim">
            {aboutHero.plot.from}
          </span>
          <span className="relative order-3 h-px w-full basis-full bg-ink/12 sm:order-2 sm:w-auto sm:flex-1 sm:basis-auto">
            {/* Ticks thicken toward the right, so the rule itself accelerates. */}
            {[0.18, 0.42, 0.62, 0.78, 0.9, 1].map((t, i) => (
              <span
                key={t}
                className="absolute bottom-0 w-px bg-ink/20"
                style={{ left: `${t * 100}%`, height: `${4 + i * 2}px` }}
              />
            ))}
          </span>
          <span className="g-label order-2 ms-auto shrink-0 text-[inherit] tracking-[inherit] text-accent sm:order-3 sm:ms-0">
            {aboutHero.plot.to}
          </span>
        </div>
      </div>
    </div>
  )
}
