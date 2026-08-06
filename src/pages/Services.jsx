import { servicesSeo } from '@/content/servicesPage'
import { ServicesHero } from '@/components/services/ServicesHero'
import { CapabilityRegister } from '@/components/services/CapabilityRegister'
import { ServicesCta } from '@/components/services/ServicesCta'
import { usePageMeta } from '@/hooks/usePageMeta'

/**
 * Services index.
 *
 * The page is a running order and the page's metadata; the three structures it
 * is built from live in `components/services`, one file each.
 *
 * It shares the home page's vocabulary — the ignition palette, the arrow glyph,
 * gradient hairlines, monospaced eyebrows — but none of its compositions. Home
 * already uses type-over-3D overlay, sticky travelling rails, a
 * list-plus-readout console, uniform tile grids, marquee lanes, pinned
 * horizontal scrollers, gauges, a drawn spine and a channel strip. This page
 * therefore uses two structures none of those do: a hard split-screen hero with
 * no scrim at all, and a register in which every service is a node on one
 * continuous signal trace.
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
      <ServicesHero />
      <CapabilityRegister />
      <ServicesCta />
    </>
  )
}
