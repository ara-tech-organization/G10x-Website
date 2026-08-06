import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { cn } from '@/components/shared/cn'
import { VIEWPORT, fadeUp, stagger } from '@/components/shared/motion'
import { serviceSections } from '@/components/shared/content/servicesPage'
import { SectionShell } from '@/components/ui/SectionShell'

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
export function CapabilityRegister() {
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
            // Aligned to the title on narrow screens, where a tall stacked row
            // would otherwise leave it floating in the middle of the prose.
            'relative grid size-9 shrink-0 place-items-center self-start rounded-full border border-ink/12 text-chalk sm:size-10 lg:self-center',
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
