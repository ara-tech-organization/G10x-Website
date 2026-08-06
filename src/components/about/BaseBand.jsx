import { motion } from 'framer-motion'
import { MapPin } from 'lucide-react'
import { EASE, VIEWPORT, fadeUp, stagger } from '@/components/shared/motion'
import { company } from '@/components/shared/content/site'
import { aboutBase } from '@/components/shared/content/aboutPage'
import { SectionShell } from '@/components/ui/SectionShell'

/**
 * Where the work happens.
 *
 * A short instrument band rather than a section: the address is already in the
 * footer and in the LocalBusiness schema, and repeating it as a full panel
 * would be the third time a visitor reads the same four lines. Its job here is
 * to tie the story to a place, which is one row of readout.
 */
export function BaseBand() {
  return (
    <SectionShell labelledBy="base-heading" className="pb-8 md:pb-10 lg:pb-12">
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={VIEWPORT}
        transition={{ duration: 1, ease: EASE.expo }}
        className="border-t border-ink/12 pt-10"
      >
        <div className="lg:flex lg:items-start lg:justify-between lg:gap-16">
          <div className="max-w-lg">
            <span className="g-label text-accent">{aboutBase.eyebrow}</span>
            <h2
              id="base-heading"
              className="mt-5 text-[clamp(1.375rem,2.4vw,2rem)] leading-tight font-extrabold tracking-[-0.035em] text-balance text-chalk"
            >
              {aboutBase.heading}
            </h2>

            <a
              href={company.mapsHref}
              target="_blank"
              rel="noopener noreferrer"
              className="group mt-6 inline-flex items-center gap-2.5 text-[0.875rem] font-semibold text-chalk transition-colors hover:text-accent"
            >
              <MapPin className="size-4 text-accent" strokeWidth={2.2} aria-hidden="true" />
              <span className="underline decoration-ink/25 underline-offset-4 transition-colors group-hover:decoration-accent">
                Open in Google Maps
              </span>
            </a>

            <p
              className="mt-4 font-mono text-[0.6875rem] tracking-[0.2em] text-dim tabular-nums"
              aria-hidden="true"
            >
              {aboutBase.geo.lat.toFixed(4)}° N · {aboutBase.geo.lng.toFixed(4)}° E
            </p>
          </div>

          <motion.dl
            initial="hidden"
            whileInView="show"
            viewport={VIEWPORT}
            variants={stagger(0.08)}
            className="mt-10 grid gap-x-10 gap-y-5 sm:grid-cols-2 lg:mt-0 lg:max-w-xl lg:flex-1"
          >
            {aboutBase.rows.map((row) => (
              <motion.div
                key={row.k}
                variants={fadeUp}
                className="min-w-0 border-t border-ink/10 pt-4"
              >
                <dt className="g-label text-dim">{row.k}</dt>
                <dd className="mt-2 text-[0.9375rem] leading-snug font-semibold text-chalk">
                  {row.v}
                </dd>
              </motion.div>
            ))}
          </motion.dl>
        </div>
      </motion.div>
    </SectionShell>
  )
}
