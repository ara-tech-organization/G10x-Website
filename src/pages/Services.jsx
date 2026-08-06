import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { cn } from '@/lib/cn'
import { EASE, VIEWPORT, fadeUp, stagger } from '@/lib/motion'
import {
  serviceSections,
  servicesHero,
  servicesSeo,
  totalServices,
} from '@/content/servicesPage'
import { SectionShell } from '@/components/ui/SectionShell'
import { Button } from '@/components/ui/Button'
import { ArrowGlyph } from '@/components/ui/ArrowGlyph'
import { usePageMeta } from '@/hooks/usePageMeta'


/**
 * Services index.
 *
 * Shares the home page's vocabulary — the ignition palette, the arrow glyph,
 * gradient hairlines, monospaced eyebrows — but none of its compositions. The
 * home page already uses type-over-3D overlay, sticky travelling rails, a
 * list-plus-readout console, uniform tile grids, marquee lanes, pinned
 * horizontal scrollers, gauges, a drawn spine and a channel strip. This page
 * therefore uses the two structures none of those do: a hard split-screen hero
 * with no scrim at all, and a packed mosaic in which the group heading is
 * itself a tile in the grid.
 */
export function Services() {
  usePageMeta({
    title: servicesSeo.title,
    description: servicesSeo.description,
    path: servicesSeo.path,
    keywords: servicesSeo.keywords,
    twitterTitle: servicesSeo.twitterTitle,
  })

  return (
    <>
      <SplitHero />
      <CapabilityMosaic />
      <ServicesCta />
    </>
  )
}

/* -------------------------------------------------------------------------- */
/* Hero — hard split                                                           */
/* -------------------------------------------------------------------------- */

/**
 * A true split rather than an overlay.
 *
 * The writing sits on solid ground and the right-hand half is a clear window
 * onto the page-wide stage, so the particle cloud is never dimmed by a scrim
 * and the type never competes with it. Below `lg` the window becomes a banner
 * above the copy rather than behind it.
 */
function SplitHero() {
  return (
    <section
      id="top"
      aria-labelledby="services-h1"
      className="relative grid lg:min-h-[92svh] lg:grid-cols-[1.08fr_1fr]"
    >
      {/* ---- Writing half ------------------------------------------- */}
      <div className="g-noise relative order-2 flex items-center bg-void px-6 pt-16 pb-20 md:px-10 lg:order-1 lg:py-32 lg:pr-16 lg:pl-14">
        <motion.div
          initial="hidden"
          animate="show"
          variants={stagger(0.09, 0.2)}
          className="relative w-full max-w-2xl lg:ml-auto"
        >
          <motion.span
            variants={fadeUp}
            className="g-label flex items-center gap-3 text-accent"
          >
            <ArrowGlyph gradient id="svc-eyebrow" className="size-3" />
            {servicesHero.eyebrow}
          </motion.span>

          {/* The document's H1 is one long sentence. It is set as a strong
              lead with the qualifying clause beneath, so it stays scannable
              without a word being changed — the full string is still the
              accessible name of the heading. */}
          <h1 id="services-h1" className="mt-7">
            <span className="sr-only">{servicesHero.h1}</span>
            <motion.span
              variants={fadeUp}
              aria-hidden="true"
              className="text-display block leading-[1.04] font-extrabold tracking-[-0.035em] text-balance text-chalk lg:leading-[0.95]"
            >
              Our <span className="g-gradient-text">Services</span>
            </motion.span>
            <motion.span
              variants={fadeUp}
              aria-hidden="true"
              className="mt-5 block text-[clamp(1rem,1.5vw,1.3125rem)] leading-snug font-semibold text-balance text-mist"
            >
              {servicesHero.h1Rest}
            </motion.span>
          </h1>

          {servicesHero.body.map((para, i) => (
            <motion.p
              key={i}
              variants={fadeUp}
              className="mt-6 text-[0.9375rem] leading-relaxed text-mist md:text-base"
            >
              {para}
            </motion.p>
          ))}

          <motion.div
            variants={fadeUp}
            className="mt-10 flex flex-wrap items-center gap-3.5"
          >
            {servicesHero.ctas.map((cta) => (
              <Button
                key={cta.label}
                href={cta.href}
                size="lg"
                variant={cta.primary ? 'primary' : 'outline'}
                icon={Boolean(cta.primary)}
              >
                {cta.label}
              </Button>
            ))}
          </motion.div>

          <motion.dl
            variants={fadeUp}
            // Two columns until `sm`. At 320px a third track cannot hold
            // "Thanjavur", and a grid item's default `min-width: auto` means it
            // forces the track open rather than wrapping — which is where the
            // page's last few pixels of horizontal scroll came from.
            className="mt-12 grid grid-cols-2 gap-4 border-t border-ink/10 pt-6 sm:grid-cols-3"
          >
            {[
              { k: 'Services', v: String(totalServices).padStart(2, '0') },
              {
                k: 'Disciplines',
                v: String(serviceSections.length).padStart(2, '0'),
              },
              { k: 'Base', v: 'Thanjavur' },
            ].map((stat) => (
              <div key={stat.k} className="min-w-0">
                <dd className="g-gradient-text text-[1.375rem] leading-none font-black tabular-nums">
                  {stat.v}
                </dd>
                <dt className="g-label mt-2 text-dim">{stat.k}</dt>
              </div>
            ))}
          </motion.dl>
        </motion.div>
      </div>

      {/* ---- Scene half --------------------------------------------- */}
      <div
        aria-hidden="true"
        className="relative order-1 h-[46svh] overflow-hidden lg:order-2 lg:h-auto"
      >
        <StaticBackdrop />

      </div>
    </section>
  )
}

