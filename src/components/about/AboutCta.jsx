import { motion } from 'framer-motion'
import { EASE, VIEWPORT } from '@/components/shared/motion'
import { company } from '@/components/shared/content/site'
import { aboutCta } from '@/components/shared/content/aboutPage'
import { SectionShell } from '@/components/ui/SectionShell'
import { Button } from '@/components/ui/Button'

/**
 * The three internal links the content brief asks this page to carry —
 * Services, Contact and Home — as the closing move rather than as a row of
 * footnotes.
 */
export function AboutCta() {
  return (
    <SectionShell className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 h-[24rem] -translate-y-1/2"
      >
        <div className="g-gradient size-full opacity-[0.07] blur-[120px]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 34 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={VIEWPORT}
        transition={{ duration: 1, ease: EASE.expo }}
        className="relative mx-auto max-w-3xl text-center"
      >
        <span className="g-label text-accent">{aboutCta.eyebrow}</span>

        <h2 className="text-display mt-6 leading-[1.06] font-black tracking-[-0.04em] text-balance text-chalk sm:leading-[0.98]">
          {aboutCta.heading}
        </h2>

        <p className="mx-auto mt-7 max-w-xl text-lead leading-relaxed text-mist">
          {aboutCta.body}
        </p>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-3.5">
          {aboutCta.links.map((link) => (
            <Button
              key={link.href}
              href={link.href}
              size="lg"
              variant={link.primary ? 'primary' : 'outline'}
            >
              {link.label}
            </Button>
          ))}
        </div>

        <p className="mt-10 text-[0.875rem] text-dim">
          Prefer to talk first? Call{' '}
          <a
            href={company.phoneHref}
            className="font-semibold text-chalk underline underline-offset-4 transition-colors hover:text-accent"
          >
            {company.phone}
          </a>
        </p>

        <span
          aria-hidden="true"
          className="g-gradient mx-auto mt-14 block h-[2px] w-full max-w-sm rounded-full"
        />
      </motion.div>
    </SectionShell>
  )
}
