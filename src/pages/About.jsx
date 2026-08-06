import { aboutSeo } from '@/content/aboutPage'
import { aboutSchemas } from '@/content/schema'
import { OriginHero } from '@/components/about/OriginHero'
import { NameManifesto } from '@/components/about/NameManifesto'
import { VisionMission } from '@/components/about/VisionMission'
import { Leadership } from '@/components/about/Leadership'
import { BaseBand } from '@/components/about/BaseBand'
import { AboutCta } from '@/components/about/AboutCta'
import { usePageMeta } from '@/hooks/usePageMeta'
import { usePageSchema } from '@/hooks/usePageSchema'

/**
 * About Us.
 *
 * The page owns the running order and the page-level metadata and schema;
 * the six structures it is built from live in `components/about`, one file
 * each.
 *
 * Every page on this site gets its own structural vocabulary, so that a visitor
 * moving between them is never shown the same composition twice. Home already
 * owns the corridor hero, the travelling highway, the gauge cluster and the
 * marquee; Services owns the hard split and the signal trace. This page is
 * therefore built from four structures neither of them uses:
 *
 *   1. A hero whose layout is decided by a *diagram* rather than by a grid —
 *      the WebGL field is flat exactly where the type sits and climbs where it
 *      does not, so the composition needs no scrim, no panel and no split.
 *   2. A manifesto set in ink that fills word by word as you read it, behind a
 *      three-part wordmark drifting at three different rates.
 *   3. Vision and Mission as a hinged diptych in real 3D, cradling open toward
 *      the viewer as it enters view.
 *   4. A leadership spread built like a printed plate and a ledger, not a card.
 *
 * The one thing it does share with every other page is the vocabulary: the
 * ignition ramp, the arrow glyph, monospaced eyebrows and gradient hairlines.
 */
export function About() {
  usePageMeta({
    title: aboutSeo.title,
    description: aboutSeo.description,
    path: aboutSeo.path,
    keywords: aboutSeo.keywords,
  })
  usePageSchema(aboutSchemas, 'about')

  return (
    <>
      <OriginHero />
      <NameManifesto />
      <VisionMission />
      <Leadership />
      <BaseBand />
      <AboutCta />
    </>
  )
}
