import { aboutSeo } from '@/components/shared/content/aboutPage'
import { aboutSchemas } from '@/components/shared/content/schema'
import {
  CreationLabHero,
  NameManifesto,
  VisionMission,
  Leadership,
  BaseBand,
  AboutCta,
} from '@/components/about'
import { usePageMeta } from '@/components/shared/hooks/usePageMeta'
import { usePageSchema } from '@/components/shared/hooks/usePageSchema'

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
 *   1. A hero that is a *room* rather than a banner — the G10X mark in chrome
 *      and glass over a holographic platform, with the interfaces this studio
 *      builds orbiting it at three depths and the copy standing in the clearing
 *      between them. It is the only section on the site that sets its own dark
 *      ground on both themes, because a lit room has no light-mode version.
 *      (`OriginHero` — the compounding-growth field this replaced — is still in
 *      this directory and still correct; swapping the import above puts it
 *      back.)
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
      <CreationLabHero />
      <NameManifesto />
      <VisionMission />
      <Leadership />
      <BaseBand />
      <AboutCta />
    </>
  )
}
