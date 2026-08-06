import { useRef } from 'react'
import { motion, useInView, useReducedMotion } from 'framer-motion'
import { cn } from '@/components/shared/cn'
import { CountUp } from '@/components/shared/countUp'
import { EASE, VIEWPORT, fadeUp, stagger } from '@/components/shared/motion'
import { company } from '@/components/shared/content/site'
import { leadership } from '@/components/shared/content/aboutPage'
import { SectionShell } from '@/components/ui/SectionShell'
import { ArrowGlyph } from '@/components/ui/ArrowGlyph'

/**
 * One person, given the room a single-person leadership section actually needs.
 *
 * A grid of one card looks like a page waiting for more cards, so this is not a
 * card: it is a printed plate on the left with the bio set as an editorial
 * column beside it, and the figures from the bio pulled out underneath as a
 * ledger. The plate stays with you while the column scrolls, which is what
 * makes a lone portrait hold a full-height section.
 */
export function Leadership() {
  const { person } = leadership

  return (
    <SectionShell labelledBy="leadership-heading" className="relative">
      {/* The section heading sits above the spread rather than inside the
          right-hand column. In the column it followed the plate in source
          order, which put the person's H3 ahead of the H2 that introduces
          them — a heading order no screen reader can make sense of. */}
      <div className="max-w-3xl">
        <motion.span
          initial="hidden"
          whileInView="show"
          viewport={VIEWPORT}
          variants={stagger(0.06)}
          className="flex items-center gap-3"
        >
          <motion.span variants={fadeUp}>
            <ArrowGlyph gradient id="about-leadership" className="size-3" />
          </motion.span>
          <motion.span variants={fadeUp} className="g-label text-accent">
            {leadership.eyebrow}
          </motion.span>
        </motion.span>

        <motion.h2
          id="leadership-heading"
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.95, ease: EASE.expo }}
          className="text-display mt-7 leading-[1.06] font-black tracking-[-0.04em] text-chalk sm:leading-[0.98]"
        >
          Meet the <span className="g-gradient-text">Leadership</span>
        </motion.h2>
      </div>

      <div className="mt-12 grid gap-14 lg:mt-16 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-20 xl:grid-cols-[23rem_minmax(0,1fr)]">
        {/* ---- Plate ------------------------------------------------- */}
        <div className="lg:sticky lg:top-32 lg:self-start">
          <Plate person={person} />

          <div className="mt-7 border-t border-ink/12 pt-6">
            <h3 className="text-[1.375rem] leading-tight font-extrabold tracking-[-0.03em] text-chalk">
              {person.name}
            </h3>
            <p className="g-label mt-2.5 text-accent">
              {person.role} · {company.short}
            </p>
          </div>
        </div>

        {/* ---- Column ------------------------------------------------ */}
        <div className="min-w-0">
          <motion.div
            initial="hidden"
            whileInView="show"
            viewport={VIEWPORT}
            variants={stagger(0.1)}
            className="flex flex-col gap-6"
          >
            {person.bio.map((para, i) => (
              <motion.p
                key={i}
                variants={fadeUp}
                className={cn(
                  'leading-relaxed',
                  i === 0
                    ? 'text-lead font-medium text-chalk'
                    : 'text-[0.9375rem] text-mist md:text-base',
                )}
              >
                {para}
              </motion.p>
            ))}
          </motion.div>

          <Ledger rows={leadership.ledger} />

          {/* ---- Areas of focus -------------------------------------- */}
          <div className="mt-14">
            <span className="g-label text-dim">Areas of focus</span>
            <motion.ul
              initial="hidden"
              whileInView="show"
              viewport={VIEWPORT}
              variants={stagger(0.07)}
              className="mt-5 flex flex-wrap gap-2.5"
            >
              {person.focus.map((item, i) => (
                <motion.li key={item} variants={fadeUp}>
                  <span className="group relative inline-flex items-center gap-2.5 overflow-hidden rounded-full border border-ink/15 py-2.5 pr-5 pl-4 text-[0.8125rem] font-semibold text-chalk transition-colors duration-400 hover:border-transparent">
                    <span
                      aria-hidden="true"
                      className="g-gradient absolute inset-0 opacity-0 transition-opacity duration-400 group-hover:opacity-12"
                    />
                    <ArrowGlyph
                      gradient
                      id={`focus-${i}`}
                      className="relative size-2.5 shrink-0"
                    />
                    <span className="relative">{item}</span>
                  </span>
                </motion.li>
              ))}
            </motion.ul>
          </div>
        </div>
      </div>
    </SectionShell>
  )
}

