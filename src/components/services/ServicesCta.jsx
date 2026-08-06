import { motion } from 'framer-motion'
import { EASE, VIEWPORT } from '@/components/shared/motion'
import { SectionShell } from '@/components/ui/SectionShell'
import { Button } from '@/components/ui/Button'
import { ArrowGlyph } from '@/components/ui/ArrowGlyph'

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
export function ServicesCta() {
  return (
    // Every breakpoint needs its own zero — the shell's rhythm is set with
    // `py-16 md:py-20 lg:py-24`, so a bare `pt-0` only cancelled the base and
    // left 96px of gap at `lg`, which is exactly where the trace broke.
    <SectionShell className="pt-0 md:pt-0 lg:pt-0">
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
