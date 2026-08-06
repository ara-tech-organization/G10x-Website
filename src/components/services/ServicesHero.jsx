import { motion } from 'framer-motion'
import { fadeUp, stagger } from '@/components/shared/motion'
import {
  serviceSections,
  servicesHero,
  totalServices,
} from '@/components/shared/content/servicesPage'
import { Button } from '@/components/ui/Button'
import { ArrowGlyph } from '@/components/ui/ArrowGlyph'

/**
 * Services hero — a hard split, not an overlay.
 *
 * The writing sits on solid ground and the right-hand half is a clear window
 * onto the page-wide particle stage, so the cloud is never dimmed by a scrim
 * and the type never competes with it. Below `lg` the window becomes a banner
 * above the copy rather than behind it.
 */
/**
 * A true split rather than an overlay.
 *
 * The writing sits on solid ground and the right-hand half is a clear window
 * onto the page-wide stage, so the particle cloud is never dimmed by a scrim
 * and the type never competes with it. Below `lg` the window becomes a banner
 * above the copy rather than behind it.
 */
export function ServicesHero() {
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

      {/* ---- Scene half ---------------------------------------------
          A clear window and nothing else: no ground of its own, no decoration,
          so the mark is read against the same surface as the writing opposite
          and is the only thing in the half competing for attention. The cloud,
          its illuminated contour and the laser that draws it are all mounted
          page-wide by `StageCanvas`, which aims them at the anchor below. */}
      <div
        aria-hidden="true"
        className="relative order-1 h-[46svh] overflow-hidden lg:order-2 lg:h-auto"
      >
        <StageAnchor />
      </div>
    </section>
  )
}

/**
 * What the page-wide stage measures itself against.
 *
 * `StageCanvas` walks the offset chain to find this box and aims the particle
 * cloud at its centre, so the mark lands on the middle of the column it belongs
 * to at any viewport size — and follows the column when it becomes a banner
 * above the copy below `lg`. It paints nothing and must stay free of any
 * ancestor that transforms, which is why it sits on its own rather than inside
 * anything decorative.
 */
function StageAnchor() {
  return (
    <div className="absolute inset-0 grid place-items-center overflow-hidden">
      <span
        data-stage-anchor
        className="pointer-events-none absolute size-[30rem] rounded-full"
      />
    </div>
  )
}

/* -------------------------------------------------------------------------- */