/**
 * The portrait plate.
 *
 * A real photograph drops straight in — set `portrait` in the content file and
 * the monogram steps aside, alt text and all. Until then this is an honest
 * stand-in rather than a stock face: the chamfered rim, the range rings and the
 * mark are the brand's own furniture, so the section is finished rather than
 * obviously missing an asset.
 */
function Plate({ person }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 34 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT}
      transition={{ duration: 1.05, ease: EASE.expo }}
      className="relative aspect-[4/5] w-full"
    >
      {/* 2px gradient rim: the chamfer has to be cut on two stacked layers,
          because clip-path removes a border along with the box it trims. */}
      <span
        aria-hidden="true"
        className="g-gradient g-chamfer absolute inset-0 opacity-80"
      />
      <div className="g-chamfer g-noise absolute inset-[2px] overflow-hidden bg-panel">
        {person.portrait ? (
          <img
            src={person.portrait}
            alt={person.portraitAlt}
            className="size-full object-cover"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div
            aria-hidden="true"
            className="relative grid size-full place-items-center overflow-hidden"
          >
            {/* Wash off the top corner, so the plate is a lit surface rather
                than an empty rectangle waiting for an image. */}
            <span className="g-gradient absolute -top-1/3 -right-1/3 size-[22rem] rounded-full opacity-[0.16] blur-[80px]" />
            <span className="g-gradient absolute -bottom-1/4 -left-1/4 size-[16rem] rounded-full opacity-[0.10] blur-[70px]" />

            {/* Range rings, echoing the Services hero's window. */}
            {[1, 0.78, 0.56, 0.34].map((s, i) => (
              <span
                key={s}
                className="absolute size-[17rem] rounded-full border border-brand-violet"
                style={{ transform: `scale(${s})`, opacity: 0.34 - i * 0.06 }}
              />
            ))}

            <span className="g-gradient-text relative text-[6.5rem] leading-none font-black tracking-[-0.07em]">
              {person.initials}
            </span>

            {/* Corner furniture: the mark bottom-left, an index top-left, so
                the plate reads as a printed record with a place in a series. */}
            <ArrowGlyph
              gradient
              id="plate-mark"
              className="absolute bottom-6 left-6 size-4"
            />
            <span className="g-label absolute top-6 left-6 text-dim">01</span>
          </div>
        )}
      </div>
    </motion.div>
  )
}

/**
 * The figures from the bio, pulled out as a ledger.
 *
 * Deliberately not the home page's gauge cluster — the same numbers rendered as
 * dials twice on one site would read as a template. Hairlines, tabular numerals
 * and nothing else, so it reads as a record rather than a dashboard.
 */
function Ledger({ rows }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-15% 0px' })
  const reduceMotion = useReducedMotion()

  return (
    <motion.dl
      ref={ref}
      initial="hidden"
      whileInView="show"
      viewport={VIEWPORT}
      variants={stagger(0.11)}
      className="mt-14 grid grid-cols-1 border-t border-ink/12 xs:grid-cols-3"
    >
      {rows.map((row, i) => (
        <motion.div
          key={row.label}
          variants={fadeUp}
          className={cn(
            'border-b border-ink/12 py-6 xs:border-b-0 xs:py-7',
            i > 0 && 'xs:border-l xs:border-l-ink/12 xs:pl-6',
          )}
        >
          <dd className="g-gradient-text text-[clamp(2rem,4vw,2.875rem)] leading-none font-black tracking-[-0.04em] tabular-nums">
            {inView ? (
              <CountUp
                end={row.value}
                duration={reduceMotion ? 0 : 1.9}
                delay={reduceMotion ? 0 : 0.1 + i * 0.12}
                useEasing
              />
            ) : (
              0
            )}
            {row.suffix}
          </dd>
          <dt className="g-label mt-3.5 text-dim">{row.label}</dt>
        </motion.div>
      ))}
    </motion.dl>
  )
}