/** Range rings framing the window onto the stage. */
function StaticBackdrop() {
  return (
    <div className="absolute inset-0 grid place-items-center overflow-hidden">
      <div className="g-gradient absolute size-[30rem] rounded-full opacity-[0.16] blur-[120px]" />
      {[1, 0.72, 0.48, 0.28].map((s, i) => (
        <span
          key={s}
          className="absolute size-[30rem] rounded-full border border-brand-violet"
          style={{ transform: `scale(${s})`, opacity: 0.16 - i * 0.03 }}
        />
      ))}
      {/* What the page-wide stage measures itself against. It shares the rings'
          box exactly, so the particle wordmark centres on the bullseye rather
          than on the column — the two are not the same point once the column
          carries anything else, and the rings are what the eye reads as the
          centre. */}
      <span
        data-stage-anchor
        className="pointer-events-none absolute size-[30rem] rounded-full"
      />
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Capability mosaic                                                           */
/* -------------------------------------------------------------------------- */

const NUMBERED = (() => {
  let n = 0
  return serviceSections.map((section) => ({
    ...section,
    items: section.items.map((item) => ({ ...item, n: ++n })),
  }))
})()

/**
 * The register.
 *
 * Not a grid of cards — there is not a panel, a rounded corner or a tile on the
 * whole section. The twelve services are plotted as nodes on one continuous
 * signal trace that runs from the first entry to the last, broken only by the
 * rules that head each discipline. It reads as a schematic rather than a
 * catalogue.
 *
 * The reason is structural, not decorative. A card grid has to be fed cells in
 * multiples of its column count, and these groups hold 3, 2, 5 and 2 — every
 * arrangement left holes, and the previous attempts spent their effort hiding
 * them. Rows have no column count to satisfy, so an odd group is simply a
 * shorter run of the trace and the section is dense the whole way down.
 *
 * It also keeps every word of the document on the page. Nothing is folded into
 * an accordion or truncated to make a tile square, which matters on the one
 * page a visitor reads to decide what to buy.
 */
function CapabilityMosaic() {
  return (
    // No bottom padding: the call to action below is the end of this same
    // trace, and a section's worth of empty ground between them broke the line
    // in two.
    <SectionShell className="pt-16 pb-0 md:pt-20 md:pb-0 lg:pb-0">
      <div className="flex flex-col">
        {NUMBERED.map((section, i) => (
          <GroupTrace
            key={section.heading}
            section={section}
            // The final entry keeps its outgoing segment so the line carries on
            // past the register and into the closing node.
            carriesOn={i === NUMBERED.length - 1}
          />
        ))}
      </div>
    </SectionShell>
  )
}

function GroupTrace({ section, carriesOn }) {
  const headingId = `group-${section.index}`

  return (
    <motion.section
      aria-labelledby={headingId}
      initial="hidden"
      whileInView="show"
      viewport={VIEWPORT}
      variants={stagger(0.07)}
    >
      {/* Discipline rule: index, name, then a hairline running out to the
          count. The rule is the heading — there is no band and no tile, so it
          costs a line of height rather than a cell. */}
      <motion.div
        variants={fadeUp}
        className="flex items-baseline gap-4 border-t border-ink/12 pt-6 pb-2 md:gap-6"
      >
        <span className="g-gradient-text font-mono text-[0.6875rem] tracking-[0.3em] tabular-nums">
          {section.index}
        </span>
        <h2
          id={headingId}
          className="text-[clamp(1.1875rem,1.9vw,1.5rem)] leading-tight font-extrabold tracking-[-0.03em] text-chalk"
        >
          {section.heading}
        </h2>
        <span aria-hidden="true" className="h-px flex-1 bg-ink/12" />
        <span className="g-label hidden shrink-0 text-dim sm:block">
          {String(section.items.length).padStart(2, '0')} services
        </span>
      </motion.div>

      {section.items.map((item, i) => (
        <ServiceRow
          key={item.title}
          item={item}
          first={i === 0}
          last={i === section.items.length - 1 && !carriesOn}
        />
      ))}
    </motion.section>
  )
}

/**
 * One service, as a node on the trace.
 *
 * The trace is drawn per row in two segments — above the node and below it —
 * and the segments are omitted at the two ends of a group. That is what makes a
 * continuous line between the first and last node without any component needing
 * to know how tall the rows turned out to be.
 */
function ServiceRow({ item, first, last }) {
  /**
   * The trace is positioned against the row, not against the column that
   * reserves space for it.
   *
   * Both parts of that matter. Anchoring to the row means the segments run from
   * its very top edge to its very bottom, so consecutive rows meet and the line
   * is continuous — hung inside the flex column instead, they stopped at the
   * content box and left a gap the height of two paddings at every join. And it
   * makes the node offset a single measurement from the row's top edge (its top
   * padding plus half a line of the title) rather than a figure that had to be
   * quietly reduced by the padding the flex column had already applied.
   */
  const nodeY = 'top-[2.48rem] lg:top-[3.11rem]'
  const nodeH = 'h-[2.48rem] lg:h-[3.11rem]'
  // Centre of the reserved column: half of w-8, and half of w-12 above `lg`.
  const traceX = 'left-4 lg:left-6'

  return (
    <motion.div variants={fadeUp}>
      <Link
        to={item.href}
        className="group relative flex items-start gap-3 py-7 sm:gap-4 md:gap-6 lg:gap-8 lg:py-9"
      >
        {/* Hover ground, wiped in from the leading edge. Bleeds past the
            content on both sides so the row reads as a full-width strip. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-3 inset-y-0 origin-left scale-x-0 rounded-xl bg-ink/[0.035] transition-transform duration-600 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-x-100 sm:-inset-x-4 lg:-inset-x-7"
        />

        {/* ---- Trace and node ------------------------------------- */}
        {!first && (
          <span
            aria-hidden="true"
            className={cn(
              'absolute top-0 w-px -translate-x-1/2 bg-ink/12',
              traceX,
              nodeH,
            )}
          />
        )}
        {!last && (
          <span
            aria-hidden="true"
            className={cn(
              'absolute bottom-0 w-px -translate-x-1/2 bg-ink/12',
              traceX,
              nodeY,
            )}
          />
        )}
        {/* Hollow node that fills with the brand gradient on hover. */}
        <span
          aria-hidden="true"
          className={cn(
            'absolute size-[9px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-ink/25 bg-void transition-colors duration-500 group-hover:border-transparent',
            traceX,
            nodeY,
          )}
        />
        <span
          aria-hidden="true"
          className={cn(
            'g-gradient absolute size-[9px] -translate-x-1/2 -translate-y-1/2 scale-0 rounded-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-100',
            traceX,
            nodeY,
          )}
        />
        <span
          aria-hidden="true"
          className={cn(
            'g-gradient absolute size-[9px] -translate-x-1/2 -translate-y-1/2 scale-0 rounded-full opacity-60 blur-[6px] transition-transform duration-600 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[2.6]',
            traceX,
            nodeY,
          )}
        />

        {/* Reserves the gutter the trace runs down. */}
        <span aria-hidden="true" className="w-8 shrink-0 lg:w-12" />

        {/* ---- Entry ------------------------------------------------
            Name on the left, prose on the right, so the row fills its width
            instead of leaving a corridor of nothing between them. The
            abbreviation hangs under the name rather than occupying a column of
            its own — it is three characters, and a column sized to hold
            "WORDPRESS" left the other eleven rows looking half empty. */}
        <span className="min-w-0 flex-1 lg:flex lg:items-start lg:gap-10">
          <span className="block shrink-0 lg:w-[17.5rem] xl:w-[20rem]">
            <span className="block text-[1.0625rem] leading-snug font-bold tracking-[-0.025em] text-balance text-chalk transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-1 lg:text-[1.25rem]">
              {item.title}
            </span>
            <span className="g-label mt-2.5 block text-accent">{item.abbr}</span>
          </span>

          <span className="mt-4 block min-w-0 flex-1 text-[0.875rem] leading-relaxed text-mist lg:mt-0 lg:pt-1">
            {item.body}
          </span>
        </span>

        {/* ---- Terminal -------------------------------------------- */}
        <span
          className={cn(
            'relative grid size-9 shrink-0 place-items-center self-center rounded-full border border-ink/12 text-chalk sm:size-10',
            'transition-colors duration-500 group-hover:border-transparent lg:size-12',
          )}
        >
          <span
            aria-hidden="true"
            className="g-gradient absolute inset-0 scale-75 rounded-full opacity-0 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-100 group-hover:opacity-100"
          />
          {/* Literal white: on hover this arrow sits on the gradient fill,
              which does not invert with the theme. */}
          <ArrowUpRight
            className="relative size-4 transition-all duration-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white"
            strokeWidth={2.4}
            aria-hidden="true"
          />
          <span className="sr-only">View More</span>
        </span>
      </Link>
    </motion.div>
  )
}

/* -------------------------------------------------------------------------- */
/* Closing call to action                                                      */
/* -------------------------------------------------------------------------- */

/**
 * Where the trace ends.
 *
 * The panel this replaces was a rounded card floating on the page — the one
 * shape the register above it deliberately does not use, so it read as a
 * component borrowed from somewhere else and parked at the bottom. This is
 * built from the same parts as the rows: the trace runs on out of the last
 * service, terminates in a lit node, and the closing question hangs off it.
 * Hairlines and type, no container.
 */
function ServicesCta() {
  return (
    <SectionShell className="pt-0">
      <motion.div
        initial={{ opacity: 0, y: 36 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={VIEWPORT}
        transition={{ duration: 1, ease: EASE.expo }}
        className="relative flex gap-4 md:gap-6 lg:gap-8"
      >
        {/* ---- Trace tail and terminal node ------------------------
            The incoming line picks up exactly where the last service left it
            and runs on to a lit node — the register does not stop and a
            separate panel begin, it simply terminates. */}
        <span aria-hidden="true" className="relative w-8 shrink-0 lg:w-12">
          <span className="absolute top-0 left-1/2 h-[3.25rem] w-px -translate-x-1/2 bg-ink/12 lg:h-[4rem]" />
          <span className="g-gradient absolute top-[3.25rem] left-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full lg:top-[4rem]" />
          <span className="g-gradient absolute top-[3.25rem] left-1/2 size-3 -translate-x-1/2 -translate-y-1/2 scale-[2.8] rounded-full opacity-40 blur-[10px] lg:top-[4rem]" />
        </span>

        <div className="min-w-0 flex-1">
          <span className="g-label flex items-center gap-3 pt-11 text-accent lg:pt-[3.4rem]">
            <ArrowGlyph gradient id="services-cta" className="size-3" />
            Next step
          </span>

          <div className="mt-7 lg:flex lg:items-end lg:justify-between lg:gap-16">
            <div className="max-w-2xl">
              <h2 className="text-[clamp(1.625rem,3.4vw,2.625rem)] leading-[1.06] font-black tracking-[-0.04em] text-balance text-chalk sm:leading-[0.98]">
                Not sure which service you need?
              </h2>
              <p className="mt-6 max-w-xl text-lead leading-relaxed text-mist">
                Every plan starts with a free call. We will tell you what your
                business actually needs — even when that is less than you
                expected.
              </p>
            </div>

            <div className="mt-9 flex shrink-0 flex-col gap-3 sm:flex-row lg:mt-0">
              <Button href="/contact-us" size="lg">
                Talk to Us
              </Button>
              <Button href="/pricing" variant="outline" size="lg">
                Explore Pricing
              </Button>
            </div>
          </div>

          {/* Closing rule — the gradient runs out to the edge and stops. */}
          <span
            aria-hidden="true"
            className="g-gradient mt-12 block h-[2px] w-full origin-left rounded-full"
          />
        </div>
      </motion.div>
    </SectionShell>
  )
}
